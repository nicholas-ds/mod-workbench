"""Assemble a NoticeDispatcher for one mod from real parts."""

from __future__ import annotations

from collections.abc import Callable
from pathlib import Path

from workbench.chat.chat_backend_resolver import ChatBackendResolver
from workbench.chat.thread_registry import ChatThread, ThreadRegistry
from workbench.core.config import ModConfig
from workbench.mods.pane_directory import PaneDirectory
from workbench.notices.board_owner_store import BoardOwnerStore
from workbench.notices.chat_recipient import ChatRecipient
from workbench.notices.context_policy import ContextPolicy
from workbench.notices.fresh_start_prompt import FreshStartPrompt
from workbench.notices.notice_composer import NoticeComposer
from workbench.notices.notice_dispatcher import NoticeDispatcher
from workbench.notices.owner_id import OwnerKind, OwnerId
from workbench.notices.owner_inbox import OwnerInbox
from workbench.notices.owner_resolver import OwnerResolver
from workbench.notices import pane_status
from workbench.notices.pane_recipient import PaneRecipient
from workbench.notices.repo_session_recipient import RepoSessionRecipient
from workbench.notices.recipient_resolver import RecipientResolver
from workbench.panes.chat_turn_sink import ChatTurnSink
from workbench.panes.pane_registry import OrchestratorPane
from workbench.panes.pane_sender import PaneSender


class LatestHandoffReader:
    """Read the newest handoff file of a repo's notes folder."""

    def __init__(self, notes_dir: Path) -> None:
        self._notes_dir = notes_dir

    def read(self, owner: OwnerId) -> str | None:
        """Return the text of the newest `handoff-*.md`, None when there is none."""
        paths = sorted(self._notes_dir.glob("handoff-*.md"),
                       key=lambda path: path.stat().st_mtime)
        if not paths:
            return None
        try:
            return paths[-1].read_text(encoding="utf-8")
        except OSError:
            return None


def build_dispatcher(pane_directory: PaneDirectory, pane_sender: PaneSender,
                     chat_sink: ChatTurnSink | None, thread_registry: ThreadRegistry,
                     backends: ChatBackendResolver, now: Callable[[], str],
                     new_id: Callable[[], str],
                     cfg: ModConfig) -> NoticeDispatcher:
    """Wire the delivery pipeline for one mod from injected parts."""
    def find_pane(owner: OwnerId) -> OrchestratorPane | None:
        entry = pane_directory.find(owner.key)
        return None if entry is None else entry.pane

    def status_file_of(owner: OwnerId) -> Path | None:
        entry = pane_directory.find(owner.key)
        return None if entry is None else entry.status_file

    def send_turn(name: str, text: str) -> bool:
        return False if chat_sink is None else chat_sink.send(name, text)

    def is_known(name: str) -> bool:
        return (ChatThread.split_name(name)[1] == ""
                or thread_registry.contains(name))

    pane_recipient = PaneRecipient(
        find_pane, pane_sender,
        lambda owner: pane_status.read_context_percent(status_file_of, owner),
        lambda owner: pane_status.is_idle(status_file_of, owner))
    chat_recipient = ChatRecipient(
        send_turn,
        lambda name: backends.backend_of(name).context_percent(name),
        is_known,
        lambda name: ChatThread.split_name(name)[0],
        lambda orchestrator: thread_registry.add(orchestrator).name)
    repo_recipient = RepoSessionRecipient(
        send_turn,
        lambda orchestrator: thread_registry.add(orchestrator).name)
    recipients = RecipientResolver({OwnerKind.PANE: pane_recipient,
                                    OwnerKind.CHAT: chat_recipient,
                                    OwnerKind.REPO: repo_recipient})
    return NoticeDispatcher(
        owner_resolver=OwnerResolver(
            BoardOwnerStore(), OwnerId(OwnerKind.REPO, cfg.name),
            lambda owner: recipients.resolve(owner).is_reachable(owner)),
        composer=NoticeComposer(), inbox=OwnerInbox.of_mod(cfg.repo),
        recipient_resolver=recipients,
        context_policy=ContextPolicy(), fresh_prompt=FreshStartPrompt(),
        handoff_text_of=LatestHandoffReader(cfg.repo / "notes").read,
        new_id=new_id, now=now)
