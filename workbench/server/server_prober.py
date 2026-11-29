"""Ask the pid file and two probe callables whether the server is up."""

from __future__ import annotations

from dataclasses import dataclass
from typing import Callable

from workbench.server.server_pid_file import ServerPidFile


@dataclass(frozen=True)
class ServerStatus:
    """Result of a probe: what runs and on which port."""

    running: bool
    pid: int | None
    port: int | None


def probe_server(
    pid_file: ServerPidFile,
    pid_alive: Callable[[int], bool],
    port_answers: Callable[[int], bool],
) -> ServerStatus:
    """Running only when a record exists and both probes agree."""
    record = pid_file.read()
    if record is None:
        return ServerStatus(running=False, pid=None, port=None)
    if not pid_alive(record.pid):
        return ServerStatus(running=False, pid=None, port=None)
    if not port_answers(record.port):
        return ServerStatus(running=False, pid=None, port=None)
    return ServerStatus(running=True, pid=record.pid, port=record.port)
