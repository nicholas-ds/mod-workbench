"""ClaudeJobEventRecorder: turn KIND_JOB chat events into ledger rows (Task P5)."""

from __future__ import annotations

from collections.abc import Callable

from workbench.chat.chat_event import KIND_JOB, ChatEvent
from workbench.chat.chat_job import (
    KIND_CLAUDE_AGENT,
    STATE_FINISHED,
    STATE_RUNNING,
    STATE_STOPPED,
    ChatJob,
)
from workbench.chat.chat_job_ledger import ChatJobLedger

_STOPPED_STATES = frozenset({"stopped", "killed"})


class ClaudeJobEventRecorder:
    """Start a row on the first running event and settle it on a terminal event."""

    def __init__(self, ledger: ChatJobLedger, clock_ms: Callable[[], int]) -> None:
        self._ledger = ledger
        self._clock_ms = clock_ms

    def record(self, chat: str, event: ChatEvent) -> None:
        if event.kind != KIND_JOB or not event.job_id:
            return
        if event.job_state == "running":
            self._ledger.start(self._new_row(chat, event.job_id))
        elif event.job_state in _STOPPED_STATES:
            self._ledger.settle(chat, event.job_id, STATE_STOPPED, event.detail)
        elif event.job_state == "completed":
            self._ledger.settle(chat, event.job_id, STATE_FINISHED, event.detail)
        elif event.job_state == "failed":
            self._ledger.settle(chat, event.job_id, STATE_FINISHED, f"failed: {event.detail}")

    def _new_row(self, chat: str, job_id: str) -> ChatJob:
        now = self._clock_ms()
        return ChatJob(job_id, KIND_CLAUDE_AGENT, chat, "claude", STATE_RUNNING, "", now, now)
