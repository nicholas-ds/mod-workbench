"""HTTP routes that show the research handoff report and nudge a chat."""

from __future__ import annotations

from collections.abc import Callable
from dataclasses import asdict

from fastapi import APIRouter, HTTPException
from pydantic import BaseModel, ConfigDict

from workbench.handoff.handoff_nudger import nudge_chat
from workbench.handoff.handoff_types import HandoffReport
from workbench.panes.chat_turn_sink import TurnSubmitter


class NudgePost(BaseModel):
    """Body of one handoff nudge post."""

    model_config = ConfigDict(frozen=True)

    kind: str
    target: str


class HandoffRoutes:
    """GET /api/handoff shows the report; POST /api/handoff/nudge nudges a chat."""

    def __init__(self, scan_of: Callable[[], HandoffReport], runner: TurnSubmitter) -> None:
        self._scan_of = scan_of
        self._runner = runner
        self.routes = APIRouter()
        self.routes.add_api_route("/api/handoff", self.report, methods=["GET"])
        self.routes.add_api_route("/api/handoff/nudge", self.nudge, methods=["POST"])

    def report(self) -> dict[str, object]:
        return asdict(self._scan_of())

    async def nudge(self, body: NudgePost) -> dict[str, bool]:
        if not await nudge_chat(self._runner, self._scan_of(), body.kind, body.target):
            raise HTTPException(status_code=404)
        return {"nudged": True}
