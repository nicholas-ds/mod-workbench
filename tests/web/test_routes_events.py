from collections.abc import AsyncIterator
from pathlib import Path

from fastapi import FastAPI
from fastapi.testclient import TestClient

from workbench.web.routes_events import EventsRoutes


class Event:
    def __init__(self, kind: str, mod: str | None, id: str | None) -> None:
        self.kind, self.mod, self.id = kind, mod, id


class FakeWatcher:
    def __init__(self, *batches: frozenset[Path]) -> None:
        self._batches = batches

    async def changes(self, paths: list[Path]) -> AsyncIterator[frozenset[Path]]:
        for batch in self._batches:
            yield batch


class FakeClassifier:
    def __init__(self, by_batch: dict[frozenset[Path], tuple[Event, ...]]) -> None:
        self._by_batch = by_batch

    def watch_paths(self) -> list[Path]:
        return []

    def classify(self, batch: frozenset[Path]) -> tuple[Event, ...]:
        return self._by_batch.get(batch, ())


def _client(watcher: FakeWatcher, classifier: FakeClassifier) -> TestClient:
    app = FastAPI()
    app.include_router(EventsRoutes(watcher=watcher, classifier=classifier).routes)
    return TestClient(app)


def _body(client: TestClient) -> str:
    with client.stream("GET", "/api/events") as response:
        return "".join(response.iter_text())


def test_stream_sends_one_named_event_per_watch_event() -> None:
    batch = frozenset({Path("mod/boards/open/b1/board.md")})
    events = {batch: (Event("board", "CityBuilder", "b1"), Event("status", "CityBuilder", None))}
    body = _body(_client(FakeWatcher(batch), FakeClassifier(events)))
    assert body == (
        'event: board\ndata: {"mod": "CityBuilder", "id": "b1"}\n\n'
        'event: status\ndata: {"mod": "CityBuilder", "id": null}\n\n'
    )


def test_stream_sends_nothing_for_a_batch_without_events() -> None:
    batch = frozenset({Path("mod/log/agent.log")})
    body = _body(_client(FakeWatcher(batch), FakeClassifier({})))
    assert body == ""
