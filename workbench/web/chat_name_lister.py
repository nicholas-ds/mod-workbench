"""List every chat name: each orchestrator and its threads."""

from __future__ import annotations

from workbench.chat.orchestrator_directory import OrchestratorDirectory
from workbench.chat.thread_registry import ThreadRegistry


def chat_names(directory: OrchestratorDirectory, threads: ThreadRegistry) -> list[str]:
    names: list[str] = []
    for entry in directory.entries():
        names.append(entry.name)
        names.extend(thread.name for thread in threads.list_threads(entry.name))
    return names
