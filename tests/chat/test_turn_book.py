"""Tests for the shared turn state book."""

import asyncio

from workbench.chat.chat_event import ChatEvent, KIND_TEXT
from workbench.chat.session_event_log import SequencedEvent, SessionEventLog
from workbench.chat.turn_book import TurnBook
from workbench.chat.turn_event_log import TurnEventLog


async def test_begin_marks_running_and_end_clears_state() -> None:
    book = TurnBook()
    log = TurnEventLog(SessionEventLog())
    pump = asyncio.create_task(asyncio.sleep(0))
    book.begin("coder", log, pump)
    assert book.is_running("coder")
    assert book.log_of("coder") is log
    assert book.pump_of("coder") is pump
    book.end("coder")
    assert not book.is_running("coder")
    assert book.log_of("coder") is None
    assert book.pump_of("coder") is None
    await pump


def test_unknown_name_reads_empty() -> None:
    book = TurnBook()
    assert not book.is_running("coder")
    assert book.log_of("coder") is None
    assert book.pump_of("coder") is None
    assert book.take_holds("coder") == frozenset()
    assert book.dequeue("coder") is None


async def test_offer_appends_to_running_turn_and_other_chats_session() -> None:
    book = TurnBook()
    log = TurnEventLog(book.session_log("coder"))
    pump = asyncio.create_task(asyncio.sleep(0))
    book.begin("coder", log, pump)
    event = ChatEvent(kind=KIND_TEXT, text="hi")
    book.offer("coder", event)
    assert log.events() == (event,)
    book.offer("ghost", event)
    assert log.events() == (event,)
    assert book.session_log("ghost").after(0) == (
        SequencedEvent(seq=1, event=event),
    )
    book.end("coder")
    await pump


async def test_offer_without_turn_lands_in_session_log_and_forget_drops_it() -> None:
    book = TurnBook()
    session = book.session_log("coder")
    event = ChatEvent(kind=KIND_TEXT, text="orphan")
    book.offer("coder", event)
    assert session.after(0) == (SequencedEvent(seq=1, event=event),)
    assert book.session_log("coder") is session
    book.forget("coder")
    assert book.session_log("coder") is not session


def test_take_holds_pops_remaining_holds_once() -> None:
    book = TurnBook()
    book.hold("coder", "r1")
    book.hold("coder", "r2")
    book.release("coder", "r1")
    assert book.take_holds("coder") == frozenset({"r2"})
    assert book.take_holds("coder") == frozenset()


def test_queue_is_fifo_and_drops_when_emptied() -> None:
    book = TurnBook()
    book.enqueue("coder", "first")
    book.enqueue("coder", "second")
    assert book.dequeue("coder") == "first"
    assert book.dequeue("coder") == "second"
    assert book.dequeue("coder") is None


def test_drop_queue_discards_pending_text() -> None:
    book = TurnBook()
    book.enqueue("coder", "only")
    book.drop_queue("coder")
    assert book.dequeue("coder") is None
