"""Tests: the blocking-board alerter toasts only for batches with a board event."""

from __future__ import annotations

import asyncio
from collections.abc import AsyncIterator
from pathlib import Path

from workbench.boards.alerts import NewBoardTracker, ToastNotifier
from workbench.boards.board_repository import OPEN_STATE
from workbench.boards.board_types import Board, BoardEntry, Question
from workbench.core.config import ModConfig
from workbench.server.blocking_board_alerter import BlockingBoardAlerter


class FakeWatcher:
    def __init__(self, *batches: frozenset[Path]) -> None:
        self._batches = batches

    async def changes(self, paths: list[Path]) -> AsyncIterator[frozenset[Path]]:
        for batch in self._batches:
            yield batch


class FakeEvent:
    def __init__(self, kind: str) -> None:
        self.kind, self.mod, self.id = kind, None, None


class FakeClassifier:
    def __init__(self, kinds: tuple[str, ...]) -> None:
        self._kinds = kinds

    def classify(self, batch: frozenset[Path]) -> tuple[FakeEvent, ...]:
        return tuple(FakeEvent(kind) for kind in self._kinds)


class RecordingService:
    def __init__(self) -> None:
        self.toasts: list[tuple[str, str]] = []

    def send(self, title: str, message: str) -> None:
        self.toasts.append((title, message))


class FakeRegistry:
    def all(self) -> list[ModConfig]:
        return [_config()]

    def entries(self, cfg: ModConfig, state: str) -> list[BoardEntry]:
        return [_entry()]


def _config() -> ModConfig:
    return ModConfig(name="CityBuilder", repo=Path("repo"), platform=Path("repo/platform"),
                     screens=("screens",), boards=Path("repo/boards"), status=Path("repo/status"),
                     tracking=Path("repo/tracking"), log=Path("repo/log"),
                     briefs=Path("repo/briefs"), exports=Path("repo/exports"))


def _entry() -> BoardEntry:
    questions = (Question(id="q1", type="choice", prompt="Q?", blocking=True),)
    board = Board(id="b1", folder=Path("repo/boards/open/b1"), title="B1", questions=questions)
    return BoardEntry(board=board, answers=())


def _toasts_for(kinds: tuple[str, ...], batch: frozenset[Path]) -> list[tuple[str, str]]:
    service = RecordingService()
    alerter = BlockingBoardAlerter(
        watcher=FakeWatcher(batch), registry=FakeRegistry(),
        classifier=FakeClassifier(kinds), roots=[Path("repo")],
        tracker=NewBoardTracker(), notifier=ToastNotifier(service))
    asyncio.run(alerter.run())
    return service.toasts


def test_board_batch_alerts_once() -> None:
    batch = frozenset({Path("repo/boards/open/b1/board.md")})
    assert _toasts_for(("status", "board"), batch) == [("Blocking board", "B1")]


def test_non_board_batch_does_not_alert() -> None:
    batch = frozenset({Path("repo/status/agent.log")})
    assert _toasts_for(("status", "tracking"), batch) == []
