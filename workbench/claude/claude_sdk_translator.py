"""Translate Claude Agent SDK messages into chat events.

Pure translator: one SDK message in, zero or more `ChatEvent` values out.
Unknown messages and unknown content blocks yield nothing.
"""

from __future__ import annotations

from dataclasses import replace

from claude_agent_sdk import (
    AssistantMessage,
    ResultMessage,
    TaskNotificationMessage,
    TaskProgressMessage,
    TaskStartedMessage,
    TaskUpdatedMessage,
    TextBlock,
    ThinkingBlock,
    ToolUseBlock,
)

from workbench.chat.chat_event import (
    ChatEvent,
    JOB_STATE_RUNNING,
    KIND_ERROR,
    KIND_JOB,
    KIND_RESULT,
    KIND_TEXT,
    KIND_THINKING,
    KIND_TOOL,
)
from workbench.core.tool_input_detail import first_input_detail


class ClaudeSdkTranslator:
    """Translate one Claude Agent SDK message into chat events."""

    def translate(self, message: object) -> tuple[ChatEvent, ...]:
        if isinstance(message, AssistantMessage):
            return self._events_for_assistant(message)
        if isinstance(message, ResultMessage):
            return (self._event_for_result(message),)
        if isinstance(message, TaskStartedMessage):
            return (self._event_for_started(message),)
        if isinstance(message, TaskProgressMessage):
            return (self._event_for_progress(message),)
        if isinstance(message, TaskUpdatedMessage):
            return (self._event_for_updated(message),)
        if isinstance(message, TaskNotificationMessage):
            return (self._event_for_notification(message),)
        return ()

    def _events_for_assistant(self, message: AssistantMessage) -> tuple[ChatEvent, ...]:
        events = self._events_for_blocks(message.content)
        job_tool_use_id = message.parent_tool_use_id or ""
        return tuple(replace(event, job_tool_use_id=job_tool_use_id) for event in events)

    def _events_for_blocks(self, blocks: list) -> tuple[ChatEvent, ...]:
        events: list[ChatEvent] = []
        for block in blocks:
            event = self._event_for_block(block)
            if event is not None:
                events.append(event)
        return tuple(events)

    def _event_for_block(self, block: object) -> ChatEvent | None:
        if isinstance(block, TextBlock):
            return ChatEvent(kind=KIND_TEXT, text=block.text)
        if isinstance(block, ThinkingBlock):
            return ChatEvent(kind=KIND_THINKING)
        if isinstance(block, ToolUseBlock):
            return ChatEvent(
                kind=KIND_TOOL,
                tool_name=block.name,
                detail=first_input_detail(block.input),
            )
        return None

    def _event_for_result(self, message: ResultMessage) -> ChatEvent:
        if message.is_error:
            return ChatEvent(kind=KIND_ERROR, text=message.result or "error")
        return ChatEvent(kind=KIND_RESULT)

    def _event_for_started(self, message: TaskStartedMessage) -> ChatEvent:
        return ChatEvent(
            kind=KIND_JOB,
            text=message.description,
            job_id=message.task_id,
            job_type=message.task_type or "",
            job_state=JOB_STATE_RUNNING,
            job_tool_use_id=message.tool_use_id or "",
        )

    def _event_for_progress(self, message: TaskProgressMessage) -> ChatEvent:
        return ChatEvent(
            kind=KIND_JOB,
            text=message.description,
            tool_name=message.last_tool_name or "",
            job_id=message.task_id,
            job_state=JOB_STATE_RUNNING,
            job_tool_use_id=message.tool_use_id or "",
        )

    def _event_for_updated(self, message: TaskUpdatedMessage) -> ChatEvent:
        state = message.status or str(message.patch.get("status", ""))
        return ChatEvent(kind=KIND_JOB, job_id=message.task_id, job_state=state)

    def _event_for_notification(self, message: TaskNotificationMessage) -> ChatEvent:
        return ChatEvent(
            kind=KIND_JOB,
            detail=message.summary,
            job_id=message.task_id,
            job_state=message.status,
            job_tool_use_id=message.tool_use_id or "",
        )
