from fastapi import FastAPI
from fastapi.testclient import TestClient

from workbench.handoff.handoff_nudger import compose_handoff_message
from workbench.handoff.handoff_types import FILES_KIND, REQUESTS_KIND, HandoffReport, HandoffRow
from workbench.web.routes_handoff import HandoffRoutes


def make_row(kind: str, target: str, *items: str) -> HandoffRow:
    return HandoffRow(kind=kind, target=target, label=f"{target} {kind}", items=items)


class RecordingRunner:
    def __init__(self) -> None:
        self.submitted: list[tuple[str, str]] = []

    async def submit(self, name: str, text: str) -> None:
        self.submitted.append((name, text))


def make_client() -> tuple[TestClient, RecordingRunner]:
    runner = RecordingRunner()
    rows = (make_row(REQUESTS_KIND, "main", "pick a target"),
            make_row(FILES_KIND, "CityBuilder", "2026-11-18-ore.md"))
    scan = HandoffReport(rows=rows, total=len(rows))
    app = FastAPI()
    app.include_router(HandoffRoutes(lambda: scan, runner).routes)
    return TestClient(app), runner


def test_get_handoff_returns_the_report_rows() -> None:
    client, _ = make_client()
    response = client.get("/api/handoff")
    assert response.status_code == 200
    assert response.json() == {
        "rows": [
            {"kind": "requests", "target": "main", "label": "main requests",
             "items": ["pick a target"]},
            {"kind": "files", "target": "CityBuilder", "label": "CityBuilder files",
             "items": ["2026-11-18-ore.md"]},
        ],
        "total": 2,
    }


def test_post_nudge_submits_the_body_kind_and_target() -> None:
    client, runner = make_client()
    response = client.post("/api/handoff/nudge",
                           json={"kind": "files", "target": "CityBuilder"})
    row = make_row(FILES_KIND, "CityBuilder", "2026-11-18-ore.md")
    assert response.status_code == 200
    assert response.json() == {"nudged": True}
    assert runner.submitted == [("CityBuilder", compose_handoff_message(row))]


def test_post_nudge_returns_404_when_no_row_matches() -> None:
    client, runner = make_client()
    response = client.post("/api/handoff/nudge",
                           json={"kind": "requests", "target": "Nobody"})
    assert response.status_code == 404
    assert runner.submitted == []
