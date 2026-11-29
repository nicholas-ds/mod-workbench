"""Tests: the `server` subcommand parses an action plus optional port and dispatches."""

import pytest

from workbench.__main__ import WorkbenchCommands


class FakeCommand:
    """Record the action calls and return a preset text per action."""

    def __init__(self) -> None:
        self.calls: list[str] = []

    def start(self, port: int) -> str:
        self.calls.append(f"start {port}")
        return "started on port %d (pid 1)" % port

    def stop(self) -> str:
        self.calls.append("stop")
        return "stopped"

    def restart(self, port: int) -> str:
        self.calls.append(f"restart {port}")
        return "started on port %d (pid 2)" % port

    def status(self) -> str:
        self.calls.append("status")
        return "running on port 8760 (pid 3)"


@pytest.fixture
def command(monkeypatch: pytest.MonkeyPatch) -> FakeCommand:
    monkeypatch.delenv("WORKBENCH_PORT", raising=False)
    fake = FakeCommand()
    monkeypatch.setattr("workbench.__main__.build_server_control", lambda root: fake)
    return fake


def test_start_parses_action_and_flag_port(
    command: FakeCommand, capsys: pytest.CaptureFixture[str]
) -> None:
    assert WorkbenchCommands().run(["server", "start", "--port", "9000"]) == 0

    assert command.calls == ["start 9000"]
    assert capsys.readouterr().out.strip() == "started on port 9000 (pid 1)"


def test_restart_falls_back_to_default_port(
    command: FakeCommand, capsys: pytest.CaptureFixture[str]
) -> None:
    assert WorkbenchCommands().run(["server", "restart"]) == 0

    assert command.calls == ["restart 8760"]
    assert capsys.readouterr().out.strip() == "started on port 8760 (pid 2)"


def test_register_rejects_unknown_action(command: FakeCommand) -> None:
    with pytest.raises(SystemExit):
        WorkbenchCommands().run(["server", "pause"])


def test_dispatches_stop_and_status(
    command: FakeCommand, capsys: pytest.CaptureFixture[str]
) -> None:
    assert WorkbenchCommands().run(["server", "stop"]) == 0
    assert WorkbenchCommands().run(["server", "status"]) == 0

    assert command.calls == ["stop", "status"]
    assert capsys.readouterr().out.strip().splitlines() == ["stopped", "running on port 8760 (pid 3)"]
