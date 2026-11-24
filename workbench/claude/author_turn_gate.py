"""Wait for the turn that answers one author prompt.

Only a turn_ended marker of an author turn settles the wait. A turn the
model started by itself never does.
"""

from __future__ import annotations

import asyncio

from workbench.claude.claude_turn_tracker import MARKER_TURN_ENDED, ORIGIN_AUTHOR, TurnMarker


class AuthorTurnGate:
    """One pending author turn per named chat."""

    def __init__(self) -> None:
        self._pending: dict[str, asyncio.Future[None]] = {}

    def expect(self, name: str) -> asyncio.Future[None]:
        ended: asyncio.Future[None] = asyncio.get_running_loop().create_future()
        self._pending[name] = ended
        return ended

    def discard(self, name: str) -> None:
        self._pending.pop(name, None)

    def settle(self, name: str, marker: TurnMarker) -> None:
        if marker.kind != MARKER_TURN_ENDED or marker.origin != ORIGIN_AUTHOR:
            return
        ended = self._pending.get(name)
        if ended is not None and not ended.done():
            ended.set_result(None)
