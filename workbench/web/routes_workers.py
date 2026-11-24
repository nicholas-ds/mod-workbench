"""HTTP routes for GLM worker turns: send returns at once, get reports state."""

from __future__ import annotations

from dataclasses import asdict

from fastapi import APIRouter, HTTPException
from pydantic import BaseModel

from workbench.opencode.worker_dispatch import WorkerDispatch


class WorkerSendBody(BaseModel):
    chat: str
    text: str
    model: str = ""


class WorkerRoutes:
    """POST a message to a worker session, GET its state and result."""

    def __init__(self, dispatch: WorkerDispatch) -> None:
        self._dispatch = dispatch
        self.routes = APIRouter()
        self.routes.add_api_route("/api/workers/{session}/send", self.send, methods=["POST"])
        self.routes.add_api_route("/api/workers/{session}", self.state, methods=["GET"])

    async def send(self, session: str, body: WorkerSendBody) -> dict[str, object]:
        try:
            state = await self._dispatch.send(session, body.chat, body.text, body.model)
        except OSError as error:
            raise HTTPException(status_code=502, detail=str(error)) from error
        return asdict(state)

    def state(self, session: str) -> dict[str, object]:
        state = self._dispatch.state_of(session)
        if state is None:
            raise HTTPException(status_code=404, detail="unknown worker session")
        return asdict(state)
