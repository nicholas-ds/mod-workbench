"""An author prompt ends on its own turn, never on a self-started one."""

import asyncio
from collections.abc import AsyncIterator

from workbench.chat.chat_command import COMMAND_PROMPT, ChatCommand
from workbench.chat.chat_event import KIND_RESULT, KIND_TEXT, ChatEvent
from workbench.chat.session_id_store import SessionIdStore

from runner_fakes import (
    FakeChatClient,
    FakeClientFactory,
    FakeSessionLister,
    StubHistoryLoader,
    make_assistant,
    make_echo,
    make_init,
    make_result,
)
from workbench.chat.pending_permission_store import PendingPermissionStore
from workbench.chat.permission_card_builder import PermissionCardBuilder
from workbench.chat.slash_command_lister import SlashCommandLister
from workbench.chat.turn_book import TurnBook
from workbench.claude.claude_chat_backend import ClaudeChatBackend
from workbench.claude.claude_sdk_translator import ClaudeSdkTranslator


class SelfTurnFirstClient(FakeChatClient):
    """Answers a prompt with a self-started turn first, then the prompt's own turn."""

    async def receive_messages(self) -> AsyncIterator[object]:
        await self._turn_ready.wait()
        yield make_init()
        yield make_assistant("SAW")
        yield make_result("s1")
        yield make_init()
        yield make_echo(self.last_prompt)
        yield make_assistant("BANANA")
        yield make_result("s1")
        await asyncio.Event().wait()


class SelfTurnFirstFactory(FakeClientFactory):
    def __call__(self, name: str, resume: str, can_use_tool: object = None) -> FakeChatClient:
        client = SelfTurnFirstClient()
        self.clients.append(client)
        return client


async def test_prompt_ends_on_its_own_result_not_on_the_self_started_one() -> None:
    runner = ClaudeChatBackend(
        TurnBook(), SelfTurnFirstFactory(), SessionIdStore(None), ClaudeSdkTranslator(),
        PendingPermissionStore(), PermissionCardBuilder(), StubHistoryLoader(),
        SlashCommandLister(), FakeSessionLister(),
    )
    events = tuple([
        event async for event in runner.run("coder", ChatCommand(COMMAND_PROMPT, "banana"))
    ])
    texts = [event.text for event in events if event.kind == KIND_TEXT]
    assert texts[-1] == "BANANA"
    assert events[-1] == ChatEvent(KIND_RESULT)
    await runner._release_processes()
