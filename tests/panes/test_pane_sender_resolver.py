"""Tests: PaneSenderResolver picks the sender for the multiplexer found."""

from collections.abc import Callable

from workbench.panes.pane_sender import WmuxPaneSender
from workbench.panes.pane_sender_resolver import PaneSenderResolver
from workbench.panes.tmux_pane_sender import TmuxPaneSender


def fake_which(*found: str) -> Callable[[str], str | None]:
    def which(name: str) -> str | None:
        return f"/usr/bin/{name}" if name in found else None

    return which


def test_resolve_picks_wmux_when_found() -> None:
    sender = PaneSenderResolver().resolve(fake_which("wmux"))
    assert isinstance(sender, WmuxPaneSender)


def test_resolve_picks_wmux_over_tmux_when_both_found() -> None:
    sender = PaneSenderResolver().resolve(fake_which("wmux", "tmux"))
    assert isinstance(sender, WmuxPaneSender)


def test_resolve_picks_tmux_when_only_tmux_found() -> None:
    sender = PaneSenderResolver().resolve(fake_which("tmux"))
    assert isinstance(sender, TmuxPaneSender)


def test_resolve_falls_back_to_wmux_sender_when_none_found() -> None:
    sender = PaneSenderResolver().resolve(fake_which())
    assert isinstance(sender, WmuxPaneSender)
