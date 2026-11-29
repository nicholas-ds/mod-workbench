import asyncio

from workbench.handoff.handoff_nudger import compose_handoff_message, nudge_chat
from workbench.handoff.handoff_types import FILES_KIND, REQUESTS_KIND, HandoffReport, HandoffRow


def make_row(kind: str, target: str, *items: str) -> HandoffRow:
    return HandoffRow(kind=kind, target=target, label=f"{target} {kind}", items=items)


class RecordingRunner:
    def __init__(self) -> None:
        self.submitted: list[tuple[str, str]] = []

    async def submit(self, name: str, text: str) -> None:
        self.submitted.append((name, text))


def test_compose_requests_text_lists_the_items() -> None:
    row = make_row(REQUESTS_KIND, "CityBuilder", "measure ore rates", "map jump gates")
    text = compose_handoff_message(row)
    assert text.startswith("[workbench handoff] ")
    assert "measure ore rates | map jump gates" in text
    assert "Read each requests.md line" in text


def test_compose_files_text_lists_the_items() -> None:
    row = make_row(FILES_KIND, "CityBuilder", "2026-11-18-ore.md", "2026-11-19-gates.md")
    text = compose_handoff_message(row)
    assert text.startswith("[workbench handoff] ")
    assert "2026-11-18-ore.md, 2026-11-19-gates.md" in text
    assert "docs/research-handoff" in text


def test_nudge_submits_the_composed_text_to_the_target() -> None:
    row = make_row(FILES_KIND, "CityBuilder", "2026-11-18-ore.md")
    scan = HandoffReport(rows=(make_row(REQUESTS_KIND, "main", "pick a target"), row),
                         total=2)
    runner = RecordingRunner()
    nudged = asyncio.run(nudge_chat(runner, scan, FILES_KIND, "CityBuilder"))
    assert nudged is True
    assert runner.submitted == [("CityBuilder", compose_handoff_message(row))]


def test_nudge_returns_false_and_submits_nothing_without_a_matching_row() -> None:
    scan = HandoffReport(rows=(make_row(REQUESTS_KIND, "main", "pick a target"),),
                         total=1)
    runner = RecordingRunner()
    nudged = asyncio.run(nudge_chat(runner, scan, FILES_KIND, "Nobody"))
    assert nudged is False
    assert runner.submitted == []
