"""Tests for SessionClosePolicy."""

from pathlib import Path

from workbench.chat.chat_activity import ChatActivityReader
from workbench.chat.chat_job import STATE_RUNNING, STATE_STOPPED, ChatJob
from workbench.chat.chat_job_book import ChatJobBook
from workbench.chat.chat_job_ledger import ChatJobLedger
from workbench.chat.chat_job_store import ChatJobStore
from workbench.claude.session_close_policy import SessionClosePolicy


class Rig:
    def __init__(self, tmp_path: Path) -> None:
        self.store = ChatJobStore(tmp_path)
        self.ledger = ChatJobLedger(ChatJobBook(), self.store, lambda: 5)
        self.closed: list[str] = []
        self.now = 0.0
        self.busy_turn = False
        reader = ChatActivityReader(
            lambda c: self.busy_turn,
            lambda c: 0,
            lambda c: len(self.ledger.list_running(c)),
            lambda c: 0,
        )
        self.policy = SessionClosePolicy(self.closed.append, self.ledger, reader, lambda: self.now, 300)

    def add_running(self, count: int) -> None:
        for index in range(count):
            self.ledger.record(ChatJob(f"j{index}", "claude_agent", "a", "x", STATE_RUNNING, "", 1, 1))


def test_every_explicit_close_stops_jobs_and_gives_notice(tmp_path: Path) -> None:
    for reason in ("clear", "resume", "shutdown", "error"):
        rig = Rig(tmp_path / reason)
        rig.add_running(2)
        assert rig.policy.close("a") == "Session closed. 2 agents stopped."
        assert rig.closed == ["a"]
        assert all(row.state == STATE_STOPPED for row in rig.store.load("a"))


def test_notice_without_and_with_one_job(tmp_path: Path) -> None:
    rig = Rig(tmp_path)
    assert rig.policy.close("a") == "Session closed."
    rig.add_running(1)
    assert rig.policy.close("a") == "Session closed. 1 agent stopped."


def test_idle_close_waits_idle_seconds(tmp_path: Path) -> None:
    rig = Rig(tmp_path)
    assert rig.policy.close_if_idle("a") is None
    rig.now = 299
    assert rig.policy.close_if_idle("a") is None
    rig.now = 300
    assert rig.policy.close_if_idle("a") == "Session closed."
    assert rig.closed == ["a"]


def test_idle_close_skips_busy_chat_and_resets_timer(tmp_path: Path) -> None:
    rig = Rig(tmp_path)
    rig.add_running(1)
    rig.policy.close_if_idle("a")
    rig.now = 1000
    assert rig.policy.close_if_idle("a") is None
    assert rig.closed == []
    assert rig.store.load("a")[0].state == STATE_RUNNING
    rig.busy_turn = True
    assert rig.policy.close_if_idle("a") is None
