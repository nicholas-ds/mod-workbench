"""WorkerChatPort: cards, jobs and the wake text reach only a known chat."""

import asyncio
from pathlib import Path

from workbench.chat.chat_event import ChatEvent, KIND_PERMISSION, KIND_PERMISSION_SETTLED
from workbench.chat.chat_job import KIND_GLM_SESSION, STATE_FINISHED, STATE_LOST, STATE_RUNNING
from workbench.chat.chat_job_book import ChatJobBook
from workbench.chat.chat_job_ledger import ChatJobLedger
from workbench.chat.chat_job_store import ChatJobStore
from workbench.web.worker_chat_port import WorkerChatPort
from routes_chat_fakes import make_resolver


class KnownDirectory:
    def folder_of(self, name: str) -> str:
        return "E:/m" if name == "main" else ""


def make(tmp_path: Path):
    resolver, fakes = make_resolver(tmp_path)
    ledger = ChatJobLedger(ChatJobBook(), ChatJobStore(tmp_path / "jobs"), lambda: 5)
    return WorkerChatPort(resolver, KnownDirectory(), ledger, lambda: 5), fakes["claude"], ledger


def test_card_event_goes_to_the_session_log_and_counts_as_pending(tmp_path: Path) -> None:
    port, backend, _ = make(tmp_path)
    port.emit("main", ChatEvent(kind=KIND_PERMISSION, text="write", detail="h1"))
    assert backend.activity("main").pending_permissions == 1
    assert backend.session_last_seq("main") == 1
    port.emit("main", ChatEvent(kind=KIND_PERMISSION_SETTLED, text="allowed", detail="h1"))
    assert backend.activity("main").pending_permissions == 0


def test_job_is_recorded_running_then_settled(tmp_path: Path) -> None:
    port, _, ledger = make(tmp_path)
    port.job_started("main", "ses1")
    row = ledger.list_running("main")[0]
    assert (row.job_id, row.kind, row.state) == ("ses1", KIND_GLM_SESSION, STATE_RUNNING)
    port.job_ended("main", "ses1", "finished", "ok")
    assert ledger.list_all("main")[0].state == STATE_FINISHED
    port.job_started("main", "ses2")
    port.job_ended("main", "ses2", "stalled", "no change")
    assert ledger.list_all("main")[1].state == STATE_LOST


def test_unknown_or_empty_chat_gets_nothing(tmp_path: Path) -> None:
    port, backend, ledger = make(tmp_path)
    for chat in ("", "nobody"):
        port.emit(chat, ChatEvent(kind=KIND_PERMISSION, detail="h"))
        port.job_started(chat, "s")
        asyncio.run(port.notify(chat, "text"))
        assert ledger.list_all(chat) == ()
    assert backend.turns == []
    assert backend.session_last_seq("nobody") == 0
