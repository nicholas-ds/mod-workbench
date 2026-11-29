"""`GET /api/events`: server-sent events for file changes."""

from __future__ import annotations

import json
from collections.abc import AsyncIterator

from fastapi import APIRouter
from fastapi.responses import StreamingResponse

from workbench.core.change_classifier import ChangeClassifier
from workbench.core.watch import FileChangeWatcher


class EventsRoutes:
    def __init__(self, watcher: FileChangeWatcher, classifier: ChangeClassifier) -> None:
        self._watcher, self._classifier = watcher, classifier
        self.routes = APIRouter()
        self.routes.add_api_route("/api/events", self.stream, methods=["GET"])

    def stream(self) -> StreamingResponse:
        return StreamingResponse(self._events(), media_type="text/event-stream")

    async def _events(self) -> AsyncIterator[str]:
        async for batch in self._watcher.changes(self._classifier.watch_paths()):
            for event in self._classifier.classify(batch):
                yield f"event: {event.kind}\ndata: {json.dumps({'mod': event.mod, 'id': event.id})}\n\n"
