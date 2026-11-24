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


def test_from_book_reads_queue_holds_and_ledger_jobs(tmp_path) -> None:
    from workbench.chat.chat_job import ChatJob
    from workbench.chat.chat_job_book import ChatJobBook
    from workbench.chat.chat_job_ledger import ChatJobLedger
    from workbench.chat.chat_job_store import ChatJobStore
    from workbench.chat.turn_book import TurnBook

    book = TurnBook()
    ledger = ChatJobLedger(ChatJobBook(), ChatJobStore(tmp_path), lambda: 1)
    ledger.record(ChatJob("j1", "claude_agent", "a", "x", "running", "", 1, 1))
    book.enqueue("a", "next")
    book.hold("a", "r1")
    reader = ChatActivityReader.from_book(book, ledger)
    assert reader.read("a") == ChatActivity(False, 1, 1, 1)
    assert reader.read("b").is_idle
