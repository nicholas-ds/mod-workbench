import asyncio
from pathlib import Path

from workbench.chat.orchestrator_directory import OrchestratorEntry
from workbench.chat.wake_broadcaster import WakeBroadcaster, wake_text

MODS_ROOT = Path("Z:/repos/mods")


class FakeDirectory:
    def entries(self) -> tuple[OrchestratorEntry, ...]:
        return (OrchestratorEntry("main", "x"), OrchestratorEntry("CityBuilder", "y"))


class RecordingRunner:
    def __init__(self) -> None:
        self.submitted: list[tuple[str, str]] = []

    async def submit(self, name: str, text: str) -> None:
        self.submitted.append((name, text))


def test_wake_all_submits_the_wake_text_to_every_chat() -> None:
    runner = RecordingRunner()
    woken = asyncio.run(WakeBroadcaster(FakeDirectory(), runner, MODS_ROOT).wake_all())
    assert woken == ("main", "CityBuilder")
    assert runner.submitted == [("main", wake_text(MODS_ROOT)), ("CityBuilder", wake_text(MODS_ROOT))]


def test_wake_text_names_the_injected_tracking_file() -> None:
    assert "Z:/repos/mods/tracking.md" in wake_text(MODS_ROOT)
