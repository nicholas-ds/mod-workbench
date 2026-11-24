"""Tests for the chat job ledger."""

from pathlib import Path

from workbench.chat.chat_job import KIND_GLM_SESSION, STATE_FINISHED, STATE_RUNNING, STATE_STOPPED, ChatJob
from workbench.chat.chat_job_book import ChatJobBook
from workbench.chat.chat_job_ledger import ChatJobLedger
from workbench.chat.chat_job_store import ChatJobStore


def job(job_id: str, state: str = STATE_RUNNING, kind: str = "claude_agent") -> ChatJob:
    return ChatJob(job_id, kind, "chat-a", "agent", state, "", 1, 1)


def make(tmp_path: Path) -> tuple[ChatJobLedger, ChatJobStore]:
    store = ChatJobStore(tmp_path)
    return ChatJobLedger(ChatJobBook(), store, lambda: 99), store


def test_record_replaces_same_id_and_lists_running(tmp_path: Path) -> None:
    ledger, _ = make(tmp_path)
    ledger.record(job("j1"))
    ledger.record(job("j2"))
    ledger.record(job("j1", state=STATE_FINISHED))
    assert [row.job_id for row in ledger.list_running("chat-a")] == ["j2"]


def test_stop_running_stops_every_kind_and_counts(tmp_path: Path) -> None:
    ledger, store = make(tmp_path)
    ledger.record(job("j1"))
    ledger.record(job("j2", kind=KIND_GLM_SESSION))
    ledger.record(job("j3", state=STATE_FINISHED))
    assert ledger.stop_running("chat-a") == 2
    rows = store.load("chat-a")
    assert [row.state for row in rows] == [STATE_STOPPED, STATE_STOPPED, STATE_FINISHED]
    assert rows[0].updated_ms == 99
    assert ledger.stop_running("chat-a") == 0


def test_leftover_running_rows_become_stopped_on_connect(tmp_path: Path) -> None:
    ledger, store = make(tmp_path)
    store.save("chat-a", (job("j1"),))
    assert ledger.stop_leftover_on_connect("chat-a") == 1
    assert store.load("chat-a")[0].state == STATE_STOPPED


def test_start_keeps_the_existing_row_of_the_same_id(tmp_path: Path) -> None:
    ledger, store = make(tmp_path)
    ledger.start(job("j1"))
    ledger.settle("chat-a", "j1", STATE_FINISHED, "ok")
    ledger.start(job("j1"))
    assert store.load("chat-a")[0].state == STATE_FINISHED


def test_settle_sets_state_and_result_and_ignores_unknown_id(tmp_path: Path) -> None:
    ledger, store = make(tmp_path)
    ledger.start(job("j1"))
    ledger.settle("chat-a", "ghost", STATE_STOPPED, "")
    ledger.settle("chat-a", "j1", STATE_STOPPED, "killed")
    row = store.load("chat-a")[0]
    assert (row.state, row.result, row.updated_ms) == (STATE_STOPPED, "killed", 99)
