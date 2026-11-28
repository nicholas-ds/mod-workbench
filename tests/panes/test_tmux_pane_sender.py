"""Tests: TmuxPaneSender types a literal line, then Enter."""

from workbench.panes.pane_registry import OrchestratorPane
from workbench.panes.tmux_pane_sender import TmuxPaneSender

PANE = OrchestratorPane(surface="surf-1")


class FakeRunner:
    """Record commands and return one fixed exit code."""

    def __init__(self, code: int) -> None:
        self._code = code
        self.commands: list[list[str]] = []

    def __call__(self, args: list[str]) -> int:
        self.commands.append(args)
        return self._code


def test_send_runs_send_keys_then_enter_commands() -> None:
    runner = FakeRunner(code=0)
    assert TmuxPaneSender(runner).send(PANE, "hello") is True
    assert runner.commands == [
        ["tmux", "send-keys", "-t", "surf-1", "-l", "hello"],
        ["tmux", "send-keys", "-t", "surf-1", "Enter"],
    ]


def test_send_types_the_line_literally() -> None:
    runner = FakeRunner(code=0)
    TmuxPaneSender(runner).send(PANE, "one two")
    assert runner.commands[0][-2:] == ["-l", "one two"]


def test_send_flattens_newlines_tabs_and_edges() -> None:
    runner = FakeRunner(code=0)
    TmuxPaneSender(runner).send(PANE, " one\ntwo\tthree ")
    assert runner.commands[0][-1] == "one two three"


def test_send_is_false_when_send_keys_fails() -> None:
    assert TmuxPaneSender(FakeRunner(code=1)).send(PANE, "hello") is False


def test_send_is_false_when_enter_command_fails() -> None:
    codes = iter([0, 2])

    def runner(args: list[str]) -> int:
        return next(codes)

    assert TmuxPaneSender(runner).send(PANE, "hello") is False
