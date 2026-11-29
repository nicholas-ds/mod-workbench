"""Tests that a follower of a finished turn still receives its tail."""

import asyncio

from workbench.chat.chat_event import KIND_TEXT, ChatEvent
from workbench.chat.session_event_log import SessionEventLog
from workbench.chat.turn_event_log import TurnEventLog


def _event(text: str) -> ChatEvent:
    return ChatEvent(kind=KIND_TEXT, text=text)


async def test_a_reader_that_resumes_after_the_turn_finished_gets_the_tail() -> None:
    turn = TurnEventLog(SessionEventLog())
    turn.append(_event("A"))
    collected: list[ChatEvent] = []
    got_first = asyncio.Event()

    async def follow() -> None:
        async for event in turn.follow():
            collected.append(event)
            if len(collected) == 1:
                got_first.set()

    task = asyncio.create_task(follow())
    await asyncio.wait_for(got_first.wait(), 1.0)
    assert collected == [_event("A")]
    turn.append(_event("B"))
    turn.append(_event("C"))
    turn.finish()
    await asyncio.wait_for(task, 1.0)
    assert collected == [_event("A"), _event("B"), _event("C")]
