"""WorkerRoutes: send returns at once, get reports state."""

from dataclasses import dataclass

from fastapi import FastAPI
from fastapi.testclient import TestClient

from workbench.opencode.worker_dispatch import RUNNING, WorkerState
from workbench.web.routes_workers import WorkerRoutes


@dataclass
class FakeDispatch:
    sent: list[tuple[str, str, str, str]]

    async def send(self, session: str, chat: str, text: str, model: str = "") -> WorkerState:
        self.sent.append((session, chat, text, model))
        return WorkerState(session, chat, RUNNING)

    def state_of(self, session: str) -> WorkerState | None:
        return WorkerState(session, "c", RUNNING) if session == "s1" else None


def make_client() -> tuple[TestClient, FakeDispatch]:
    dispatch = FakeDispatch([])
    app = FastAPI()
    app.include_router(WorkerRoutes(dispatch).routes)  # type: ignore[arg-type]
    return TestClient(app), dispatch


def test_send_returns_running_state() -> None:
    client, dispatch = make_client()
    reply = client.post("/api/workers/s1/send", json={"chat": "c", "text": "go"})
    assert reply.status_code == 200 and reply.json()["status"] == "running"
    assert dispatch.sent == [("s1", "c", "go", "")]


def test_get_known_and_unknown_session() -> None:
    client, _ = make_client()
    assert client.get("/api/workers/s1").json()["session"] == "s1"
    assert client.get("/api/workers/nope").status_code == 404


def test_send_passes_the_model_to_the_dispatch() -> None:
    client, dispatch = make_client()
    client.post("/api/workers/s1/send", json={"chat": "c", "text": "go", "model": "p/m"})
    assert dispatch.sent == [("s1", "c", "go", "p/m")]
