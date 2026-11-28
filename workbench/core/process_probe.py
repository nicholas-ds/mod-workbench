"""Process checks for every OS: is a pid alive, stop a process tree."""

from __future__ import annotations

import os

import psutil

_CATCH = (psutil.NoSuchProcess, psutil.AccessDenied)


class ProcessProbe:
    """Process liveness and tree stops through psutil, on Windows, Linux and macOS."""

    def is_alive(self, pid: int) -> bool:
        """True when a process with this pid exists and has not exited."""
        try:
            return psutil.Process(pid).status() != psutil.STATUS_ZOMBIE
        except psutil.NoSuchProcess:
            return False
        except psutil.AccessDenied:
            return True

    def stop_tree(self, pid: int) -> bool:
        """Kill the process and all its children; True when it was running."""
        try:
            process = psutil.Process(pid)
        except _CATCH:
            return False
        tree = process.children(recursive=True)
        tree.append(process)
        for victim in tree:
            try:
                victim.kill()
            except _CATCH:
                pass
        psutil.wait_procs(tree, timeout=5)
        return True

    def find_by_command(self, fragment: str) -> tuple[int, ...]:
        """Pids whose joined command line contains the fragment, current process excluded."""
        pids: list[int] = []
        for process in psutil.process_iter(["pid", "cmdline"]):
            try:
                if process.info["pid"] == os.getpid():
                    continue
                command_line = " ".join(process.info["cmdline"] or ())
                if fragment in command_line:
                    pids.append(process.info["pid"])
            except _CATCH:
                continue
        return tuple(pids)

    def find_by_name(self, name: str) -> tuple[int, ...]:
        """Pids whose process name equals the name, ignoring .exe endings and case."""
        pids: list[int] = []
        for process in psutil.process_iter(["pid", "name"]):
            try:
                process_name = (process.info["name"] or "").removesuffix(".exe").casefold()
                if process_name == name.casefold():
                    pids.append(process.info["pid"])
            except _CATCH:
                continue
        return tuple(pids)

    def listening_ports(self, pid: int) -> tuple[int, ...]:
        """TCP ports this pid listens on; empty when the pid is gone or unreachable."""
        try:
            process = psutil.Process(pid)
            connections = getattr(process, "net_connections", process.connections)(kind="tcp")
        except _CATCH:
            return ()
        return tuple(
            sorted({connection.laddr.port for connection in connections if connection.status == psutil.CONN_LISTEN})
        )
