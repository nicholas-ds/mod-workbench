"""Mark where each turn of a long-lived Claude session starts and ends.

Pure tracker: state and one SDK message in, new state and marker events out.
`init` opens a turn. The CLI flag `replay-user-messages` echoes each author
prompt as a UserMessage with string content inside its own turn, so an echo
marks an author turn. A turn that shows assistant output or a result before
any echo started by itself. A ResultMessage closes the turn.
"""

from __future__ import annotations

from dataclasses import dataclass

from claude_agent_sdk import AssistantMessage, ResultMessage, SystemMessage, UserMessage

PHASE_IDLE = "idle"
PHASE_UNDECIDED = "undecided"
PHASE_OPEN = "open"

MARKER_TURN_STARTED = "turn_started"
MARKER_TURN_ENDED = "turn_ended"

ORIGIN_AUTHOR = "author"
ORIGIN_SELF = "self"


@dataclass(frozen=True)
class TurnTrackerState:
    phase: str = PHASE_IDLE
    origin: str = ORIGIN_SELF


@dataclass(frozen=True)
class TurnMarker:
    kind: str
    origin: str


@dataclass(frozen=True)
class TurnAdvance:
    state: TurnTrackerState
    markers: tuple[TurnMarker, ...] = ()


class ClaudeTurnTracker:
    """Advance the turn state by one SDK message."""

    def advance(self, state: TurnTrackerState, message: object) -> TurnAdvance:
        if self._is_init(message):
            return TurnAdvance(TurnTrackerState(PHASE_UNDECIDED))
        if state.phase == PHASE_UNDECIDED:
            return self._decide_origin(state, message)
        if state.phase == PHASE_OPEN and isinstance(message, ResultMessage):
            ended = TurnMarker(MARKER_TURN_ENDED, state.origin)
            return TurnAdvance(TurnTrackerState(), (ended,))
        return TurnAdvance(state)

    def _decide_origin(self, state: TurnTrackerState, message: object) -> TurnAdvance:
        if self._is_prompt_echo(message):
            return self._open(ORIGIN_AUTHOR)
        if isinstance(message, AssistantMessage):
            return self._open(ORIGIN_SELF)
        if isinstance(message, ResultMessage):
            started = TurnMarker(MARKER_TURN_STARTED, ORIGIN_SELF)
            ended = TurnMarker(MARKER_TURN_ENDED, ORIGIN_SELF)
            return TurnAdvance(TurnTrackerState(), (started, ended))
        return TurnAdvance(state)

    def _open(self, origin: str) -> TurnAdvance:
        started = TurnMarker(MARKER_TURN_STARTED, origin)
        return TurnAdvance(TurnTrackerState(PHASE_OPEN, origin), (started,))

    def _is_init(self, message: object) -> bool:
        return isinstance(message, SystemMessage) and message.subtype == "init"

    def _is_prompt_echo(self, message: object) -> bool:
        return isinstance(message, UserMessage) and isinstance(message.content, str)
