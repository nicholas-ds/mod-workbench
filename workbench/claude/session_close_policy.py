"""SessionClosePolicy: the only place that closes a chat session (Task P5)."""

from __future__ import annotations

from collections.abc import Awaitable, Callable

from workbench.chat.chat_activity import ChatActivityReader
from workbench.chat.chat_job_ledger import ChatJobLedger


class SessionClosePolicy:
    """Close a session on idle or on request. Every close stops the running jobs."""

    def __init__(
        self,
        closer: Callable[[str], Awaitable[None]],
        ledger: ChatJobLedger,
        activity_reader: ChatActivityReader,
        clock: Callable[[], float],
        idle_seconds: float,
    ) -> None:
        self._closer = closer
        self._ledger = ledger
        self._activity_reader = activity_reader
        self._clock = clock
        self._idle_seconds = idle_seconds
        self._idle_since: dict[str, float] = {}

    async def close(self, chat: str) -> str:
        """Explicit close (clear, resume, shutdown, error). Return the notice text."""
        stopped = self._ledger.stop_running(chat)
        self._idle_since.pop(chat, None)
        await self._closer(chat)
        return self._notice(stopped)

    async def close_if_idle(self, chat: str) -> str | None:
        """Close when the chat has been idle for idle_seconds. Return the notice, or None."""
        if not self._activity_reader.read(chat).is_idle:
            self._idle_since.pop(chat, None)
            return None
        now = self._clock()
        idle_since = self._idle_since.setdefault(chat, now)
        if now - idle_since < self._idle_seconds:
            return None
        return await self.close(chat)

    def reset_idle(self, chat: str) -> None:
        """Forget when the chat went idle, so the next idle period starts fresh."""
        self._idle_since.pop(chat, None)

    def _notice(self, stopped: int) -> str:
        if not stopped:
            return "Session closed."
        noun = "agent" if stopped == 1 else "agents"
        return f"Session closed. {stopped} {noun} stopped."
