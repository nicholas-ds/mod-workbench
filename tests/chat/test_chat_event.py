"""Tests for the chat event type (rule R8)."""

import dataclasses
import json

from workbench.chat.chat_event import ChatEvent, KIND_JOB, KIND_TOOL


def test_chat_event_asdict_is_str_only_and_json_round_trips() -> None:
    event = ChatEvent(kind=KIND_TOOL, text="t", tool_name="Bash", detail="git status")
    plain = dataclasses.asdict(event)
    assert all(isinstance(value, str) for value in plain.values())
    assert json.loads(json.dumps(plain)) == plain


def test_job_event_asdict_keeps_job_fields() -> None:
    event = ChatEvent(
        kind=KIND_JOB, text="Probe agent", job_id="a5", job_type="local_agent",
        job_state="running", job_tool_use_id="toolu_1",
    )
    plain = dataclasses.asdict(event)
    assert all(isinstance(value, str) for value in plain.values())
    assert plain["job_id"] == "a5" and plain["job_tool_use_id"] == "toolu_1"


def test_existing_positional_fields_keep_their_order() -> None:
    event = ChatEvent(KIND_TOOL, "t", "Bash", "git status")
    assert list(dataclasses.asdict(event))[:4] == ["kind", "text", "tool_name", "detail"]
