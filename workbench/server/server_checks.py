"""Probe callable: does a localhost port answer HTTP."""

from __future__ import annotations

import urllib.request


def port_answers(port: int) -> bool:
    """True when http://127.0.0.1:<port>/ answers any HTTP response."""
    url = f"http://127.0.0.1:{port}/"
    try:
        with urllib.request.urlopen(url, timeout=2):
            return True
    except Exception:
        return False
