"""Edge between worker turns and the chat that sent them."""

from __future__ import annotations

from collections.abc import Callable

from workbench.chat.chat_backend_resolver import ChatBackendResolver
from workbench.chat.chat_event import ChatEvent
from workbench.chat.chat_job import (
    KIND_GLM_SESSION,
    STATE_FINISHED,
    STATE_LOST,
    STATE_RUNNING,
    ChatJob,
)
from workbench.chat.chat_job_ledger import ChatJobLedger
from workbench.chat.orchestrator_directory import OrchestratorDirectory

_STARTED_BY = "worker_dispatch"
_FINISHED = "finished"


class WorkerChatPort:
    """Show worker cards in a chat, count workers as its jobs, wake it at the end.

    A chat the directory does not know gets nothing: a worker sent without an owner is silent.
    """

    def __init__(
        self,
        resolver: ChatBackendResolver,
        directory: OrchestratorDirectory,
        ledger: ChatJobLedger,
        clock_ms: Callable[[], int],
    ) -> None:
        self._resolver, self._directory = resolver, directory
        self._ledger, self._clock_ms = ledger, clock_ms

    def emit(self, chat: str, event: ChatEvent) -> None:
        if self._is_known(chat):
            self._resolver.backend_of(chat).post_event(chat, event)

    async def notify(self, chat: str, text: str) -> None:
        if self._is_known(chat):
            await self._resolver.submit(chat, text)

    def job_started(self, chat: str, session: str) -> None:
        if self._is_known(chat):
            now = self._clock_ms()
            self._ledger.record(
                ChatJob(session, KIND_GLM_SESSION, chat, _STARTED_BY, STATE_RUNNING, "", now, now)
            )

    def job_ended(self, chat: str, session: str, status: str, result: str) -> None:
        if self._is_known(chat):
            state = STATE_FINISHED if status == _FINISHED else STATE_LOST
            self._ledger.settle(chat, session, state, result)

    def _is_known(self, chat: str) -> bool:
        return chat != "" and self._directory.folder_of(chat) != ""
