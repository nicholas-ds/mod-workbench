"""Build a ready-to-run ServerControlCommand for the mod-workbench repo."""

from __future__ import annotations

import sys
import time
from collections.abc import Callable
from datetime import datetime
from pathlib import Path

from workbench.core.process_probe import ProcessProbe
from workbench.server.detached_server_launcher import DetachedServerLauncher
from workbench.server.server_checks import port_answers
from workbench.server.server_control_command import ServerControlCommand
from workbench.server.server_pid_file import ServerPidFile
from workbench.server.server_prober import probe_server
from workbench.server.server_stopper import stop_server

POLL_SECONDS = 0.5
POLL_LIMIT = 40  # 40 polls 0.5 s apart cover 20 s


def _clock() -> str:
    return datetime.now().isoformat(timespec="seconds")


def _sleep(seconds: float) -> None:
    time.sleep(seconds)


def wait_until_up(port: int, sleep: Callable[[float], None] = _sleep) -> bool:
    """Poll the port every half second for 20 s; True once it answers."""
    for _ in range(POLL_LIMIT):
        if port_answers(port):
            return True
        sleep(POLL_SECONDS)
    return False


def build_server_control(repo_root: Path, clock: Callable[[], str] = _clock,
                         sleep: Callable[[float], None] = _sleep) -> ServerControlCommand:
    """Return the command wired to the repo's status folder and this interpreter."""
    pid_file = ServerPidFile(repo_root / "status" / "workbench_server.json")
    log_path = repo_root / "status" / "workbench_server.log"
    return ServerControlCommand(
        prober=lambda: probe_server(pid_file, ProcessProbe().is_alive, port_answers),
        launcher=DetachedServerLauncher(Path(sys.executable), log_path),
        stopper=lambda: stop_server(pid_file),
        pid_file=pid_file,
        working_dir=repo_root,
        now=clock,
        wait_until_up=lambda port: wait_until_up(port, sleep),
    )
