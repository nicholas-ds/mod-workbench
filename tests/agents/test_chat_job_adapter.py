"""sync_chat_jobs: ledger jobs show in the agent list with the chat as parent."""

from collections.abc import Callable
from pathlib import Path

from workbench.agents.agent_registry import AgentRegistry
from workbench.agents.agent_store import AgentStore
from workbench.agents.chat_job_adapter import sync_chat_jobs
from workbench.chat.chat_job import (
    KIND_CLAUDE_AGENT,
    KIND_GLM_SESSION,
    STATE_FINISHED,
    STATE_LOST,
    STATE_RUNNING,
    ChatJob,
)
from workbench.chat.chat_job_book import ChatJobBook
from workbench.chat.chat_job_ledger import ChatJobLedger
from workbench.chat.chat_job_store import ChatJobStore

NOW_MS = 10_000_000


def job(job_id: str, kind: str, state: str, updated_ms: int = NOW_MS) -> ChatJob:
    return ChatJob(job_id, kind, "main", "t", state, "r", NOW_MS, updated_ms)


def make(tmp_path: Path, jobs: list[ChatJob]) -> tuple[Callable[[], None], AgentRegistry]:
    ledger = ChatJobLedger(ChatJobBook(), ChatJobStore(tmp_path), lambda: NOW_MS)
    for row in jobs:
        ledger.record(row)
    registry = AgentRegistry(AgentStore(None), clock_ms=lambda: NOW_MS)

    def sync() -> None:
        sync_chat_jobs(ledger, registry, lambda: ["main"], lambda: NOW_MS)
    return sync, registry


def test_jobs_become_agents_with_the_chat_as_parent(tmp_path: Path) -> None:
    sync, registry = make(tmp_path, [
        job("a1", KIND_CLAUDE_AGENT, STATE_RUNNING),
        job("ses1", KIND_GLM_SESSION, STATE_FINISHED),
        job("a2", KIND_CLAUDE_AGENT, STATE_LOST),
    ])
    sync()
    views = {view.agent_id: view for view in registry.snapshot()}
    assert {view.parent_id for view in views.values()} == {"main"}
    assert views["a1"].source == "claude" and views["a1"].state == "running"
    assert views["ses1"].source == "opencode" and views["ses1"].state == "finished"
    assert views["ses1"].registered and views["ses1"].orchestrator == "main"
    assert views["a2"].state == "error"


def test_old_finished_jobs_are_not_applied(tmp_path: Path) -> None:
    sync, registry = make(tmp_path, [
        job("old", KIND_CLAUDE_AGENT, STATE_FINISHED, updated_ms=NOW_MS - 3_600_000)])
    sync()
    assert registry.snapshot() == []
