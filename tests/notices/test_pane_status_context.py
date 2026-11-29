"""Tests for pane_status.read_context_percent."""

from pathlib import Path

from workbench.notices import pane_status
from workbench.notices.owner_id import OwnerId, OwnerKind


def owner() -> OwnerId:
    return OwnerId(kind=OwnerKind.PANE, key="main")


def write_status(tmp_path: Path, text: str) -> Path:
    path = tmp_path / "status.toml"
    path.write_text(text, encoding="utf-8")
    return path


def test_none_path_gives_none(tmp_path: Path) -> None:
    assert pane_status.read_context_percent(lambda _owner: None, owner()) is None


def test_missing_file_gives_none(tmp_path: Path) -> None:
    assert pane_status.read_context_percent(
        lambda _owner: tmp_path / "absent.toml", owner()) is None


def test_invalid_toml_gives_none(tmp_path: Path) -> None:
    path = write_status(tmp_path, "not [valid toml")
    assert pane_status.read_context_percent(lambda _owner: path, owner()) is None


def test_missing_key_gives_none(tmp_path: Path) -> None:
    path = write_status(tmp_path, "wmux_surface = 'main'\n")
    assert pane_status.read_context_percent(lambda _owner: path, owner()) is None


def test_non_numeric_key_gives_none(tmp_path: Path) -> None:
    path = write_status(tmp_path, "context_percent = 'high'\n")
    assert pane_status.read_context_percent(lambda _owner: path, owner()) is None


def test_float_percent_is_returned(tmp_path: Path) -> None:
    path = write_status(tmp_path, "context_percent = 61.5\n")
    assert pane_status.read_context_percent(lambda _owner: path, owner()) == 61.5


def test_int_percent_is_coerced_to_float(tmp_path: Path) -> None:
    path = write_status(tmp_path, "context_percent = 42\n")
    result = pane_status.read_context_percent(lambda _owner: path, owner())
    assert result == 42.0
    assert isinstance(result, float)
