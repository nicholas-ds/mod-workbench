"""Per-turn view of the session event log with replay and live follow.

A turn writes its events into the shared session log; this view replays the
slice from its start seq, and once finish() runs it ignores everything the
queued next turn appends to the same session log after that point.
"""

from __future__ import annotations

import asyncio
from collections.abc import AsyncIterator

from workbench.chat.chat_event import ChatEvent
from workbench.chat.session_event_log import SequencedEvent, SessionEventLog


class TurnEventLog:
    """One turn's slice of the session log; supports replay plus followers."""

    def __init__(self, session: SessionEventLog) -> None:
        self._session = session
        self._start_seq = session.last_seq() + 1
        self._end_seq = 0
        self._finished = False

    def append(self, event: ChatEvent) -> None:
        if self._finished:
            return
        self._session.append(event)

    def finish(self) -> None:
        self._end_seq = self._session.last_seq()
        self._finished = True
        self._session.wake()

    def _slice(self, seq: int) -> tuple[SequencedEvent, ...]:
        after = self._session.after(seq)
        if not self._finished:
            return after
        return tuple(item for item in after if item.seq <= self._end_seq)

    async def follow(self) -> AsyncIterator[ChatEvent]:
        seq = self._start_seq - 1
        while True:
            pending = self._slice(seq)
            if pending:
                for sequenced in pending:
                    yield sequenced.event
                    seq = sequenced.seq
                continue
            if self._finished:
                return
            waiter = asyncio.Event()
            self._session.register(waiter)
            try:
                if not self._slice(seq) and not self._finished:
                    await waiter.wait()
            finally:
                self._session.unregister(waiter)

    def events(self) -> tuple[ChatEvent, ...]:
        return tuple(item.event for item in self._slice(self._start_seq - 1))

    def is_finished(self) -> bool:
        return self._finished
