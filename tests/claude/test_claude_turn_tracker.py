"""ClaudeTurnTracker marks author turns and self-started turns."""

from runner_fakes import make_assistant, make_echo, make_init, make_result

from workbench.claude.claude_turn_tracker import (
    MARKER_TURN_ENDED,
    MARKER_TURN_STARTED,
    ORIGIN_AUTHOR,
    ORIGIN_SELF,
    ClaudeTurnTracker,
    TurnMarker,
    TurnTrackerState,
)


def run(messages: list[object]) -> list[TurnMarker]:
    tracker = ClaudeTurnTracker()
    state = TurnTrackerState()
    markers: list[TurnMarker] = []
    for message in messages:
        advance = tracker.advance(state, message)
        state = advance.state
        markers.extend(advance.markers)
    return markers


def test_echo_after_init_makes_an_author_turn_that_ends_on_its_result() -> None:
    markers = run([make_init(), make_echo("hi"), make_assistant("a"), make_result("s")])
    assert markers == [
        TurnMarker(MARKER_TURN_STARTED, ORIGIN_AUTHOR),
        TurnMarker(MARKER_TURN_ENDED, ORIGIN_AUTHOR),
    ]


def test_assistant_output_without_echo_makes_a_self_turn() -> None:
    markers = run([make_init(), make_assistant("a"), make_result("s")])
    assert markers == [
        TurnMarker(MARKER_TURN_STARTED, ORIGIN_SELF),
        TurnMarker(MARKER_TURN_ENDED, ORIGIN_SELF),
    ]


def test_result_right_after_init_is_a_complete_self_turn() -> None:
    markers = run([make_init(), make_result("s")])
    assert [marker.origin for marker in markers] == [ORIGIN_SELF, ORIGIN_SELF]


def test_probe_replay_order_gives_banana_turn_its_own_end() -> None:
    markers = run([
        make_init(), make_assistant("SAW"), make_result("s"),
        make_init(), make_echo("BANANA"), make_assistant("BANANA"), make_result("s"),
        make_init(), make_assistant("SAW bash"), make_result("s"),
    ])
    ends = [marker.origin for marker in markers if marker.kind == MARKER_TURN_ENDED]
    assert ends == [ORIGIN_SELF, ORIGIN_AUTHOR, ORIGIN_SELF]


def test_result_with_no_open_turn_gives_no_marker() -> None:
    assert run([make_result("s")]) == []
