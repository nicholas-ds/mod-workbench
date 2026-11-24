"""ChatActivity: one answer to "is this chat busy" (Task P5)."""

from __future__ import annotations

from collections.abc import Callable
from dataclasses import dataclass

from workbench.chat.chat_job_ledger import ChatJobLedger
from workbench.chat.turn_book import TurnBook


@dataclass(frozen=True)
class ChatActivity:
    open_turn: bool
    prompts_waiting: int
    running_jobs: int
    pending_permissions: int

    @property
    def is_idle(self) -> bool:
        return not (
            self.open_turn or self.prompts_waiting or self.running_jobs or self.pending_permissions
        )


class ChatActivityReader:
    """Build a ChatActivity from four injected per-chat sources."""

    def __init__(
        self,
        open_turn: Callable[[str], bool],
        prompts_waiting: Callable[[str], int],
        running_jobs: Callable[[str], int],
        pending_permissions: Callable[[str], int],
    ) -> None:
        self._open_turn = open_turn
        self._prompts_waiting = prompts_waiting
        self._running_jobs = running_jobs
        self._pending_permissions = pending_permissions

    def read(self, chat: str) -> ChatActivity:
        return ChatActivity(
            open_turn=self._open_turn(chat),
            prompts_waiting=self._prompts_waiting(chat),
            running_jobs=self._running_jobs(chat),
            pending_permissions=self._pending_permissions(chat),
        )

    @classmethod
    def from_book(cls, book: TurnBook, ledger: ChatJobLedger) -> ChatActivityReader:
        """Read the open turn, queued prompts and holds from the book, jobs from the ledger."""
        return cls(
            book.is_running,
            book.queued_count,
            lambda chat: len(ledger.list_running(chat)),
            book.hold_count,
        )
