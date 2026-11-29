"""Nudge the chat that should act on one research handoff row."""

from __future__ import annotations

from workbench.panes.chat_turn_sink import TurnSubmitter
from workbench.handoff.handoff_types import FILES_KIND, REQUESTS_KIND, HandoffReport, HandoffRow

REQUESTS_TEXT = (
    "[workbench handoff] "
    "Open research requests wait: {items}. "
    "Read each requests.md line. Run the research loop or answer it. "
    "Publish a handoff file when done. "
    "Raise a workbench board for each result or for any question to the author. "
    "If you are in the middle of work, finish it first."
)

FILES_TEXT = (
    "[workbench handoff] "
    "New research handoff files wait for this repo: {items}. "
    "Read each file in docs/research-handoff. "
    "Decide the build task or feedback to research (add a line to requests.md). "
    "Raise a workbench board for each, and name the handoff file on that board or in tracking.md: "
    "a board or tracking line that names the file marks it picked up. "
    "If you are in the middle of work, finish it first."
)

TEMPLATES = {
    REQUESTS_KIND: (REQUESTS_TEXT, " | "),
    FILES_KIND: (FILES_TEXT, ", "),
}


def compose_handoff_message(row: HandoffRow) -> str:
    """Compose the nudge text of one handoff row from its kind."""
    template, joiner = TEMPLATES[row.kind]
    return template.format(items=joiner.join(row.items))


def _row_of(scan: HandoffReport, kind: str, target: str) -> HandoffRow | None:
    for row in scan.rows:
        if row.kind == kind and row.target == target:
            return row
    return None


async def nudge_chat(runner: TurnSubmitter, scan: HandoffReport, kind: str, target: str) -> bool:
    """Submit one row's nudge text to the chat named by the row's target."""
    row = _row_of(scan, kind, target)
    if row is None:
        return False
    await runner.submit(target, compose_handoff_message(row))
    return True
