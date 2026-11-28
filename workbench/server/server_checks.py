"""Concrete probe callables: is a pid alive, does a port answer HTTP."""

from __future__ import annotations

import urllib.request

from workbench.core.process_probe import ProcessProbe


class PidAliveCheck:
    """True when a process with this pid exists (every OS)."""

    def __init__(self, probe: ProcessProbe = ProcessProbe()) -> None:
        self._probe = probe

    def __call__(self, pid: int) -> bool:
        return self._probe.is_alive(pid)


class PortAnswerCheck:
    """True when http://127.0.0.1:<port>/ answers any HTTP response."""

    def __call__(self, port: int) -> bool:
        url = f"http://127.0.0.1:{port}/"
        try:
            with urllib.request.urlopen(url, timeout=2):
                return True
        except Exception:
            return False
