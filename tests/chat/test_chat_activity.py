"""Tests for ChatActivity and ChatActivityReader."""

from workbench.chat.chat_activity import ChatActivity, ChatActivityReader


def test_reader_builds_activity_from_sources() -> None:
    reader = ChatActivityReader(lambda c: True, lambda c: 2, lambda c: 3, lambda c: 4)
    assert reader.read("a") == ChatActivity(True, 2, 3, 4)


def test_idle_only_when_all_sources_empty() -> None:
    assert ChatActivity(False, 0, 0, 0).is_idle
    assert not ChatActivity(True, 0, 0, 0).is_idle
    assert not ChatActivity(False, 1, 0, 0).is_idle
    assert not ChatActivity(False, 0, 1, 0).is_idle
    assert not ChatActivity(False, 0, 0, 1).is_idle
