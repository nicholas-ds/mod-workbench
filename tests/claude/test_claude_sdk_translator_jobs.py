"""Tests for the Claude SDK translator: task messages and subagent tagging.

Message values come from `briefs/chat-state/probe-plain.jsonl`.
"""

from claude_agent_sdk import (
    AssistantMessage,
    TaskNotificationMessage,
    TaskProgressMessage,
    TaskStartedMessage,
    TaskUpdatedMessage,
    TextBlock,
    ToolUseBlock,
    UserMessage,
)

from workbench.chat.chat_event import ChatEvent, KIND_JOB, KIND_TEXT, KIND_TOOL
from workbench.claude.claude_sdk_translator import ClaudeSdkTranslator

AGENT_TASK = "a5eb774497050e4c9"
AGENT_TOOL_USE = "toolu_013Piqjhey7svwrzp8GKjExb"


def translate(message: object) -> tuple[ChatEvent, ...]:
    return ClaudeSdkTranslator().translate(message)


def test_task_started_becomes_running_job_event() -> None:
    message = TaskStartedMessage(
        subtype="task_started", data={}, task_id=AGENT_TASK,
        description="Probe agent sleep and echo", uuid="u", session_id="s",
        tool_use_id=AGENT_TOOL_USE, task_type="local_agent",
    )
    assert translate(message) == (ChatEvent(
        KIND_JOB, text="Probe agent sleep and echo", job_id=AGENT_TASK,
        job_type="local_agent", job_state="running", job_tool_use_id=AGENT_TOOL_USE,
    ),)


def test_bash_task_started_keeps_task_type() -> None:
    message = TaskStartedMessage(
        subtype="task_started", data={}, task_id="bs9xq5yil",
        description="Sleep 25 seconds then echo probe marker", uuid="u",
        session_id="s", task_type="local_bash",
    )
    (event,) = translate(message)
    assert (event.job_type, event.job_tool_use_id) == ("local_bash", "")


def test_task_progress_carries_description_and_last_tool() -> None:
    message = TaskProgressMessage(
        subtype="task_progress", data={}, task_id=AGENT_TASK,
        description="Running Sleep for 40 seconds",
        usage={"total_tokens": 1, "tool_uses": 1, "duration_ms": 1},
        uuid="u", session_id="s", last_tool_name="Bash",
    )
    assert translate(message) == (ChatEvent(
        KIND_JOB, text="Running Sleep for 40 seconds", tool_name="Bash",
        job_id=AGENT_TASK, job_state="running",
    ),)


def test_task_updated_takes_status() -> None:
    message = TaskUpdatedMessage(
        subtype="task_updated", data={}, task_id=AGENT_TASK,
        patch={"status": "completed", "end_time": 1795556656398}, status="completed",
    )
    assert translate(message) == (
        ChatEvent(KIND_JOB, job_id=AGENT_TASK, job_state="completed"),)


def test_task_updated_without_status_reads_patch() -> None:
    message = TaskUpdatedMessage(
        subtype="task_updated", data={}, task_id=AGENT_TASK, patch={"status": "killed"},
    )
    (event,) = translate(message)
    assert event.job_state == "killed"


def test_task_notification_carries_summary_and_status() -> None:
    message = TaskNotificationMessage(
        subtype="task_notification", data={}, task_id="bs9xq5yil",
        status="completed", output_file="out.txt",
        summary='Background command "Sleep" completed (exit code 0)',
        uuid="u", session_id="s",
    )
    assert translate(message) == (ChatEvent(
        KIND_JOB, detail='Background command "Sleep" completed (exit code 0)',
        job_id="bs9xq5yil", job_state="completed",
    ),)


def test_subagent_events_carry_parent_tool_use_id() -> None:
    blocks = [TextBlock(text="done"), ToolUseBlock(id="1", name="Bash", input={})]
    message = AssistantMessage(
        content=blocks, model="m", parent_tool_use_id=AGENT_TOOL_USE)
    events = translate(message)
    assert [event.kind for event in events] == [KIND_TEXT, KIND_TOOL]
    assert {event.job_tool_use_id for event in events} == {AGENT_TOOL_USE}


def test_orchestrator_events_have_no_job_tool_use_id() -> None:
    message = AssistantMessage(content=[TextBlock(text="hi")], model="m")
    (event,) = translate(message)
    assert event.job_tool_use_id == ""


def test_subagent_user_message_gives_no_events() -> None:
    message = UserMessage(content=[], parent_tool_use_id=AGENT_TOOL_USE)
    assert translate(message) == ()
