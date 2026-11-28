"""Send one author message line into a tmux pane."""

from __future__ import annotations

from workbench.panes.pane_sender import PaneSender


class TmuxPaneSender(PaneSender):
    """Type one line into a tmux pane with literal send-keys commands."""

    def _type_line(self, surface: str, line: str) -> list[str]:
        return ["tmux", "send-keys", "-t", surface, "-l", line]

    def _press_enter(self, surface: str) -> list[str]:
        return ["tmux", "send-keys", "-t", surface, "Enter"]
