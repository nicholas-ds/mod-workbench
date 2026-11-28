"""Tests for ServerStopper with a fake process probe."""

from __future__ import annotations

from pathlib import Path

from workbench.server.server_pid_file import ServerPidFile
from workbench.server.server_record import ServerRecord
from workbench.server.server_stopper import ServerStopper


class FakeProbe:
    """Record stop_tree calls; report the pid alive afterwards when told to."""

    def __init__(self, survives: bool) -> None:
        self.survives = survives
        self.pids: list[int] = []

    def stop_tree(self, pid: int) -> bool:
        self.pids.append(pid)
        return True

    def is_alive(self, pid: int) -> bool:
        return self.survives


def _stopper(tmp_path: Path, survives: bool) -> tuple[ServerPidFile, FakeProbe]:
    pid_file = ServerPidFile(tmp_path / "server.json")
    pid_file.write(ServerRecord(pid=100, port=8760, started="2026-11-23T10:00:00"))
    probe = FakeProbe(survives)
    return pid_file, probe


def test_stop_returns_false_when_no_record(tmp_path: Path) -> None:
    pid_file = ServerPidFile(tmp_path / "server.json")
    probe = FakeProbe(False)

    assert ServerStopper(pid_file, probe).stop() is False
    assert probe.pids == []


def test_stop_kills_tree_and_removes_pid_file_when_gone_afterwards(tmp_path: Path) -> None:
    pid_file, probe = _stopper(tmp_path, survives=False)

    assert ServerStopper(pid_file, probe).stop() is True
    assert probe.pids == [100]
    assert pid_file.read() is None


def test_stop_keeps_pid_file_when_the_process_survives(tmp_path: Path) -> None:
    pid_file, probe = _stopper(tmp_path, survives=True)

    assert ServerStopper(pid_file, probe).stop() is False
    assert probe.pids == [100]
    record = pid_file.read()
    assert record is not None and record.pid == 100
