"""Route tests for GET /stream: the sequenced session stream."""

import asyncio
import json
from pathlib import Path


from workbench.chat.chat_event import ChatEvent

from workbench.chat.chat_command import SlashCommandParser
from workbench.chat.pending_permission_store import PendingPermissionStore
from workbench.web.routes_chat import ChatRoutes

from routes_chat_fakes import FakeDirectory, make_chat_client, make_resolver


def _frames(body: str) -> list[dict[str, str]]:
    frames = []
    for chunk in body.split("\n\n"):
        if not chunk:
            continue
        frame = {}
        for line in chunk.split("\n"):
            key, _, value = line.partition(": ")
            frame[key] = value
        frames.append(frame)
    return frames


async def _read(routes: ChatRoutes, after: int | None, count: int) -> list[dict[str, str]]:
    """Call the route directly: ASGI test transports buffer endless bodies."""
    response = await routes.stream("main", after)
    body = ""
    async for text in response.body_iterator:
        body += text
        if len(_frames(body)) > count:
            break
    return _frames(body)[1:]


def _app(tmp_path: Path, texts: list[str]):
    resolver, fakes = make_resolver(tmp_path)
    routes = ChatRoutes(resolver, SlashCommandParser(), FakeDirectory(),
                        PendingPermissionStore())
    log = fakes["claude"]._book.session_log("main")
    for text in texts:
        log.append(ChatEvent(kind="text", text=text))
    return routes, log


def test_stream_delivers_offered_event_with_seq_and_no_open_turn(tmp_path: Path) -> None:
    routes, _ = _app(tmp_path, ["a", "b"])
    frames = asyncio.run(_read(routes, 0, 2))
    assert [f["id"] for f in frames] == ["1", "2"]
    assert json.loads(frames[0]["data"])["text"] == "a"


def test_stream_after_skips_older_events(tmp_path: Path) -> None:
    routes, _ = _app(tmp_path, ["a", "b", "c"])
    frames = asyncio.run(_read(routes, 2, 1))
    assert [f["id"] for f in frames] == ["3"]
    assert json.loads(frames[0]["data"])["text"] == "c"


def test_stream_without_after_starts_at_latest(tmp_path: Path) -> None:
    routes, log = _app(tmp_path, ["a"])

    async def run() -> list[dict[str, str]]:
        task = asyncio.create_task(_read(routes, None, 1))
        await asyncio.sleep(0.2)
        log.append(ChatEvent(kind="text", text="new"))
        return await asyncio.wait_for(task, 5)

    frames = asyncio.run(run())
    assert json.loads(frames[0]["data"])["text"] == "new"
    assert frames[0]["id"] == "2"


def test_stream_for_unknown_name_answers_404(tmp_path: Path) -> None:
    client, _, _ = make_chat_client(tmp_path)
    assert client.get("/api/chat/missing/stream").status_code == 404
