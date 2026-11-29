"""Home page navigation: rail mod filter toggle and section buttons."""
from __future__ import annotations

import re
from urllib.parse import quote

import pytest
from playwright.sync_api import Locator, Page, expect

pytestmark = pytest.mark.e2e


def test_home_loads_with_rail_and_board_rows(page: Page, base_url: str) -> None:
    page.goto(f"{base_url}/#/section/mods")
    expect(page.locator(".rail span").first).to_be_visible()
    expect(page.locator(".boards tbody tr").first).to_be_visible()


def test_rail_item_toggles_mod_filter(page: Page, base_url: str, open_board: dict[str, str]) -> None:
    mod = open_board["mod"]
    page.goto(f"{base_url}/#/section/mods")
    item = _rail_item(page, mod)
    item.click()
    expect(page).to_have_url(re.compile(rf"#/section/mods\?mod={quote(mod, safe='')}$"))
    expect(page.locator(".rail span.is-selected")).to_have_count(1)
    rows = page.locator(".boards tbody tr")
    expect(rows.filter(has_text=mod)).not_to_have_count(0)
    expect(rows.filter(has_not_text=mod)).to_have_count(0)
    item.click()
    expect(page).to_have_url(re.compile(r"#/section/mods$"))
    expect(page.locator(".rail span.is-selected")).to_have_count(0)


def test_section_buttons_change_hash(page: Page, base_url: str) -> None:
    page.goto(f"{base_url}/#/section/mods")
    nav = page.locator(".top-nav button")
    nav.filter(has_text="chat").click()
    expect(page).to_have_url(re.compile(r"#/section/chat$"))
    nav.filter(has_text="mods and boards").click()
    expect(page).to_have_url(re.compile(r"#/section/mods$"))


def _rail_item(page: Page, mod: str) -> Locator:
    return page.locator(".rail span").filter(
        has=page.locator("i.rail-title", has_text=re.compile(rf"^{re.escape(mod)}$"))).first
