"""Build the WorkerDispatch with its chat port and OpenCode client."""

from __future__ import annotations

from collections.abc import Callable
from pathlib import Path

from workbench.chat.chat_backend_resolver import ChatBackendResolver
from workbench.chat.chat_job_ledger import ChatJobLedger
from workbench.chat.orchestrator_directory import OrchestratorDirectory
from workbench.chat.pending_permission_store import PendingPermissionStore
from workbench.chat.permission_card_builder import PermissionCardBuilder
from workbench.opencode.worker_client_provider import WorkerClientProvider
from workbench.opencode.worker_dispatch import WorkerDispatch
from workbench.opencode.worker_read_only_rule import WorkerReadOnlyRule
from workbench.server.serve_settings import DEFAULT_ROOTS
from workbench.web.worker_chat_port import WorkerChatPort


class WorkerAssembly:
    def build(
        self,
        resolver: ChatBackendResolver,
        directory: OrchestratorDirectory,
        ledger: ChatJobLedger,
        permissions: PendingPermissionStore,
        cards: PermissionCardBuilder,
        server_file: Path,
        clock_ms: Callable[[], int],
        now: Callable[[], float],
    ) -> WorkerDispatch:
        port = WorkerChatPort(resolver, directory, ledger, clock_ms)
        return WorkerDispatch(
            WorkerClientProvider(server_file).get, permissions, cards,
            WorkerReadOnlyRule(DEFAULT_ROOTS),
            port.emit, port.notify, now,
            on_start=port.job_started, on_end=port.job_ended,
        )
