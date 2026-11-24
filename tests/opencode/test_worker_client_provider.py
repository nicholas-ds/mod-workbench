"""WorkerClientProvider reads server.json and reuses the client until it changes."""

import asyncio
import json
from pathlib import Path

import pytest

from workbench.opencode.worker_client_provider import WorkerClientProvider


def write(path: Path, url: str, password: str) -> None:
    path.write_text(json.dumps({"url": url, "password": password, "pid": 1}), encoding="utf-8")


def test_same_server_gives_the_same_connected_client(tmp_path: Path) -> None:
    file = tmp_path / "server.json"
    write(file, "http://127.0.0.1:1/", "pw")

    async def run() -> bool:
        provider = WorkerClientProvider(file)
        first = await provider.get()
        second = await provider.get()
        await first.close()
        return first is second

    assert asyncio.run(run())


def test_changed_server_gives_a_new_client(tmp_path: Path) -> None:
    file = tmp_path / "server.json"
    write(file, "http://127.0.0.1:1", "pw")

    async def run() -> bool:
        provider = WorkerClientProvider(file)
        first = await provider.get()
        write(file, "http://127.0.0.1:2", "pw")
        second = await provider.get()
        await second.close()
        return first is not second

    assert asyncio.run(run())


def test_missing_file_raises_oserror(tmp_path: Path) -> None:
    provider = WorkerClientProvider(tmp_path / "none.json")
    with pytest.raises(OSError):
        asyncio.run(provider.get())
