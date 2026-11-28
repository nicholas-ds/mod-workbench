"""Decide whether one OpenCode permission request is read-only (auto-approved)."""

from __future__ import annotations

import os

READ_ONLY_COMMANDS = frozenset({
    "rg", "grep", "Select-String", "Get-Content", "cat", "head", "tail", "ls",
    "Get-ChildItem", "ForEach-Object", "Where-Object", "Measure-Object",
    "Select-Object", "Sort-Object", "Write-Output", "Get-Item", "Group-Object",
    "Split-Path", "Join-Path", "Test-Path", "Format-Table", "Format-List",
    "Out-String", "echo", "find", "sed", "wc", "sort", "uniq", "cut",
})
WRITING_FLAGS = {
    "find": ("-delete", "-exec", "-execdir", "-ok", "-okdir", "-fprint", "-fprintf", "-fls"),
    "sed": ("-i", "--in-place"),
}
READ_ONLY_GIT_COMMANDS = frozenset({"diff", "log", "show", "status"})
READ_TOOLS = frozenset({"read", "glob", "grep", "list", "external_directory"})


class WorkerReadOnlyRule:
    """Pure rule: bash read-only commands and read tools inside the allowed root."""

    def __init__(self, allowed_root: str) -> None:
        self._allowed_root = os.path.normcase(allowed_root)
        self._root_prefix = os.path.normcase(allowed_root.rstrip("/\\") + "/")

    def is_read_only(self, request: dict) -> bool:
        action = str(request.get("action", ""))
        resources = [str(item) for item in request.get("resources") or []]
        if action == "bash":
            return all(self._is_read_only_command(item) for item in resources)
        if action in READ_TOOLS:
            return all(self._is_inside_root(item) for item in resources)
        return False

    def _is_inside_root(self, resource: str) -> bool:
        path = os.path.normcase(resource)
        return path == self._allowed_root or path.startswith(self._root_prefix)

    def _is_read_only_command(self, pattern: str) -> bool:
        words = pattern.split()
        if not words:
            return False
        is_read_only_git = (
            words[0] == "git" and len(words) > 1 and words[1] in READ_ONLY_GIT_COMMANDS
        )
        if not is_read_only_git and words[0] not in READ_ONLY_COMMANDS:
            return False
        flags = WRITING_FLAGS.get(words[0], ())
        return not any(word.startswith(flag) for word in words for flag in flags)
