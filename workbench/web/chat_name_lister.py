"""List every chat name: each orchestrator and its threads."""

from __future__ import annotations

from workbench.chat.orchestrator_directory import OrchestratorDirectory
from workbench.chat.thread_registry import ThreadRegistry


class ChatNameLister:
    def __init__(self, directory: OrchestratorDirectory, threads: ThreadRegistry) -> None:
        self._directory, self._threads = directory, threads

    def names(self) -> list[str]:
        names: list[str] = []
        for entry in self._directory.entries():
            names.append(entry.name)
            names.extend(thread.name for thread in self._threads.list_threads(entry.name))
        return names
