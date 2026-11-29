"""Fixtures for the e2e browser tests: server URL, an Edge page, and boards to touch."""
from __future__ import annotations

import json
import os
import tomllib
import urllib.request
from collections.abc import Iterator
from pathlib import Path
from urllib.parse import quote

import pytest
from playwright.sync_api import Browser, Page, sync_playwright

BOARD_FILE = "board.md"


@pytest.fixture(scope="session")
def base_url() -> Iterator[str]:
    url = os.environ.get("WB_URL", "http://127.0.0.1:8760")
    if not _answers(f"{url}/api/mods"):
        pytest.skip(f"no workbench server at {url}")
    yield url


@pytest.fixture(scope="session")
def browser() -> Iterator[Browser]:
    with sync_playwright() as driver:
        yield driver.chromium.launch(channel="msedge", headless=True)


@pytest.fixture()
def page(browser: Browser) -> Iterator[Page]:
    context = browser.new_context()
    yield context.new_page()
    context.close()


@pytest.fixture(scope="session")
def open_board(base_url: str) -> Iterator[dict[str, str]]:
    board = _first_board(base_url, want_text_question=False)
    if board is None:
        pytest.skip("no open board file to touch")
    yield board


@pytest.fixture(scope="session")
def text_board(base_url: str) -> Iterator[dict[str, str]]:
    board = _first_board(base_url, want_text_question=True)
    if board is None:
        pytest.skip("no open board with a text question")
    yield board


def _answers(url: str) -> bool:
    try:
        with urllib.request.urlopen(url, timeout=3):
            return True
    except OSError:
        return False


def _get_json(base_url: str, path: str) -> dict[str, object]:
    with urllib.request.urlopen(f"{base_url}{path}", timeout=10) as response:
        return json.loads(response.read().decode("utf-8"))


def _rows(base_url: str, path: str) -> list[dict[str, object]]:
    body = _get_json(base_url, path)
    table = body.get("table")
    rows: object = body.get("rows", []) if not isinstance(table, dict) else table.get("rows", [])
    if not isinstance(rows, list):
        return []
    return [row for row in rows if isinstance(row, dict)]


def _first_board(base_url: str, want_text_question: bool) -> dict[str, str] | None:
    for row in _rows(base_url, "/api/mods"):
        if row.get("error") or not row.get("open_boards"):
            continue
        mod, repo = str(row["name"]), str(row["repo"])
        path = f"/api/mods/{quote(mod, safe='')}/boards?state=open"
        for entry in _rows(base_url, path):
            if entry.get("error"):
                continue
            board = _board(base_url, mod, repo, str(entry["id"]),
                           str(entry.get("title", "")), want_text_question)
            if board is not None:
                return board
    return None


def _board(base_url: str, mod: str, repo: str, board_id: str, title: str,
           want_text_question: bool) -> dict[str, str] | None:
    path = _board_file(repo, board_id)
    if path is None or not path.is_file():
        return None
    if want_text_question and not _has_text_question(base_url, mod, board_id):
        return None
    return {"mod": mod, "id": board_id, "title": title, "path": str(path)}


def _has_text_question(base_url: str, mod: str, board_id: str) -> bool:
    detail = _get_json(base_url, f"/api/mods/{quote(mod, safe='')}/boards/{quote(board_id, safe='')}")
    questions = detail.get("questions", [])
    return any(isinstance(question, dict) and question.get("type") == "text"
               for question in questions)


def _board_file(repo: str, board_id: str) -> Path | None:
    config = Path(repo) / "workbench.toml"
    if not config.is_file():
        return None
    try:
        raw = tomllib.loads(config.read_text(encoding="utf-8"))
    except (OSError, UnicodeDecodeError, tomllib.TOMLDecodeError):
        return None
    boards = raw.get("boards")
    if not isinstance(boards, str):
        return None
    return Path(repo) / boards / "open" / board_id / BOARD_FILE
