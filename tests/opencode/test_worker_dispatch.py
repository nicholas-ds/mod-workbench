"""WorkerDispatch with a fake HTTP client and a fake clock."""

import asyncio

from opencode_fakes import FakeClient, Poll, assistant_msg, idle_msg
from workbench.chat.pending_permission_store import PendingPermissionStore
from workbench.chat.permission_card_builder import PermissionCardBuilder
from workbench.opencode.worker_dispatch import (
    DEFAULT_MODEL, FAILED, FINISHED, STALL_NUDGE, STALLED, WorkerDispatch,
)
from workbench.opencode.worker_read_only_rule import WorkerReadOnlyRule

BASE = idle_msg("m0")
MODS_ROOT = "E:/repos/mods"


class Harness:
    def __init__(self, polls: list[Poll]) -> None:
        self.client = FakeClient(polls)
        self.events: list = []
        self.notes: list[tuple[str, str]] = []
        self.started: list[tuple[str, str]] = []
        self.ended: list[tuple[str, str, str, str]] = []
        self.time = 0.0
        self.permissions = PendingPermissionStore()
        self.dispatch = WorkerDispatch(
            self._client, self.permissions, PermissionCardBuilder(),
            WorkerReadOnlyRule(MODS_ROOT),
            lambda chat, event: self.events.append((chat, event)), self._notify,
            lambda: self.time, self._sleep,
            on_start=lambda chat, session: self.started.append((chat, session)),
            on_end=lambda *row: self.ended.append(row),
        )

    async def _client(self):
        return self.client

    async def _notify(self, chat: str, text: str) -> None:
        self.notes.append((chat, text))

    async def _sleep(self, seconds: float) -> None:
        self.time += seconds
        await asyncio.sleep(0)


def request(action: str, resource: str) -> dict:
    return {"id": "r1", "sessionID": "s-new", "action": action, "resources": [resource]}


def test_turn_completes_and_notifies() -> None:
    async def run() -> Harness:
        done = [idle_msg("m2"), assistant_msg("all done", "m1")]
        h = Harness([Poll(False, [BASE]), Poll(True, [BASE]), Poll(False, done)])
        await h.dispatch.send("s-new", "chat-a", "go")
        await h.dispatch.wait("s-new")
        return h

    h = asyncio.run(run())
    assert h.client.prompts == ["go"]
    assert h.dispatch.state_of("s-new").status == FINISHED
    assert h.notes == [("chat-a", "[GLM worker s-new] finished: all done")]


def test_read_only_request_is_auto_approved() -> None:
    async def run() -> Harness:
        polls = [Poll(False, [BASE]), Poll(True, [BASE], [request("read", "E:/repos/mods/x/a.py")]),
                 Poll(False, [idle_msg("m2")])]
        h = Harness(polls)
        await h.dispatch.send("s-new", "chat-a", "go")
        await h.dispatch.wait("s-new")
        return h

    h = asyncio.run(run())
    assert h.client.answers == [("s-new", "r1", True)]
    assert h.events == []


def test_write_request_becomes_card_without_blocking() -> None:
    async def run() -> Harness:
        polls = [Poll(False, [BASE]), Poll(True, [BASE], [request("write", "E:/repos/mods/x.txt")]),
                 Poll(False, [idle_msg("m2")])]
        h = Harness(polls)
        await h.dispatch.send("s-new", "chat-a", "go")
        await h.dispatch.wait("s-new")
        assert h.client.answers == []
        hold_id = h.permissions.open_ids()[0]
        h.permissions.answer(hold_id, True)
        await asyncio.sleep(0.01)
        return h

    h = asyncio.run(run())
    assert h.events[0][0] == "chat-a" and h.events[0][1].kind == "permission"
    assert h.client.answers == [("s-new", "r1", True)]
    assert h.events[1][1].kind == "permission-settled"


def test_stall_after_two_minutes_notifies() -> None:
    async def run() -> Harness:
        h = Harness([Poll(False, [BASE]), Poll(True, [BASE])])
        await h.dispatch.send("s-new", "chat-a", "go")
        await h.dispatch.wait("s-new")
        return h

    h = asyncio.run(run())
    assert h.dispatch.state_of("s-new").status == STALLED
    assert 240 <= h.time < 400
    assert h.notes[0][0] == "chat-a"


def test_http_error_reports_failed() -> None:
    async def run() -> Harness:
        h = Harness([Poll(False, [BASE])])
        await h.dispatch.send("s-new", "chat-a", "go")

        async def broken(session_id: str) -> list:
            raise OSError("down")

        h.client.messages = broken
        await h.dispatch.wait("s-new")
        return h

    assert asyncio.run(run()).dispatch.state_of("s-new").status == FAILED


def test_first_stall_nudges_the_worker_and_the_second_ends_it() -> None:
    async def run() -> Harness:
        h = Harness([Poll(False, [BASE]), Poll(True, [BASE])])
        await h.dispatch.send("s-new", "chat-a", "go", "p/m")
        await h.dispatch.wait("s-new")
        return h

    h = asyncio.run(run())
    assert h.client.prompts == ["go", STALL_NUDGE]
    assert h.client.prompt_models == ["p/m", "p/m"]
    assert h.dispatch.state_of("s-new").status == STALLED
    assert 240 <= h.time < 400


def test_send_uses_the_default_model_and_reports_job_start_and_end() -> None:
    async def run() -> Harness:
        h = Harness([Poll(False, [BASE]), Poll(True, [BASE]), Poll(False, [idle_msg("m2")])])
        await h.dispatch.send("s-new", "chat-a", "go")
        assert h.started == [("chat-a", "s-new")]
        await h.dispatch.wait("s-new")
        return h

    h = asyncio.run(run())
    assert h.client.prompt_models == [DEFAULT_MODEL]
    assert h.ended == [("chat-a", "s-new", FINISHED, "")]


def test_external_directory_inside_mods_is_read_only() -> None:
    rule = WorkerReadOnlyRule(MODS_ROOT)
    inside = {"action": "external_directory", "resources": ["E:/repos/mods/StarfieldLogistics/*"]}
    outside = {"action": "external_directory", "resources": ["C:/Windows/*"]}
    assert rule.is_read_only(inside)
    assert not rule.is_read_only(outside)
