"""The assembled app mounts the worker routes."""

from pathlib import Path

from api_fixtures import make_client, make_mod_repo


def test_worker_send_route_is_mounted(tmp_path: Path) -> None:
    make_mod_repo(tmp_path)
    client = make_client(tmp_path)
    assert client.post("/api/workers/ses_x/send", json={}).status_code == 422
    assert client.get("/api/workers/ses_x").status_code == 404
