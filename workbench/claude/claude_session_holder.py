"""One open Claude client and one reader task per chat (Task T3).

The holder owns the session lifecycle of a chat: open, send, idle close, and
explicit close for /clear and restart. Stream messages are translated and
offered to the shared TurnBook; job events also reach the job ledger. A
ResultMessage hands the session id and the context percent to the on_result
hook, then arms the idle watcher. Every close goes through SessionClosePolicy,
which stops running jobs, and its notice joins the chat's session log.
"""

from __future__ import annotations

import asyncio
import time
from collections.abc import Awaitable, Callable
from typing import TYPE_CHECKING

from claude_agent_sdk import CanUseTool, ResultMessage

from workbench.chat.chat_activity import ChatActivityReader
from workbench.chat.chat_event import KIND_NOTICE, ChatEvent
from workbench.chat.chat_job_ledger import ChatJobLedger
from workbench.claude.claude_job_event_recorder import ClaudeJobEventRecorder
from workbench.claude.claude_sdk_translator import ClaudeSdkTranslator
from workbench.claude.claude_turn_tracker import ClaudeTurnTracker, TurnMarker, TurnTrackerState
from workbench.claude.cli_pid_file import CliPidFile
from workbench.claude.session_close_policy import SessionClosePolicy
from workbench.chat.session_id_store import SessionIdStore
from workbench.chat.turn_book import TurnBook

if TYPE_CHECKING:
    from workbench.claude.claude_chat_backend import ChatClient


class ClaudeSessionHolder:
    """Keep one open Claude client and one reader task per named chat."""

    def __init__(
        self,
        client_factory: Callable[[str, str, CanUseTool], ChatClient],
        session_store: SessionIdStore,
        translator: ClaudeSdkTranslator,
        book: TurnBook,
        ledger: ChatJobLedger,
        activity_reader: ChatActivityReader,
        job_recorder: ClaudeJobEventRecorder,
        pid_file: CliPidFile,
        on_result: Callable[[str, ResultMessage], Awaitable[None]],
        idle_seconds: float = 300.0,
        on_turn_marker: Callable[[str, TurnMarker], None] = lambda name, marker: None,
        clock: Callable[[], float] = time.monotonic,
    ) -> None:
        self._client_factory = client_factory
        self._session_store = session_store
        self._translator = translator
        self._book = book
        self._ledger = ledger
        self._job_recorder = job_recorder
        self._pid_file = pid_file
        self._on_result = on_result
        self._idle_seconds = idle_seconds
        self._on_turn_marker = on_turn_marker
        self._turn_tracker = ClaudeTurnTracker()
        self._turn_states: dict[str, TurnTrackerState] = {}
        self._clients: dict[str, ChatClient] = {}
        self._policy = SessionClosePolicy(
            self._disconnect, ledger, activity_reader, clock, idle_seconds)
        self._timers: dict[str, asyncio.Task[None]] = {}
        self._readers: dict[str, asyncio.Task[None]] = {}
        self._failures: dict[str, str] = {}

    async def open(self, name: str, permission_callback: CanUseTool) -> ChatClient:
        """Return the open client of the chat, or connect one new client and reader."""
        client = self._clients.get(name)
        if client is not None:
            return client
        return await self._connect_client(name, permission_callback)

    def client_of(self, name: str) -> ChatClient | None:
        return self._clients.get(name)

    async def send(self, name: str, prompt: str) -> None:
        """Cancel the idle timer and hand the prompt to the open client."""
        self._cancel_timer(name)
        client = self._clients.get(name)
        if client is None:
            raise RuntimeError(f"No open Claude session for chat '{name}'.")
        await client.query(prompt)

    async def close(self, name: str) -> None:
        """Close the chat through the policy and log its notice; safe to call twice."""
        if name not in self._clients:
            return
        notice = await self._policy.close(name)
        self._book.offer(name, ChatEvent(KIND_NOTICE, notice))

    async def _disconnect(self, name: str) -> None:
        self._cancel_timer(name)
        self._cancel_reader(name)
        self._turn_states.pop(name, None)
        client = self._clients.pop(name, None)
        if client is None:
            return
        try:
            await client.disconnect()
        except Exception:
            pass
        self._pid_file.remove(name)

    async def close_all(self) -> None:
        """Close every open chat; used at server shutdown."""
        for name in list(self._clients):
            await self.close(name)

    def failure_of(self, name: str) -> str:
        """The reason the reader of the chat died, empty when it did not fail."""
        return self._failures.get(name, "")

    def reader_of(self, name: str) -> asyncio.Task[None] | None:
        return self._readers.get(name)

    def pid_of(self, name: str) -> int | None:
        return self._pid_file.load(name)

    async def _connect_client(self, name: str, permission_callback: CanUseTool) -> ChatClient:
        self._ledger.stop_leftover_on_connect(name)
        client = self._client_factory(name, self._session_store.load(name), permission_callback)
        await client.connect()
        self._clients[name] = client
        self._save_cli_pid(name, client)
        self._failures.pop(name, None)
        self._start_reader(name, client)
        self._start_timer(name)
        return client

    def _start_reader(self, name: str, client: ChatClient) -> None:
        if name in self._readers:
            return
        self._readers[name] = asyncio.create_task(self._read(name, client))

    async def _read(self, name: str, client: ChatClient) -> None:
        try:
            async for message in client.receive_messages():
                self._offer_events(name, message)
                if isinstance(message, ResultMessage):
                    await self._on_result(name, message)
                    self._start_timer(name)
                self._track_turn(name, message)
        except asyncio.CancelledError:
            raise
        except Exception as error:
            self._failures[name] = str(error)
        finally:
            await self.close(name)

    def _track_turn(self, name: str, message: object) -> None:
        state = self._turn_states.get(name, TurnTrackerState())
        advance = self._turn_tracker.advance(state, message)
        self._turn_states[name] = advance.state
        for marker in advance.markers:
            self._on_turn_marker(name, marker)

    def _offer_events(self, name: str, message: object) -> None:
        for event in self._translator.translate(message):
            self._job_recorder.record(name, event)
            self._book.offer(name, event)

    def _start_timer(self, name: str) -> None:
        self._cancel_timer(name)
        self._policy.reset_idle(name)
        self._timers[name] = asyncio.create_task(self._close_when_idle(name))

    async def _close_when_idle(self, name: str) -> None:
        while True:
            await asyncio.sleep(min(self._idle_seconds / 2, 5.0))
            notice = await self._policy.close_if_idle(name)
            if notice is not None:
                self._book.offer(name, ChatEvent(KIND_NOTICE, notice))
                return

    def _cancel_timer(self, name: str) -> None:
        timer = self._timers.pop(name, None)
        if timer is None or timer is asyncio.current_task():
            return
        timer.cancel()

    def _cancel_reader(self, name: str) -> None:
        reader = self._readers.pop(name, None)
        if reader is None or reader is asyncio.current_task():
            return
        reader.cancel()

    def _save_cli_pid(self, name: str, client: ChatClient) -> None:
        pid = self._cli_pid_of(client)
        if pid is not None:
            self._pid_file.save(name, pid)

    # The SDK exposes no public pid, so read it through the private transport chain.
    def _cli_pid_of(self, client: ChatClient) -> int | None:
        pid = getattr(getattr(getattr(client, "_transport", None), "_process", None), "pid", None)
        return pid if isinstance(pid, int) else None
