"""Tests for pane_status.is_idle: idle, busy and missing status files."""

from pathlib import Path

from workbench.notices import pane_status
from workbench.notices.owner_id import OwnerId, OwnerKind

OWNER = OwnerId(OwnerKind.PANE, "main-orchestrator")


def _write(tmp_path: Path, text: str) -> Path:
    path = tmp_path / "main-orchestrator.toml"
    path.write_text(text, encoding="utf-8")
    return path


def test_idle_when_activity_is_idle(tmp_path: Path) -> None:
    path = _write(tmp_path, 'wmux_surface = "s1"\nactivity = "idle"\n')

    assert pane_status.is_idle(lambda _owner: path, OWNER) is True


def test_busy_when_activity_is_busy(tmp_path: Path) -> None:
    path = _write(tmp_path, 'activity = "busy"\n')

    assert pane_status.is_idle(lambda _owner: path, OWNER) is False


def test_false_when_key_missing(tmp_path: Path) -> None:
    path = _write(tmp_path, 'wmux_surface = "s1"\n')

    assert pane_status.is_idle(lambda _owner: path, OWNER) is False


def test_false_when_file_missing(tmp_path: Path) -> None:
    assert pane_status.is_idle(lambda _owner: tmp_path / "gone.toml", OWNER) is False


def test_false_when_no_status_file(tmp_path: Path) -> None:
    assert pane_status.is_idle(lambda _owner: None, OWNER) is False
