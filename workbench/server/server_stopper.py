"""Stop the recorded server process tree."""

from __future__ import annotations

from workbench.core.process_probe import ProcessProbe
from workbench.server.server_pid_file import ServerPidFile


def stop_server(pid_file: ServerPidFile, probe: ProcessProbe = ProcessProbe()) -> bool:
    """Kill the recorded pid tree; True when killed or already gone."""
    record = pid_file.read()
    if record is None:
        return False
    probe.stop_tree(record.pid)
    if probe.is_alive(record.pid):
        return False
    pid_file.remove()
    return True
