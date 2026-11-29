"""Read a pane owner's status TOML file."""

from __future__ import annotations

import tomllib
from collections.abc import Callable
from pathlib import Path

from workbench.notices.loop_types import OwnerSignal
from workbench.notices.owner_id import OwnerId

StatusFileOf = Callable[[OwnerId], Path | None]

_SIGNAL_KEYS = (
    "prompt_notice",
    "prompt_at",
    "activity",
    "activity_at",
    "last_tool",
    "last_tool_at",
    "phase",
    "summary",
)


def is_idle(status_file_of: StatusFileOf, owner: OwnerId) -> bool:
    """True only when the status file says `activity = "idle"`."""
    data = _read(status_file_of, owner)
    return data is not None and data.get("activity") == "idle"


def read_context_percent(status_file_of: StatusFileOf, owner: OwnerId) -> float | None:
    """The `context_percent` of the status file; None when unreadable or not numeric."""
    data = _read(status_file_of, owner)
    if data is None:
        return None
    percent = data.get("context_percent")
    if isinstance(percent, bool) or not isinstance(percent, (int, float)):
        return None
    return float(percent)


def read_signal(status_file_of: StatusFileOf, owner: OwnerId) -> OwnerSignal | None:
    """Build the signal from the status file; None when unreadable."""
    data = _read(status_file_of, owner)
    if data is None:
        return None
    values = {key: str(data.get(key, "")) for key in _SIGNAL_KEYS}
    return OwnerSignal(**values)


def _read(status_file_of: StatusFileOf, owner: OwnerId) -> dict[str, object] | None:
    path = status_file_of(owner)
    if path is None:
        return None
    try:
        with path.open("rb") as handle:
            return tomllib.load(handle)
    except (OSError, tomllib.TOMLDecodeError):
        return None
