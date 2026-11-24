"""Tests for SessionEventLog and the session-wide follow path."""

import asyncio
from collections.abc import AsyncIterator

from workbench.chat.chat_backend import BackendTraits, ChatBackend, SessionView
from workbench.chat.chat_event import KIND_TEXT, ChatEvent
from workbench.chat.pending_permission_store import PendingPermissionStore
from workbench.chat.session_event_log import SessionEventLog, SequencedEvent
from workbench.chat.session_summary import SessionSummary
from workbench.chat.slash_command_lister import SlashCommandInfo
from workbench.chat.turn_book import TurnBook
from workbench.chat.turn_event_log import TurnEventLog


class StubBackend(ChatBackend):
    """Implements only the abstract surface; only follow_session is exercised."""

    @property
    def traits(self) -> BackendTraits:
        raise NotImplementedError

    async def _turn(
        self, name: str, prompt: str, log: TurnEventLog, handoff: str
    ) -> None:
        raise NotImplementedError

    async def _interrupt(self, name: str) -> None:
        raise NotImplementedError

    async def _forget(self, name: str) -> None:
        raise NotImplementedError

    async def session(self, name: str) -> SessionView:
        raise NotImplementedError

    async def history(self, name: str) -> tuple[ChatEvent, ...]:
        raise NotImplementedError

    async def commands(self, name: str) -> tuple[SlashCommandInfo, ...]:
        raise NotImplementedError

    async def sessions(
        self, name: str, folder: str
    ) -> tuple[SessionSummary, ...]:
        raise NotImplementedError

    async def resume_session(
        self, name: str, folder: str, session_id: str
    ) -> bool:
        raise NotImplementedError


def _event(text: str) -> ChatEvent:
    return ChatEvent(kind=KIND_TEXT, text=text)


def test_append_seqs_start_at_one_and_after_filters() -> None:
    log = SessionEventLog()
    assert log.append(_event("one")) == 1
    assert log.append(_event("two")) == 2
    assert log.after(1) == (SequencedEvent(seq=2, event=_event("two")),)
    assert log.after(2) == ()
    assert log.last_seq() == 2


def test_bound_drops_oldest_and_seqs_never_reuse() -> None:
    log = SessionEventLog(max_events=2)
    log.append(_event("one"))
    log.append(_event("two"))
    assert log.append(_event("three")) == 3
    assert log.last_seq() == 3
    assert log.after(0) == (
        SequencedEvent(seq=2, event=_event("two")),
        SequencedEvent(seq=3, event=_event("three")),
    )


async def test_follow_yields_existing_then_waits_for_new() -> None:
    log = SessionEventLog()
    log.append(_event("one"))
    follow: AsyncIterator[SequencedEvent] = log.follow(0)
    assert (await asyncio.wait_for(follow.__anext__(), 1.0)).seq == 1

    getter = asyncio.ensure_future(follow.__anext__())
    await asyncio.sleep(0)
    log.append(_event("two"))
    assert (await asyncio.wait_for(getter, 1.0)).seq == 2


async def test_follow_session_delivers_offer_without_open_turn() -> None:
    book = TurnBook()
    backend = StubBackend(book, PendingPermissionStore())
    follow = backend.follow_session("coder", 0)
    getter = asyncio.ensure_future(follow.__anext__())
    await asyncio.sleep(0)
    book.offer("coder", _event("orphan"))
    event = await asyncio.wait_for(getter, 1.0)
    assert event == SequencedEvent(seq=1, event=_event("orphan"))


async def test_follow_session_resumes_only_past_after() -> None:
    book = TurnBook()
    backend = StubBackend(book, PendingPermissionStore())
    book.offer("coder", _event("one"))
    book.offer("coder", _event("two"))
    follow = backend.follow_session("coder", 1)
    event = await asyncio.wait_for(follow.__anext__(), 1.0)
    assert event == SequencedEvent(seq=2, event=_event("two"))
