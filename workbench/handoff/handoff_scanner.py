"""Scanner for research handoff items that wait, across all mod repos.

Each build repo may keep `docs/research-handoff/` with a `requests.md`
checklist and one topic `*.md` file per answered question. Open requests
go to the research repo that the build repo names in its `research` key. A topic file
still waits when no board or the repo's `tracking.md` mentions it. Read-only: nothing here writes
to disk.
"""

from __future__ import annotations

from pathlib import Path

from workbench.core.config import ModConfig
from workbench.handoff.handoff_types import (
    FILES_KIND,
    REQUESTS_KIND,
    HandoffReport,
    HandoffRow,
)
from workbench.mods.mod_registry import ModRegistry

_REQUESTS_PREFIX = "- [open"
_IGNORED_FILES = ("README.md", "requests.md")
_HANDOFF_PARTS = ("docs", "research-handoff")
_BOARD_STATES = ("open", "done")


def read_open_requests(requests_file: Path) -> tuple[str, ...]:
    """Read the open request lines of one `requests.md`."""
    if not requests_file.is_file():
        return ()
    text = requests_file.read_text(encoding="utf-8", errors="replace")
    lines = [raw.strip() for raw in text.splitlines()]
    return tuple(line for line in lines if line.startswith(_REQUESTS_PREFIX))


def find_unpicked_files(handoff_dir: Path, board_texts: tuple[str, ...]) -> tuple[str, ...]:
    """List handoff topic files no board has picked up yet."""
    if not handoff_dir.is_dir():
        return ()
    return tuple(sorted(
        path.name
        for path in handoff_dir.glob("*.md")
        if path.name not in _IGNORED_FILES
        and not any(path.stem in text for text in board_texts)
    ))


def read_board_texts(boards_dir: Path) -> tuple[str, ...]:
    """Read the text of every board page under open and done."""
    if not boards_dir.is_dir():
        return ()
    texts: list[str] = []
    for state in _BOARD_STATES:
        for pattern in ("*/*.md", "*/*.html"):
            texts.extend(
                path.read_text(encoding="utf-8", errors="replace")
                for path in sorted(boards_dir.glob(f"{state}/{pattern}"))
            )
    return tuple(texts)


def read_tracking_text(tracking_file: Path) -> tuple[str, ...]:
    """Read the text of one repo's tracking.md."""
    if not tracking_file.is_file():
        return ()
    return (tracking_file.read_text(encoding="utf-8", errors="replace"),)


def scan_handoffs(registry: ModRegistry) -> HandoffReport:
    """Build the research handoff report from all build mod repos."""
    cfgs = [r for r in registry.all() if isinstance(r, ModConfig)]
    research_repos = sorted({cfg.research for cfg in cfgs if cfg.research})
    request_rows = [_request_row(cfgs, research) for research in research_repos]
    rows = request_rows + [_file_row(cfg) for cfg in cfgs]
    present = tuple(row for row in rows if row is not None)
    return HandoffReport(rows=present, total=sum(len(row.items) for row in present))


def _request_row(cfgs: list[ModConfig], research: str) -> HandoffRow | None:
    items: list[str] = []
    for cfg in (c for c in cfgs if c.research == research):
        handoff_dir = cfg.repo.joinpath(*_HANDOFF_PARTS)
        if not handoff_dir.is_dir():
            continue
        for line in read_open_requests(handoff_dir / "requests.md"):
            items.append(f"{cfg.name}: {line}")
    if not items:
        return None
    return HandoffRow(kind=REQUESTS_KIND, target=research, label="Research",
                      items=tuple(items))


def _file_row(cfg: ModConfig) -> HandoffRow | None:
    handoff_dir = cfg.repo.joinpath(*_HANDOFF_PARTS)
    if not handoff_dir.is_dir():
        return None
    texts = read_board_texts(cfg.boards) + read_tracking_text(cfg.tracking)
    items = find_unpicked_files(handoff_dir, texts)
    if not items:
        return None
    return HandoffRow(kind=FILES_KIND, target=cfg.name, label=cfg.name, items=items)
