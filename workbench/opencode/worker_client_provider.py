"""Hand out a connected OpenCode client for the server the glm scripts started."""

from __future__ import annotations

import json
from pathlib import Path

from workbench.opencode.opencode_http_client import OpencodeHttpClient


class WorkerClientProvider:
    """Read server.json on each call and reuse the client while it does not change."""

    def __init__(self, server_file: Path) -> None:
        self._server_file = server_file
        self._key: tuple[str, str] | None = None
        self._client: OpencodeHttpClient | None = None

    async def get(self) -> OpencodeHttpClient:
        key = self._read_key()
        if self._client is None or key != self._key:
            if self._client is not None:
                await self._client.close()
            self._client = OpencodeHttpClient(key[0], key[1])
            await self._client.connect()
            self._key = key
        return self._client

    def _read_key(self) -> tuple[str, str]:
        try:
            data = json.loads(self._server_file.read_text(encoding="utf-8"))
            return str(data["url"]).rstrip("/"), str(data["password"])
        except (OSError, ValueError, KeyError) as error:
            raise OSError(f"no OpenCode server in {self._server_file}: {error}") from error
