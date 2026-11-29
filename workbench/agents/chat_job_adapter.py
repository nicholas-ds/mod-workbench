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


def sync_chat_jobs(
    ledger: ChatJobLedger,
    registry: AgentRegistry,
    chat_names: Callable[[], Iterable[str]],
    clock_ms: Callable[[], int],
) -> None:
    """Apply every running or recently ended job of every chat."""
    now_ms = clock_ms()
    for chat in chat_names():
        for job in ledger.list_all(chat):
            if _is_recent(job, now_ms):
                _apply(registry, job)


def chat_job_event(job: ChatJob) -> AgentEvent:
    return AgentEvent(
        source=OPENCODE_SOURCE if job.kind == KIND_GLM_SESSION else CLAUDE_SOURCE,
        agent_id=job.job_id,
        at_ms=job.updated_ms,
        state=_agent_state(job.state),
        parent_id=job.chat,
        title=job.kind,
        progress=job.result,
    )


def _apply(registry: AgentRegistry, job: ChatJob) -> None:
    registry.apply(chat_job_event(job))
    if job.kind == KIND_GLM_SESSION:
        registry.register(job.job_id, "", "", job.chat)


def _agent_state(job_state: str) -> str:
    if job_state == JOB_RUNNING:
        return STATE_RUNNING
    return STATE_ERROR if job_state == STATE_LOST else STATE_FINISHED


def _is_recent(job: ChatJob, now_ms: int) -> bool:
    return job.state == JOB_RUNNING or now_ms - job.updated_ms < _RECENT_SECONDS * 1000
