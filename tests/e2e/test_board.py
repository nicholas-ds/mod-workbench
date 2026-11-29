"""Board page regression: clicks and typed drafts survive server board events."""
from __future__ import annotations

import os
import re
from urllib.parse import quote

import pytest
from playwright.sync_api import Page, expect

pytestmark = pytest.mark.e2e


def test_board_click_survives_file_change(page: Page, base_url: str,
                                          open_board: dict[str, str]) -> None:
    mod, board_id, title = open_board["mod"], open_board["id"], open_board["title"]
    target = re.compile(rf"#/board/{quote(mod, safe='')}/{quote(board_id, safe='')}$")
    row = page.locator(".boards tbody tr").filter(has_text=mod).filter(has_text=title).first
    for run in range(5):
        # a unique query forces a full load; hash-only goto is same-document and no router sees it
        page.goto(f"{base_url}/?run={run}#/section/mods")
        expect(row).to_be_visible()
        os.utime(open_board["path"], None)
        row.click()
        expect(page).to_have_url(target, timeout=3000)
        expect(page.locator(".board-title")).to_have_text(title, timeout=3000)


def test_typed_text_survives_refresh(page: Page, base_url: str, text_board: dict[str, str]) -> None:
    mod, board_id = text_board["mod"], text_board["id"]
    page.goto(f"{base_url}/#/board/{quote(mod, safe='')}/{quote(board_id, safe='')}")
    field = page.locator(".question input.clay-field[placeholder='Write your answer']").first
    expect(field).to_be_visible()
    typed = "e2e draft that must survive a refresh"
    # fill fires input events but never blur, so no answer POST touches the author's data
    field.fill(typed)
    os.utime(text_board["path"], None)
    page.wait_for_timeout(1500)
    assert field.input_value() == typed
