"""Stop the recorded server process tree."""

from __future__ import annotations

from workbench.core.process_probe import ProcessProbe
from workbench.server.server_pid_file import ServerPidFile


class ServerStopper:
    """Stop the server in the pid file and clean the file up afterwards."""

    def __init__(
        self,
        pid_file: ServerPidFile,
        probe: ProcessProbe = ProcessProbe(),
    ) -> None:
        self._pid_file = pid_file
        self._probe = probe

    def stop(self) -> bool:
        """Kill the recorded pid tree; True when killed or already gone."""
        record = self._pid_file.read()
        if record is None:
            return False
        self._probe.stop_tree(record.pid)
        if self._probe.is_alive(record.pid):
            return False
        self._pid_file.remove()
        return True
