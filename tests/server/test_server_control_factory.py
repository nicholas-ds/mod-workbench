"""Tests for build_server_control wiring with a temp repo root."""

from pathlib import Path

from workbench.server.server_control_command import ServerControlCommand
from workbench.server.server_control_factory import POLL_LIMIT, build_server_control, wait_until_up


def test_build_returns_command_with_repo_pid_file(tmp_path: Path) -> None:
    command = build_server_control(tmp_path)

    assert isinstance(command, ServerControlCommand)
    assert command._pid_file._path == tmp_path / "status" / "workbench_server.json"


def test_wait_until_up_gives_up_when_the_port_never_answers() -> None:
    sleeps: list[float] = []

    answered = wait_until_up(9, sleep=sleeps.append)  # port 9 answers nothing on localhost

    assert answered is False
    assert sleeps == [0.5] * POLL_LIMIT
