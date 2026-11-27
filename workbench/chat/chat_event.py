"""Chat event type for chat sessions (rule R8).

A frozen, JSON-safe record of one piece of a chat exchange. Every field is
`str`, so the event crosses the file/CLI boundary unchanged.

A `KIND_JOB` event reports one background task (agent or shell). It reuses
the shared fields: `text` is the task description, `tool_name` the last tool
the task used, `detail` the end summary. `job_tool_use_id` is the tool use
that started the job. A subagent's own text and tool events carry the same
`job_tool_use_id`, so a page can group them under their job.
"""

from __future__ import annotations

from dataclasses import dataclass

KIND_TEXT = "text"
KIND_THINKING = "thinking"
KIND_TOOL = "tool"
KIND_RESULT = "result"
KIND_ERROR = "error"
KIND_NOTICE = "notice"
KIND_CLEARED = "cleared"
KIND_USER = "user"
KIND_HANDOFF = "handoff"
KIND_PERMISSION = "permission"
KIND_PERMISSION_SETTLED = "permission-settled"
KIND_JOB = "job"

JOB_STATE_RUNNING = "running"


@dataclass(frozen=True)
class ChatEvent:
    kind: str
    text: str = ""
    tool_name: str = ""
    detail: str = ""
    job_id: str = ""
    job_type: str = ""
    job_state: str = ""
    job_tool_use_id: str = ""
