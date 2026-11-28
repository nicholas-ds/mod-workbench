"""Tests for ProcessProbe against real child processes."""

from __future__ import annotations

import subprocess
import sys

from workbench.core.process_probe import ProcessProbe


def test_is_alive_then_stop_tree_on_a_real_child() -> None:
    child = subprocess.Popen([sys.executable, "-c", "import time; time.sleep(30)"])
    probe = ProcessProbe()

    assert probe.is_alive(child.pid) is True
    assert probe.stop_tree(child.pid) is True
    child.wait(timeout=10)
    assert probe.is_alive(child.pid) is False


def test_stop_tree_returns_true_for_a_running_tree_with_grandchildren() -> None:
    parent = subprocess.Popen([sys.executable, "-c", (
        "import subprocess, sys;"
        "subprocess.Popen([sys.executable, '-c', 'import time; time.sleep(30)']);"
        "import time; time.sleep(30)"
    )])
    probe = ProcessProbe()

    assert probe.stop_tree(parent.pid) is True
    parent.wait(timeout=10)


def test_stop_tree_and_is_alive_are_false_for_a_dead_pid() -> None:
    finished = subprocess.Popen([sys.executable, "-c", "pass"])
    finished.wait()
    probe = ProcessProbe()

    assert probe.is_alive(finished.pid) is False
    assert probe.stop_tree(finished.pid) is False


def test_find_by_command_and_listening_ports_on_a_real_listening_child() -> None:
    child = subprocess.Popen(
        [sys.executable, "-c", (
            "import socket,time; s=socket.socket(); s.bind(('127.0.0.1',0)); "
            "s.listen(); print(s.getsockname()[1], flush=True); time.sleep(30)"
        )],
        stdout=subprocess.PIPE,
    )
    probe = ProcessProbe()
    try:
        port = int(child.stdout.readline().strip())
        matched = probe.find_by_command("getsockname")
        assert child.pid in matched
        assert child.pid in probe.find_by_name("python")
        listening = [pid for pid in matched if port in probe.listening_ports(pid)]
        assert listening, f"no matched pid listens on {port}"
    finally:
        probe.stop_tree(child.pid)
        child.wait(timeout=10)
