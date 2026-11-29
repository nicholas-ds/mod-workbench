"""Board routes of one mod: list, detail, answers, lifecycle and notes."""

from __future__ import annotations

import time
from collections.abc import Callable
from datetime import UTC, datetime
from pathlib import Path

from fastapi import APIRouter, HTTPException
from pydantic import BaseModel, ConfigDict

from workbench.boards.answer_store import AnswerStore
from workbench.boards.board_lifecycle import BoardLifecycle
from workbench.boards.board_repository import BOARD_FILE, DONE_STATE, OPEN_STATE
from workbench.boards.board_types import (Answer, Board, BoardEntry, BoardError,
                                          BoardItem, Question)
from workbench.boards.item_files import ItemKindDetector
from workbench.boards.note_writer import NoteWriter
from workbench.boards.permanent_board import PermanentBoardRule
from workbench.boards.queue import BlockingRule, QueueSorter
from workbench.boards.rework import ReworkBriefWriter
from workbench.core.config import ModConfig
from workbench.core.tables import Table, build_table
from workbench.mods.mod_registry import ModRegistry
from workbench.notices.board_notice_sender import BoardNoticeSender
from workbench.notices.notice_events import (ANSWERS_EVENT, CLOSED_EVENT,
                                             NoteNotice, REOPENED_EVENT)


class AnswerPost(BaseModel):
    """Body of one answers post."""

    model_config = ConfigDict(frozen=True)

    question_id: str
    picked: str | None = None
    text: str | None = None
    comment: str | None = None


class NotePost(BaseModel):
    """Body of one notes post."""

    model_config = ConfigDict(frozen=True)

    item: str
    x: float
    y: float
    text: str


class BoardsRoutes:
    """Board routes of one mod: list, detail, answers, lifecycle and notes."""

    def __init__(self, registry: ModRegistry, sorter: QueueSorter,
                 answers: AnswerStore,
                 lifecycle: BoardLifecycle, rework_writer: ReworkBriefWriter,
                 note_writer: NoteWriter, kinds: ItemKindDetector,
                 blocking: BlockingRule | None = None,
                 notifier: BoardNoticeSender | None = None) -> None:
        self._registry, self._answers, self._lifecycle = registry, answers, lifecycle
        self._rework_writer, self._note_writer = rework_writer, note_writer
        self._notifier = notifier
        self._sorter, self._kinds = sorter, kinds
        self._blocking = blocking if blocking is not None else BlockingRule()
        self._permanent = PermanentBoardRule()
        self.routes = APIRouter()
        self.routes.add_api_route("/api/mods/{name}/boards", self.boards, methods=["GET"])
        self.routes.add_api_route("/api/mods/{name}/boards/{board_id}", self.board,
                                  methods=["GET"])
        self.routes.add_api_route("/api/mods/{name}/boards/{board_id}/answers", self.answer,
                                  methods=["POST"])
        self.routes.add_api_route("/api/mods/{name}/boards/{board_id}/send", self.send,
                                  methods=["POST"])
        self.routes.add_api_route("/api/mods/{name}/boards/{board_id}/close", self.close,
                                  methods=["POST"])
        self.routes.add_api_route("/api/mods/{name}/boards/{board_id}/reopen", self.reopen,
                                  methods=["POST"])
        self.routes.add_api_route("/api/mods/{name}/boards/{board_id}/notes", self.note,
                                  methods=["POST"])

    def boards(self, name: str, state: str = OPEN_STATE) -> dict[str, object]:
        return self._listed(self._registry.require(name), state)

    def board(self, name: str, board_id: str) -> dict[str, object]:
        cfg = self._registry.require(name)
        entry = self._registry.require_entry(cfg, board_id)
        return self._board_record(name, entry, self._state(entry))

    def answer(self, name: str, board_id: str, body: AnswerPost) -> dict[str, object]:
        cfg = self._registry.require(name)
        entry = self._in_state(cfg, board_id, OPEN_STATE, "answer a done board")
        self._reject_unknown(entry.board, body)
        return self._answer_record(self._save(entry.board.folder, body))

    def send(self, name: str, board_id: str) -> dict[str, object]:
        cfg = self._registry.require(name)
        entry = self._in_state(cfg, board_id, OPEN_STATE, "send a done board")
        return {"id": entry.board.id, "notified": self._notified(cfg, entry, ANSWERS_EVENT)}

    def close(self, name: str, board_id: str) -> dict[str, object]:
        cfg = self._registry.require(name)
        entry = self._in_state(cfg, board_id, OPEN_STATE, "close a done board")
        closed = self._moved(self._lifecycle.close, entry.board)
        notified = self._notified(cfg, entry, CLOSED_EVENT)
        return {"id": closed.id, "state": DONE_STATE, "notified": notified}

    def reopen(self, name: str, board_id: str) -> dict[str, object]:
        cfg = self._registry.require(name)
        entry = self._in_state(cfg, board_id, DONE_STATE, "reopen an open board")
        reopened = self._moved(self._lifecycle.reopen, entry.board)
        self._rework_writer.write(cfg, entry)
        notified = self._notified(cfg, entry, REOPENED_EVENT)
        return {"id": reopened.id, "state": OPEN_STATE, "notified": notified}

    def note(self, name: str, board_id: str, body: NotePost) -> dict[str, object]:
        cfg = self._registry.require(name)
        entry = self._registry.require_entry(cfg, board_id)
        now = datetime.now(UTC).isoformat(timespec="seconds")
        path = self._note_writer.write(cfg, entry.board, body.item, body.x, body.y,
                                       body.text, now)
        notice = NoteNotice(item=body.item, x=body.x, y=body.y, text=body.text, path=path)
        return {"file": path.name, "notified": self._note_notified(cfg, entry, notice)}

    def _note_notified(self, cfg: ModConfig, entry: BoardEntry, notice: NoteNotice) -> bool:
        if self._notifier is None:
            return False
        return self._notifier.notify_note(cfg, entry, notice)

    def _in_state(self, cfg: ModConfig, board_id: str, wanted: str,
                  conflict: str) -> BoardEntry:
        entry = self._registry.require_entry(cfg, board_id)
        state = self._state(entry)
        if state != wanted:
            raise HTTPException(status_code=409, detail=f"board is {state}: {conflict}")
        return entry

    def _notified(self, cfg: ModConfig, entry: BoardEntry, event: str) -> bool:
        if self._notifier is None:
            return False
        return self._notifier.notify(cfg, entry, event)

    @staticmethod
    def _state(entry: BoardEntry) -> str:
        return entry.board.folder.parent.name

    def _reject_unknown(self, board: Board, body: AnswerPost) -> None:
        question = next((q for q in board.questions if q.id == body.question_id), None)
        if question is None:
            raise HTTPException(status_code=400, detail=f"unknown question: {body.question_id}")
        known = {option.id for option in question.options}
        if question.type == "choice" and body.picked is not None and body.picked not in known:
            raise HTTPException(status_code=400, detail=f"unknown option: {body.picked}")

    def _save(self, folder: Path, body: AnswerPost) -> Answer:
        answer = Answer(question_id=body.question_id, picked=body.picked, text=body.text,
                        comment=body.comment,
                        answered_at=datetime.now(UTC).isoformat(timespec="seconds"))
        try:
            self._answers.write(folder, answer)
        except BoardError as exc:
            raise HTTPException(status_code=409, detail=exc.reason) from exc
        return answer

    def _moved(self, move: Callable[[Board], Board], board: Board) -> Board:
        try:
            return move(board)
        except BoardError as exc:
            raise HTTPException(status_code=409, detail=exc.reason) from exc

    def _listed(self, cfg: ModConfig, state: str) -> dict[str, object]:
        return {"table": self._table(self._entries(cfg, state))}

    def _board_record(self, name: str, entry: BoardEntry,
                      state: str) -> dict[str, object]:
        board = entry.board
        return {"id": board.id, "title": board.title, "raised_by": board.raised_by,
                "created": board.created, "tags": list(board.tags), "state": state,
                "permanent": self._permanent.is_permanent(board),
                "stale": self._permanent.stale_note(board, time.time()),
                "body": board.body,
                "items": [self._item(name, board, item) for item in board.items],
                "questions": [self._question(q) for q in board.questions],
                "resolved": [vars(item) for item in board.resolved],
                "answers": [self._answer_record(answer) for answer in entry.answers]}

    def _answer_record(self, answer: Answer) -> dict[str, object]:
        return {"question_id": answer.question_id, "picked": answer.picked,
                "text": answer.text, "comment": answer.comment,
                "answered_at": answer.answered_at}

    def _entries(self, cfg: ModConfig, state: str) -> list[BoardEntry | BoardError]:
        try:
            return self._registry.entries(cfg, state)
        except ValueError as exc:
            raise HTTPException(status_code=400, detail=str(exc)) from exc

    def _table(self, listed: list[BoardEntry | BoardError]) -> Table:
        entries = [item for item in listed if isinstance(item, BoardEntry)]
        failures = [item for item in listed if isinstance(item, BoardError)]
        rows = [self._row(entry) for entry in self._sorter.sort(entries)]
        rows.extend(self._error_row(failure) for failure in failures)
        return build_table(rows)

    def _row(self, entry: BoardEntry) -> dict[str, object]:
        board = entry.board
        return {"id": board.id, "title": board.title, "raised_by": board.raised_by,
                "created": board.created, "tags": self._row_tags(board),
                "blocking": self._blocking.is_blocking(entry)}

    def _row_tags(self, board: Board) -> list[str]:
        stale = self._permanent.stale_note(board, time.time())
        return [*board.tags, "stale"] if stale else list(board.tags)

    def _version(self, path: Path) -> int:
        try:
            return path.stat().st_mtime_ns
        except OSError:
            return 0

    def _error_row(self, failure: BoardError) -> dict[str, object]:
        return {"id": failure.folder.name, "error": failure.reason,
                "path": str(failure.folder / BOARD_FILE)}

    def _item(self, name: str, board: Board, item: BoardItem) -> dict[str, object]:
        version = self._version(board.folder / item.file)
        return {"file": item.file, "caption": item.caption, "group": item.group,
                "url": f"/api/mods/{name}/boards/{board.id}/items/{item.file}?v={version}",
                "kind": self._kinds.detect(Path(item.file))}

    def _question(self, question: Question) -> dict[str, object]:
        return {"id": question.id, "type": question.type, "prompt": question.prompt,
                "options": [{"id": option.id, "label": option.label, "item": option.item}
                            for option in question.options],
                "default": question.default, "suggestion": question.suggestion,
                "blocking": question.blocking, "affects": list(question.affects)}
