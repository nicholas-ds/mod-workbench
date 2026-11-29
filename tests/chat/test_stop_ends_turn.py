"""Tests that a stop request ends the chat turn even without an idle marker."""

import asyncio

from workbench.chat.chat_backend import BackendTraits, ChatBackend, SessionView
from workbench.chat.chat_event import ChatEvent, KIND_RESULT
from workbench.chat.pending_permission_store import PendingPermissionStore
from workbench.chat.slash_command_lister import SlashCommandInfo
from workbench.chat.session_summary import SessionSummary
from workbench.chat.turn_book import TurnBook
from workbench.chat.turn_event_log import TurnEventLog
from workbench.opencode.opencode_turn_follower import TurnProgress


class StoppableBackend(ChatBackend):
    def __init__(
        self,
        book: TurnBook,
        interrupt_wakes_turn: bool,
        stop_grace_seconds: float = 5.0,
    ) -> None:
        super().__init__(book, PendingPermissionStore(), stop_grace_seconds)
        self._interrupt_wakes_turn = interrupt_wakes_turn
        self.wake = asyncio.Event()

    @property
    def traits(self) -> BackendTraits:
        return BackendTraits(
            key="fake",
            label="Fake",
            tab_mark="F",
            session_label="fake session",
            resume_template="",
            shows_context_percent=False,
            supports_slash_commands=False,
            supports_resume=False,
        )

    async def sessions(self, name: str, folder: str) -> tuple[SessionSummary, ...]:
        return ()

    async def resume_session(
        self, name: str, folder: str, session_id: str
    ) -> bool:
        return False

    async def _turn(
        self, name: str, prompt: str, log: TurnEventLog, handoff: str
    ) -> None:
        await self.wake.wait()
        log.append(ChatEvent(kind=KIND_RESULT))

    async def _interrupt(self, name: str) -> None:
        if self._interrupt_wakes_turn:
            self.wake.set()

    async def _forget(self, name: str) -> None:
        return None

    async def session(self, name: str) -> SessionView:
        return SessionView(session_id="s1", context_percent=None)

    async def history(self, name: str) -> tuple[ChatEvent, ...]:
        return ()

    async def commands(self, name: str) -> tuple[SlashCommandInfo, ...]:
        return ()


async def _await_turn_end(backend: StoppableBackend, name: str) -> None:
    while backend.is_running(name):
        await asyncio.sleep(0)


async def test_stop_ends_a_turn_whose_run_never_returns() -> None:
    book = TurnBook()
    backend = StoppableBackend(book, interrupt_wakes_turn=False, stop_grace_seconds=0.05)
    backend._start_turn("coder", "hi", announced=True)
    await asyncio.sleep(0)
    await backend.stop("coder")
    await _await_turn_end(backend, "coder")
    events = [item.event for item in book.session_log("coder").after(0)]
    assert not backend.is_running("coder")
    assert events[-1].kind == KIND_RESULT
    assert events[-1].text == "Stopped."


async def test_a_run_that_ends_after_the_interrupt_is_not_cancelled() -> None:
    book = TurnBook()
    backend = StoppableBackend(book, interrupt_wakes_turn=True)
    backend._start_turn("coder", "hi", announced=True)
    await asyncio.sleep(0)
    await backend.stop("coder")
    events = [item.event for item in book.session_log("coder").after(0)]
    assert not backend.is_running("coder")
    assert [event.kind for event in events if event.kind == KIND_RESULT] == [KIND_RESULT]


def test_stop_request_finishes_a_turn_without_idle() -> None:
    progress = TurnProgress(
        seen=frozenset(), idle_message=None, tokens=None, idle_seen=False,
        pending_reply=True,
    )
    assert progress.is_finished(active=False, stopped=True)
    assert not progress.is_finished(active=False)
    assert not progress.is_finished(active=True, stopped=True)
