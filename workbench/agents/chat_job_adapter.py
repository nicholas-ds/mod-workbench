"""Show the background jobs a chat started as agents, with the chat as parent."""

from __future__ import annotations

from collections.abc import Callable, Iterable

from workbench.agents.agent_event import (
    CLAUDE_SOURCE,
    OPENCODE_SOURCE,
    STATE_ERROR,
    STATE_FINISHED,
    STATE_RUNNING,
    AgentEvent,
)
from workbench.agents.agent_registry import AgentRegistry
from workbench.chat.chat_job import (
    KIND_GLM_SESSION,
    STATE_LOST,
    STATE_RUNNING as JOB_RUNNING,
    ChatJob,
)
from workbench.chat.chat_job_ledger import ChatJobLedger

_RECENT_SECONDS = 600


class ChatJobAdapter:
    """Turn ledger rows into agent events and apply them to the agent registry."""

    def __init__(
        self,
        ledger: ChatJobLedger,
        registry: AgentRegistry,
        chat_names: Callable[[], Iterable[str]],
        clock_ms: Callable[[], int],
    ) -> None:
        self._ledger, self._registry = ledger, registry
        self._chat_names, self._clock_ms = chat_names, clock_ms

    def sync(self) -> None:
        """Apply every running or recently ended job of every chat."""
        now_ms = self._clock_ms()
        for chat in self._chat_names():
            for job in self._ledger.list_all(chat):
                if self._is_recent(job, now_ms):
                    self._apply(job)

    def event_of(self, job: ChatJob) -> AgentEvent:
        return AgentEvent(
            source=OPENCODE_SOURCE if job.kind == KIND_GLM_SESSION else CLAUDE_SOURCE,
            agent_id=job.job_id,
            at_ms=job.updated_ms,
            state=self._agent_state(job.state),
            parent_id=job.chat,
            title=job.kind,
            progress=job.result,
        )

    def _apply(self, job: ChatJob) -> None:
        self._registry.apply(self.event_of(job))
        if job.kind == KIND_GLM_SESSION:
            self._registry.register(job.job_id, "", "", job.chat)

    @staticmethod
    def _agent_state(job_state: str) -> str:
        if job_state == JOB_RUNNING:
            return STATE_RUNNING
        return STATE_ERROR if job_state == STATE_LOST else STATE_FINISHED

    @staticmethod
    def _is_recent(job: ChatJob, now_ms: int) -> bool:
        return job.state == JOB_RUNNING or now_ms - job.updated_ms < _RECENT_SECONDS * 1000
