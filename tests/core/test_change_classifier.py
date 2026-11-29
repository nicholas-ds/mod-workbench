from pathlib import Path

from workbench.core.change_classifier import ChangeClassifier, WatchEvent
from workbench.core.config import ModConfig


def make_classifier(repo: Path, tracking_files: tuple[Path, ...] = ()) -> ChangeClassifier:
    config = ModConfig(
        name="cool-mod",
        repo=repo,
        platform=repo / "platform",
        screens=(),
        boards=repo / "boards",
        status=repo / "status",
        tracking=repo / "TRACKING.md",
        log=repo / "log",
        briefs=repo / "briefs",
        exports=repo / "exports",
    )
    return ChangeClassifier([config], tracking_files)


def test_source_file_gives_no_event(tmp_path: Path) -> None:
    events = make_classifier(tmp_path).classify([tmp_path / "src" / "mod.py"])
    assert events == ()


def test_pycache_file_gives_no_event(tmp_path: Path) -> None:
    events = make_classifier(tmp_path).classify([tmp_path / "workbench" / "__pycache__" / "mod.pyc"])
    assert events == ()


def test_board_file_gives_board_event_with_mod_and_id(tmp_path: Path) -> None:
    path = tmp_path / "boards" / "active" / "my-board" / "board.md"
    events = make_classifier(tmp_path).classify([path])
    assert events == (WatchEvent("board", "cool-mod", "my-board"),)


def test_board_state_folder_gives_board_event_without_id(tmp_path: Path) -> None:
    events = make_classifier(tmp_path).classify([tmp_path / "boards" / "active"])
    assert events == (WatchEvent("board", "cool-mod", None),)


def test_inbox_file_gives_loops_event(tmp_path: Path) -> None:
    path = tmp_path / "status" / "inbox" / "2026-11-29.md"
    events = make_classifier(tmp_path).classify([path])
    assert events == (WatchEvent("loops", "cool-mod", None),)


def test_agents_json_gives_agents_event_without_mod(tmp_path: Path) -> None:
    path = tmp_path / "status" / "agents.json"
    events = make_classifier(tmp_path).classify([path])
    assert events == (WatchEvent("agents", None, None),)


def test_status_file_gives_status_event(tmp_path: Path) -> None:
    events = make_classifier(tmp_path).classify([tmp_path / "status" / "plan.md"])
    assert events == (WatchEvent("status", "cool-mod", None),)


def test_message_file_gives_messages_event(tmp_path: Path) -> None:
    events = make_classifier(tmp_path).classify([tmp_path / "messages" / "note.txt"])
    assert events == (WatchEvent("messages", "cool-mod", None),)


def test_tracking_file_gives_tracking_event(tmp_path: Path) -> None:
    events = make_classifier(tmp_path).classify([tmp_path / "TRACKING.md"])
    assert events == (WatchEvent("tracking", "cool-mod", None),)


def test_extra_tracking_file_gives_tracking_event_without_mod(tmp_path: Path) -> None:
    tracker = tmp_path / "elsewhere" / "tracker.md"
    events = make_classifier(tmp_path, (tracker,)).classify([tracker])
    assert events == (WatchEvent("tracking", None, None),)


def test_two_paths_of_one_board_give_one_event(tmp_path: Path) -> None:
    board = tmp_path / "boards" / "active" / "my-board"
    events = make_classifier(tmp_path).classify([board / "board.md", board / "notes" / "a.md"])
    assert events == (WatchEvent("board", "cool-mod", "my-board"),)


def test_events_come_sorted_by_kind(tmp_path: Path) -> None:
    board_file = tmp_path / "boards" / "active" / "my-board" / "board.md"
    inbox_file = tmp_path / "status" / "inbox" / "2026-11-29.md"
    events = make_classifier(tmp_path).classify([inbox_file, board_file])
    assert events == (
        WatchEvent("board", "cool-mod", "my-board"),
        WatchEvent("loops", "cool-mod", None),
    )
