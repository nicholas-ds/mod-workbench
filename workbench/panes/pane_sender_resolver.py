"""Pick the pane sender that matches the terminal multiplexer on this machine."""

from __future__ import annotations

import shutil
from collections.abc import Callable

from workbench.panes.pane_sender import PaneSender, WmuxPaneSender
from workbench.panes.tmux_pane_sender import TmuxPaneSender


class PaneSenderResolver:
    """Pick wmux, then tmux, else a sender whose sends fail closed."""

    def resolve(self, which: Callable[[str], str | None] = shutil.which) -> PaneSender:
        if which("wmux") is not None:
            return WmuxPaneSender()
        if which("tmux") is not None:
            return TmuxPaneSender()
        return WmuxPaneSender()
