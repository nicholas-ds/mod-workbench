"""Read the mod root folders from one environment variable."""

from __future__ import annotations

import os
from pathlib import Path


def read_roots(name: str, default: str) -> list[Path]:
    """Split the variable on the path separator and drop empty parts."""
    raw = os.environ.get(name, default)
    return [Path(part) for part in raw.split(os.pathsep) if part.strip()]
