"""ChatJobLedger: the only owner of the job rows of a chat (Task P5).

Pure row logic lives in ChatJobBook. Disk lives in ChatJobStore. The ledger joins them.
"""

from __future__ import annotations

from collections.abc import Callable

from workbench.chat.chat_job import ChatJob
from workbench.chat.chat_job_book import ChatJobBook
from workbench.chat.chat_job_store import ChatJobStore


class ChatJobLedger:
    """Record, list and stop the job rows of each chat."""

    def __init__(self, book: ChatJobBook, store: ChatJobStore, clock_ms: Callable[[], int]) -> None:
        self._book = book
        self._store = store
        self._clock_ms = clock_ms

    def record(self, job: ChatJob) -> None:
        """Add the row, or replace the row with the same job id, in the chat of the job."""
        jobs = self._store.load(job.chat)
        self._store.save(job.chat, self._book.add(jobs, job))

    def start(self, job: ChatJob) -> None:
        """Add the row only when the chat has no row with that job id."""
        jobs = self._store.load(job.chat)
        if all(row.job_id != job.job_id for row in jobs):
            self._store.save(job.chat, self._book.add(jobs, job))

    def settle(self, chat: str, job_id: str, state: str, result: str) -> None:
        """Give the row a final state. An unknown job id changes nothing."""
        jobs = self._store.load(chat)
        settled = self._book.settle(jobs, job_id, state, result, self._clock_ms())
        if settled != jobs:
            self._store.save(chat, settled)

    def list_all(self, chat: str) -> tuple[ChatJob, ...]:
        return self._store.load(chat)

    def list_running(self, chat: str) -> tuple[ChatJob, ...]:
        return self._book.running(self._store.load(chat))

    def stop_running(self, chat: str) -> int:
        """Mark every running row stopped. Return how many rows changed."""
        jobs = self._store.load(chat)
        running_count = len(self._book.running(jobs))
        if running_count:
            self._store.save(chat, self._book.stop_running(jobs, self._clock_ms()))
        return running_count

    def stop_leftover_on_connect(self, chat: str) -> int:
        """A new connection owns no live job, so any row still running is a leftover."""
        return self.stop_running(chat)
