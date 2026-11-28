"""Send one wake-up turn to every orchestrator chat."""

from __future__ import annotations

from pathlib import Path

from workbench.panes.chat_turn_sink import TurnSubmitter
from workbench.chat.orchestrator_directory import OrchestratorDirectory
from workbench.server.serve_settings import DEFAULT_ROOTS


def wake_text(mods_root: Path) -> str:
    tracking = (mods_root / "tracking.md").as_posix()
    return (
        "[workbench wake] Wake-up call. "
        f"Audit your section in {tracking} and bring it up to date. "
        "Check for new work and new answers. "
        "Decide if anything needs the author: if so, raise a workbench board for it. "
        "If you are in the middle of work, ignore this and continue."
    )


class WakeBroadcaster:
    """Submit the wake text to each chat. A busy chat queues it behind its turn."""

    def __init__(
        self,
        directory: OrchestratorDirectory,
        runner: TurnSubmitter,
        mods_root: Path = Path(DEFAULT_ROOTS),
    ) -> None:
        self._directory = directory
        self._runner = runner
        self._mods_root = mods_root

    async def wake_all(self) -> tuple[str, ...]:
        names = tuple(entry.name for entry in self._directory.entries())
        text = wake_text(self._mods_root)
        for name in names:
            await self._runner.submit(name, text)
        return names
