"""Server-side owner of GLM worker turns: send, follow, answer, report the end."""

from __future__ import annotations

import asyncio
from dataclasses import dataclass, replace
from typing import Awaitable, Callable

from workbench.chat.chat_event import ChatEvent
from workbench.chat.pending_permission_store import PendingPermissionStore
from workbench.chat.permission_card_builder import PermissionCardBuilder
from workbench.opencode.opencode_http_client import OpencodeHttpClient
from workbench.opencode.worker_read_only_rule import WorkerReadOnlyRule

RUNNING, FINISHED, FAILED, STALLED = "running", "finished", "failed", "stalled"
DEFAULT_MODEL = "zai-coding-plan/glm-5.3-flash"
STALL_NUDGE = (
    "You stopped with no change for 2 minutes. "
    "Continue the task, or reply BLOCKED: <reason>."
)


@dataclass(frozen=True)
class WorkerState:
    """What the routes report about one worker session."""

    session: str
    chat: str
    status: str
    result: str = ""
    open_cards: int = 0


@dataclass(frozen=True)
class _Watch:
    seen_requests: frozenset[str]
    last_signature: tuple
    last_change: float
    nudged: bool = False


class WorkerDispatch:
    """Follow worker turns without the dispatching CLI. One task per send."""

    def __init__(
        self,
        get_client: Callable[[], Awaitable[OpencodeHttpClient]],
        permissions: PendingPermissionStore,
        cards: PermissionCardBuilder,
        rule: WorkerReadOnlyRule,
        emit: Callable[[str, ChatEvent], None],
        notify: Callable[[str, str], Awaitable[None]],
        now: Callable[[], float],
        sleep: Callable[[float], Awaitable[None]] = asyncio.sleep,
        stall_seconds: float = 120.0,
        poll_seconds: float = 1.5,
        card_timeout_seconds: float = 600.0,
        on_start: Callable[[str, str], None] = lambda chat, session: None,
        on_end: Callable[[str, str, str, str], None] = lambda chat, session, status, result: None,
    ) -> None:
        self._on_start, self._on_end = on_start, on_end
        self._get_client, self._permissions, self._cards = get_client, permissions, cards
        self._rule, self._emit, self._notify = rule, emit, notify
        self._now, self._sleep = now, sleep
        self._stall_seconds, self._poll_seconds = stall_seconds, poll_seconds
        self._card_timeout_seconds = card_timeout_seconds
        self._states: dict[str, WorkerState] = {}
        self._tasks: dict[str, asyncio.Task] = {}
        self._card_tasks: set[asyncio.Task] = set()

    async def send(self, session: str, chat: str, text: str, model: str = "") -> WorkerState:
        client = await self._get_client()
        model_id = model or DEFAULT_MODEL
        id_before = self._newest_id(await client.messages(session))
        await client.prompt(session, text, model_id)
        self._set(WorkerState(session, chat, RUNNING))
        self._on_start(chat, session)
        self._tasks[session] = asyncio.create_task(
            self._follow(client, session, chat, id_before, model_id))
        return self._states[session]

    def state_of(self, session: str) -> WorkerState | None:
        state = self._states.get(session)
        if state is None:
            return None
        return replace(state, open_cards=len(self._permissions.open_ids()))

    async def wait(self, session: str) -> None:
        task = self._tasks.get(session)
        if task is not None:
            await task

    async def _follow(
        self, client: OpencodeHttpClient, session: str, chat: str, id_before: str, model: str
    ) -> None:
        watch = _Watch(frozenset(), (), self._now())
        try:
            while True:
                messages = await client.messages(session)
                watch = await self._answer_requests(client, session, chat, watch)
                if not await client.is_active(session) and self._is_idle_after(messages, id_before):
                    await self._finish(session, chat, FINISHED, self._reply_text(messages))
                    return
                watch = self._track_change(watch, messages)
                if self._now() - watch.last_change >= self._stall_seconds:
                    if watch.nudged:
                        stalled = f"no change for {int(self._stall_seconds)} seconds after a nudge"
                        await self._finish(session, chat, STALLED, stalled)
                        return
                    await client.prompt(session, STALL_NUDGE, model)
                    watch = replace(watch, nudged=True, last_change=self._now())
                await self._sleep(self._poll_seconds)
        except OSError as error:
            await self._finish(session, chat, FAILED, str(error))

    async def _answer_requests(
        self, client: OpencodeHttpClient, session: str, chat: str, watch: _Watch
    ) -> _Watch:
        seen = watch.seen_requests
        for request in await client.permission_requests(session):
            request_id = str(request.get("id", ""))
            if not request_id or request_id in seen:
                continue
            seen = seen | {request_id}
            if self._rule.is_read_only(request):
                await client.answer_permission(session, request_id, True)
            else:
                self._show_card(client, session, chat, request, request_id)
        return replace(watch, seen_requests=seen)

    def _show_card(
        self, client: OpencodeHttpClient, session: str, chat: str, request: dict, request_id: str
    ) -> None:
        hold_id = self._permissions.hold()
        resources = "\n".join(str(item) for item in request.get("resources") or [])
        action = str(request.get("action", ""))
        self._emit(chat, self._cards.build(hold_id, action, {"command": resources}, None, None))
        task = asyncio.create_task(self._settle_card(client, session, chat, request_id, hold_id))
        self._card_tasks.add(task)
        task.add_done_callback(self._card_tasks.discard)

    async def _settle_card(
        self, client: OpencodeHttpClient, session: str, chat: str, request_id: str, hold_id: str
    ) -> None:
        outcome = await self._permissions.await_decision(hold_id, self._card_timeout_seconds)
        try:
            await client.answer_permission(session, request_id, outcome == "allowed")
        except OSError:
            outcome = "failed to reach worker"
        self._emit(chat, self._cards.settle(hold_id, outcome))

    def _track_change(self, watch: _Watch, messages: list[dict]) -> _Watch:
        signature = (len(messages), self._newest_id(messages), len(self._permissions.open_ids()))
        if signature == watch.last_signature:
            return watch
        return replace(watch, last_signature=signature, last_change=self._now())

    async def _finish(self, session: str, chat: str, status: str, result: str) -> None:
        self._set(WorkerState(session, chat, status, result))
        self._on_end(chat, session, status, result)
        await self._notify(chat, f"[GLM worker {session}] {status}: {result}")

    def _set(self, state: WorkerState) -> None:
        self._states[state.session] = state

    @staticmethod
    def _newest_id(messages: list[dict]) -> str:
        return str(messages[0].get("id", "")) if messages else ""

    @classmethod
    def _is_idle_after(cls, messages: list[dict], id_before: str) -> bool:
        return bool(messages) and messages[0].get("type") == "idle" and cls._newest_id(messages) != id_before

    @staticmethod
    def _reply_text(messages: list[dict]) -> str:
        for message in messages:
            if message.get("type") == "assistant":
                parts = message.get("content") or []
                return "\n".join(str(p.get("text", "")) for p in parts if p.get("type") == "text")
        return ""
