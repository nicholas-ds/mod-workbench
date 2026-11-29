"""Tests for AllModsRetryJob: redelivery across mods, one bad mod skipped."""

from __future__ import annotations

import asyncio
from collections.abc import Callable
from pathlib import Path

import pytest

from workbench.core.config import ModConfig, ModError
from workbench.notices.notice_dispatcher import NoticeDispatcher
from workbench.notices.notice_types import DeliveryRecord, Notice
from workbench.notices.owner_id import OwnerId, OwnerKind
from workbench.notices.owner_inbox import OwnerInbox
from workbench.server.all_mods_retry_job import AllModsRetryJob


class FakeRegistry:
    """Return one fixed list of discovery results."""

    def __init__(self, results: list[ModConfig | ModError]) -> None:
        self._results = results

    def all(self) -> list[ModConfig | ModError]:
        return self._results


class FakeDispatcher:
    """Record every record handed to redeliver."""

    def __init__(self, redelivered: list[DeliveryRecord]) -> None:
        self._redelivered = redelivered

    def redeliver(self, record: DeliveryRecord) -> DeliveryRecord:
        self._redelivered.append(record)
        return record


def _dispatcher_of(redelivered: list[DeliveryRecord],
                   fail_for: set[str]) -> Callable[[ModConfig], NoticeDispatcher]:
    """Build a recording dispatcher, or raise for the named mods."""
    def dispatcher_of(cfg: ModConfig) -> NoticeDispatcher:
        if cfg.name in fail_for:
            raise RuntimeError("boom")
        return FakeDispatcher(redelivered)  # type: ignore[return-value]
    return dispatcher_of


def _config(name: str, repo: Path) -> ModConfig:
    return ModConfig(name=name, repo=repo, platform=repo, screens=(),
                     boards=repo / "boards", status=repo / "status",
                     tracking=repo, log=repo, briefs=repo / "briefs",
                     exports=repo / "exports")


async def _unused_sleep(seconds: float) -> None:
    raise AssertionError("retry_all_once must not sleep")


def _pending_records(repo: Path, count: int) -> None:
    inbox = OwnerInbox(repo / "status" / "inbox")
    for index in range(count):
        notice = Notice(id=f"n{index}",
                        owner=OwnerId(OwnerKind.PANE, "main-orchestrator"),
                        board="boards/open/b1", event="question",
                        file_path="boards/open/b1/board.md", line="",
                        created="2026-11-23T10:00:00")
        inbox.write(notice, True)


def test_one_raising_mod_does_not_stop_the_next(tmp_path: Path) -> None:
    redelivered: list[DeliveryRecord] = []
    repo_a, repo_b = tmp_path / "repo-a", tmp_path / "repo-b"
    _pending_records(repo_b, 2)
    job = AllModsRetryJob(
        FakeRegistry([_config("ModA", repo_a), _config("ModB", repo_b)]),
        _dispatcher_of(redelivered, {"ModA"}),
        _unused_sleep, interval_seconds=1.0)

    total = job.retry_all_once()

    assert total == 2
    assert len(redelivered) == 2


def test_mod_errors_are_skipped(tmp_path: Path) -> None:
    redelivered: list[DeliveryRecord] = []
    repo_b = tmp_path / "repo-b"
    _pending_records(repo_b, 1)
    job = AllModsRetryJob(
        FakeRegistry([ModError(repo=tmp_path / "broken", reason="bad toml"),
                      _config("ModB", repo_b)]),
        _dispatcher_of(redelivered, set()),
        _unused_sleep, interval_seconds=1.0)

    assert job.retry_all_once() == 1


def test_run_loops_until_sleep_is_cancelled(tmp_path: Path) -> None:
    redelivered: list[DeliveryRecord] = []
    repo_a = tmp_path / "repo-a"
    _pending_records(repo_a, 1)
    intervals: list[float] = []

    async def sleep(seconds: float) -> None:
        intervals.append(seconds)
        if len(intervals) == 2:
            raise asyncio.CancelledError

    job = AllModsRetryJob(
        FakeRegistry([_config("ModA", repo_a)]),
        _dispatcher_of(redelivered, set()),
        sleep, interval_seconds=7.5)

    async def drive() -> None:
        await job.run()

    with pytest.raises(asyncio.CancelledError):
        asyncio.run(drive())

    assert intervals == [7.5, 7.5]
    assert len(redelivered) == 2


async def test_run_does_the_pass_in_a_worker_thread(tmp_path: Path) -> None:
    """A chat send inside the pass uses anyio.from_thread, which needs a worker thread."""
    repo_a = tmp_path / "repo-a"
    _pending_records(repo_a, 1)
    loops_seen: list[bool] = []

    class LoopProbeDispatcher:
        def redeliver(self, record: DeliveryRecord) -> DeliveryRecord:
            try:
                asyncio.get_running_loop()
                loops_seen.append(True)
            except RuntimeError:
                loops_seen.append(False)
            return record

    def dispatcher_of(cfg: ModConfig) -> NoticeDispatcher:
        return LoopProbeDispatcher()  # type: ignore[return-value]

    async def stop(seconds: float) -> None:
        raise asyncio.CancelledError

    job = AllModsRetryJob(FakeRegistry([_config("ModA", repo_a)]), dispatcher_of,
                          stop, interval_seconds=1.0)
    with pytest.raises(asyncio.CancelledError):
        await job.run()

    assert loops_seen == [False]
