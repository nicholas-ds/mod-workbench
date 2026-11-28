"""Tests for WorkbenchServerCloser against a fake probe."""

from __future__ import annotations

import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[2] / "scripts"))

from close_workbench_servers import WorkbenchServerCloser


class FakeProbe:
    """Probe double: returns fixed pids and records every stop."""

    def __init__(self, pids: tuple[int, ...]) -> None:
        self._pids = pids
        self.stopped: tuple[int, ...] = ()

    def find_by_command(self, fragment: str) -> tuple[int, ...]:
        return self._pids

    def stop_tree(self, pid: int) -> bool:
        self.stopped = (*self.stopped, pid)
        return True


def test_close_stops_every_matched_pid_and_returns_them() -> None:
    probe = FakeProbe((11, 22))

    closed = WorkbenchServerCloser().close(probe)

    assert closed == (11, 22)
    assert probe.stopped == (11, 22)


def test_close_returns_nothing_when_no_server_matches() -> None:
    probe = FakeProbe(())

    assert WorkbenchServerCloser().close(probe) == ()
    assert probe.stopped == ()
