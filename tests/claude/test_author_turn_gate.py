"""AuthorTurnGate settles only on the end of an author turn."""

import asyncio

from workbench.claude.author_turn_gate import AuthorTurnGate
from workbench.claude.claude_turn_tracker import (
    MARKER_TURN_ENDED,
    MARKER_TURN_STARTED,
    ORIGIN_AUTHOR,
    ORIGIN_SELF,
    TurnMarker,
)


async def test_self_turn_end_does_not_settle_but_author_turn_end_does() -> None:
    gate = AuthorTurnGate()
    ended = gate.expect("coder")
    gate.settle("coder", TurnMarker(MARKER_TURN_ENDED, ORIGIN_SELF))
    gate.settle("coder", TurnMarker(MARKER_TURN_STARTED, ORIGIN_AUTHOR))
    await asyncio.sleep(0)
    assert not ended.done()
    gate.settle("coder", TurnMarker(MARKER_TURN_ENDED, ORIGIN_AUTHOR))
    assert ended.done()
