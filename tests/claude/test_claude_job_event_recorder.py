"""Tests for ClaudeJobEventRecorder: job events become ledger rows."""

from pathlib import Path

from workbench.chat.chat_event import KIND_JOB, KIND_TEXT, ChatEvent
from workbench.chat.chat_job import STATE_FINISHED, STATE_RUNNING, STATE_STOPPED
from workbench.chat.chat_job_book import ChatJobBook
from workbench.chat.chat_job_ledger import ChatJobLedger
from workbench.chat.chat_job_store import ChatJobStore
from workbench.claude.claude_job_event_recorder import ClaudeJobEventRecorder


def make(tmp_path: Path) -> tuple[ClaudeJobEventRecorder, ChatJobStore]:
    store = ChatJobStore(tmp_path)
    ledger = ChatJobLedger(ChatJobBook(), store, lambda: 9)
    return ClaudeJobEventRecorder(ledger, lambda: 5), store


def job_event(state: str, detail: str = "") -> ChatEvent:
    return ChatEvent(kind=KIND_JOB, job_id="t1", job_state=state, detail=detail)


def test_running_event_starts_one_row_even_when_repeated(tmp_path: Path) -> None:
    recorder, store = make(tmp_path)
    recorder.record("a", job_event("running"))
    recorder.record("a", job_event("running"))
    rows = store.load("a")
    assert [(row.state, row.started_ms) for row in rows] == [(STATE_RUNNING, 5)]


def test_terminal_events_map_to_finished_and_stopped(tmp_path: Path) -> None:
    for state, detail, expected_state, expected_result in (
        ("completed", "done", STATE_FINISHED, "done"),
        ("failed", "boom", STATE_FINISHED, "failed: boom"),
        ("stopped", "", STATE_STOPPED, ""),
        ("killed", "", STATE_STOPPED, ""),
    ):
        recorder, store = make(tmp_path / state)
        recorder.record("a", job_event("running"))
        recorder.record("a", job_event(state, detail))
        row = store.load("a")[0]
        assert (row.state, row.result) == (expected_state, expected_result)


def test_other_events_change_nothing(tmp_path: Path) -> None:
    recorder, store = make(tmp_path)
    recorder.record("a", ChatEvent(KIND_TEXT, "hi"))
    assert store.load("a") == ()
