"""Classify batches of changed paths into typed watch events."""

from __future__ import annotations

from collections.abc import Iterable, Sequence
from dataclasses import dataclass
from pathlib import Path

from workbench.core.config import ModConfig


@dataclass(frozen=True)
class WatchEvent:
    kind: str
    mod: str | None
    id: str | None


class ChangeClassifier:
    """Turn a batch of changed paths into deduplicated events, dropping all else."""

    def __init__(self, configs: Sequence[ModConfig], tracking_files: Sequence[Path]) -> None:
        self._configs = [
            (cfg, cfg.repo.resolve(), cfg.boards.resolve(), cfg.status.resolve(), cfg.tracking.resolve())
            for cfg in configs
        ]
        self._tracking_files = [path.resolve() for path in tracking_files]

    def watch_paths(self) -> list[Path]:
        return [repo for _, repo, *_ in self._configs] + [p for p in self._tracking_files if p.exists()]

    def classify(self, paths: Iterable[Path]) -> tuple[WatchEvent, ...]:
        events = {event for path in paths if (event := self._event(path.resolve()))}
        return tuple(sorted(events, key=lambda event: (event.kind, event.mod or "", event.id or "")))

    def _event(self, path: Path) -> WatchEvent | None:
        for cfg, repo, boards, status, tracking in self._configs:
            if path.is_relative_to(boards):
                return WatchEvent("board", cfg.name, self._board_id(boards, path))
            if path.is_relative_to(repo / "status" / "inbox"):
                return WatchEvent("loops", cfg.name, None)
            if path == repo / "status" / "agents.json":
                return WatchEvent("agents", None, None)
            if path.is_relative_to(status):
                return WatchEvent("status", cfg.name, None)
            if path.is_relative_to(repo / "messages"):
                return WatchEvent("messages", cfg.name, None)
            if path == tracking:
                return WatchEvent("tracking", cfg.name, None)
            if path in self._tracking_files:
                return WatchEvent("tracking", None, None)
        return None

    @staticmethod
    def _board_id(boards: Path, path: Path) -> str | None:
        parts = path.relative_to(boards).parts
        return parts[1] if len(parts) > 1 else None
