"""Tests for worker_scanner: port finding, mapping to repos, active vs stalled, caching."""

from __future__ import annotations

from workbench.agents.worker_scanner import (
    BusySession,
    BusyWorkerCounter,
    OpencodePortFinder,
    OpencodeSessionClient,
    WorkerCounts,
)
from workbench.core.process_probe import ProcessProbe

NOW_MS = 1_000_000_000_000
ACTIVE_MS = 180 * 1000


class FakeClock:
    """A monotonic clock that only advances when told to."""

    def __init__(self) -> None:
        self.now = 100.0

    def __call__(self) -> float:
        return self.now

    def advance(self, seconds: float) -> None:
        self.now += seconds


class FakeProbe:
    """Reports fixed opencode pids and their listening ports."""

    def __init__(self, pids: tuple[int, ...] = (),
                 ports_by_pid: dict[int, tuple[int, ...]] | None = None) -> None:
        self.pids = pids
        self.ports_by_pid = ports_by_pid if ports_by_pid is not None else {}
        self.asked_name: str | None = None
        self.queried_pids: list[int] = []

    def find_by_name(self, name: str) -> tuple[int, ...]:
        self.asked_name = name
        return self.pids

    def listening_ports(self, pid: int) -> tuple[int, ...]:
        self.queried_pids.append(pid)
        return self.ports_by_pid.get(pid, ())


def _session(directory: str, age_ms: int = 0) -> BusySession:
    return BusySession(directory=directory, updated_ms=NOW_MS - age_ms)


def test_port_finder_asks_for_opencode_and_returns_sorted_ports() -> None:
    probe = FakeProbe(pids=(23504, 77),
                      ports_by_pid={23504: (5050, 4096), 77: (4096,)})
    finder = OpencodePortFinder(probe)
    assert finder.find() == [4096, 5050]
    assert probe.asked_name == "opencode"
    assert probe.queried_pids == [23504, 77]


def test_port_finder_takes_a_default_probe() -> None:
    finder = OpencodePortFinder()
    assert isinstance(finder._probe, ProcessProbe)


def test_client_returns_empty_when_server_is_down() -> None:
    sessions = OpencodeSessionClient().busy_sessions(1)
    assert sessions == []


def test_client_skips_session_with_missing_or_bad_update_time() -> None:
    client = FakeHttpClient(pages={
        "http://127.0.0.1:4096/api/session/active": {"data": {"s1": {"type": "running"},
                                                 "s2": {"type": "running"},
                                                 "s3": {"type": "running"},
                                                 "s4": {"type": "running"}}},
        "http://127.0.0.1:4096/api/session": {"data": [
            {"id": "s1", "location": {"directory": "E:\\repos\\mods\\CityBuilder"},
             "time": {"updated": NOW_MS}},
            {"id": "s2", "location": {"directory": "E:\\repos\\mods\\CityBuilder"},
             "time": {}},
            {"id": "s3", "location": {"directory": "E:\\repos\\mods\\CityBuilder"},
             "time": {"updated": "soon"}},
            {"id": "s4", "location": {"directory": "E:\\repos\\mods\\CityBuilder"},
             "time": {"updated": NOW_MS + 0.5}},
        ]},
    })
    sessions = client.busy_sessions(4096)
    assert sessions == [BusySession(directory="E:\\repos\\mods\\CityBuilder",
                                    updated_ms=NOW_MS),
                        BusySession(directory="E:\\repos\\mods\\CityBuilder",
                                    updated_ms=NOW_MS)]


def test_counter_counts_recent_busy_session_as_active() -> None:
    counter = BusyWorkerCounter(FakePortFinder(), FakeSessionClient([
        _session("E:\\repos\\mods\\CityBuilder\\src"),
        _session("E:\\repos\\mods\\CityBuilder\\src", age_ms=ACTIVE_MS),
    ]), now_ms=lambda: NOW_MS)
    counts = counter.count_by_repo(["E:\\repos\\mods\\CityBuilder"])
    assert counts == {"E:\\repos\\mods\\CityBuilder": WorkerCounts(active=2, stalled=0)}


def test_counter_counts_old_busy_session_as_stalled() -> None:
    counter = BusyWorkerCounter(FakePortFinder(), FakeSessionClient([
        _session("E:\\repos\\mods\\CityBuilder", age_ms=ACTIVE_MS + 1),
        _session("E:\\repos\\mods\\CityBuilder", age_ms=57 * 60 * 1000),
    ]), now_ms=lambda: NOW_MS)
    counts = counter.count_by_repo(["E:\\repos\\mods\\CityBuilder"])
    assert counts == {"E:\\repos\\mods\\CityBuilder": WorkerCounts(active=0, stalled=2)}


def test_counter_splits_active_and_stalled_per_repo() -> None:
    counter = BusyWorkerCounter(FakePortFinder(), FakeSessionClient([
        _session("E:\\repos\\mods\\CityBuilder"),
        _session("E:\\repos\\mods\\CityBuilder\\deep", age_ms=ACTIVE_MS + 1),
    ]), now_ms=lambda: NOW_MS)
    counts = counter.count_by_repo(["E:\\repos\\mods\\CityBuilder"])
    assert counts == {"E:\\repos\\mods\\CityBuilder": WorkerCounts(active=1, stalled=1)}


def test_counter_counts_unrelated_directory_for_no_repo() -> None:
    counter = BusyWorkerCounter(FakePortFinder(), FakeSessionClient([
        _session("E:\\somewhere\\else"),
        _session("E:\\repos\\mods\\CityBuilder\\src"),
    ]), now_ms=lambda: NOW_MS)
    counts = counter.count_by_repo(["E:\\repos\\mods\\CityBuilder"])
    assert counts == {"E:\\repos\\mods\\CityBuilder": WorkerCounts(active=1, stalled=0)}


def test_counter_match_is_case_insensitive_with_mixed_slashes() -> None:
    counter = BusyWorkerCounter(FakePortFinder(), FakeSessionClient([
        _session("e:/repos/mods/starfieldmodresearch/sub"),
    ]), now_ms=lambda: NOW_MS)
    counts = counter.count_by_repo(["E:\\repos\\Mods\\StarfieldModResearch"])
    assert counts == {"E:\\repos\\Mods\\StarfieldModResearch": WorkerCounts(active=1, stalled=0)}


def test_counter_caches_until_ttl_expires() -> None:
    clock = FakeClock()
    session_client = FakeSessionClient([])
    counter = BusyWorkerCounter(FakePortFinder(), session_client, ttl_seconds=5.0,
                                clock=clock, now_ms=lambda: NOW_MS)
    counter.count_by_repo(["E:\\repos\\mods\\CityBuilder"])
    session_client.sessions = [_session("E:\\repos\\mods\\CityBuilder\\new")]
    stale = counter.count_by_repo(["E:\\repos\\mods\\CityBuilder"])
    clock.advance(5.0)
    fresh = counter.count_by_repo(["E:\\repos\\mods\\CityBuilder"])
    assert stale == {"E:\\repos\\mods\\CityBuilder": WorkerCounts()}
    assert fresh == {"E:\\repos\\mods\\CityBuilder": WorkerCounts(active=1, stalled=0)}


class FakePortFinder:
    """Always reports one fixed port."""

    def find(self) -> list[int]:
        return [4096]


class FakeSessionClient:
    """Returns a fixed list of busy sessions."""

    def __init__(self, sessions: list[BusySession]) -> None:
        self.sessions = sessions

    def busy_sessions(self, port: int) -> list[BusySession]:
        return self.sessions


class FakeHttpClient(OpencodeSessionClient):
    """Serves canned JSON pages instead of HTTP."""

    def __init__(self, pages: dict[str, object]) -> None:
        self.pages = pages

    def _get_json(self, url: str) -> object:
        return self.pages[url]
