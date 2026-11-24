"""Session-scoped sequenced event log with live followers.

One log per chat session. Every event gets a session-wide sequence number,
so a follower can resume from any point, including while no turn runs.
"""

from __future__ import annotations

import asyncio
from collections import deque
from collections.abc import AsyncIterator
from dataclasses import dataclass

from workbench.chat.chat_event import ChatEvent


@dataclass(frozen=True)
class SequencedEvent:
    seq: int
    event: ChatEvent


class SessionEventLog:
    """Stores the last max_events events of one chat; followers never end."""

    def __init__(self, max_events: int = 2000) -> None:
        self._events: deque[SequencedEvent] = deque(maxlen=max_events)
        self._next_seq = 0
        self._waiters: list[asyncio.Event] = []

    def append(self, event: ChatEvent) -> int:
        self._next_seq += 1
        self._events.append(SequencedEvent(seq=self._next_seq, event=event))
        self.wake()
        return self._next_seq

    def after(self, seq: int) -> tuple[SequencedEvent, ...]:
        return tuple(item for item in self._events if item.seq > seq)

    def last_seq(self) -> int:
        return self._next_seq

    def register(self, waiter: asyncio.Event) -> None:
        self._waiters.append(waiter)

    def unregister(self, waiter: asyncio.Event) -> None:
        self._waiters.remove(waiter)

    def wake(self) -> None:
        """Set every waiter; each follower re-reads the log and re-checks."""
        for waiter in self._waiters:
            waiter.set()

    async def follow(self, after: int) -> AsyncIterator[SequencedEvent]:
        seq = after
        while True:
            for item in self.after(seq):
                yield item
                seq = item.seq
            waiter = asyncio.Event()
            self.register(waiter)
            try:
                if not self.after(seq):
                    await waiter.wait()
            finally:
                self.unregister(waiter)
