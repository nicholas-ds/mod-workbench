"""Tracks the loop of delivered notices by joining reader, detector and deriver."""

from __future__ import annotations

from collections.abc import Callable
from datetime import datetime, timezone
from pathlib import Path

from workbench.notices.loop_stage_deriver import LoopStageDeriver
from workbench.notices.loop_types import (
    LoopInputs, LoopSnapshot, LoopStage, OwnerSignal,
)
from workbench.notices.new_board_detector import NewBoardDetector
from workbench.notices.notice_types import DeliveryRecord, Notice
from workbench.notices.owner_id import OwnerId, OwnerKind
from workbench.notices.owner_inbox import OwnerInbox


class LoopTracker:
    """Tracks one loop per board and owner; a newer notice ends the old loop."""

    def __init__(self, inbox: OwnerInbox,
                 read_signal: Callable[[OwnerId], OwnerSignal | None],
                 detector: NewBoardDetector, deriver: LoopStageDeriver,
                 boards_open_dir: Path, clock: Callable[[], datetime]) -> None:
        self._inbox = inbox
        self._read_signal = read_signal
        self._detector = detector
        self._deriver = deriver
        self._boards_open_dir = boards_open_dir
        self._clock = clock

    def track(self, record: DeliveryRecord) -> LoopSnapshot | None:
        """Follow one board loop through its newest notice, None when untracked."""
        snapshots = self.track_all([record])
        return snapshots[0] if snapshots else None

    def track_all(self, records: list[DeliveryRecord]) -> list[LoopSnapshot]:
        """Track every record with one shared read of the inbox files."""
        notices, loops = self._inbox.stored()
        return [s for r in records if (s := self._track(r, notices, loops)) is not None]

    def _track(self, record: DeliveryRecord,
               notices: dict[tuple[OwnerId, str], Notice | None],
               loops: dict[tuple[OwnerId, str], LoopSnapshot | None]) -> LoopSnapshot | None:
        notice = notices.get((record.owner, record.notice_id))
        if notice is None or record.owner.kind is not OwnerKind.PANE:
            return None
        newer = self._newer_notice(record, notice, notices)
        snapshot = (self._superseded(record, notice, newer) if newer is not None
                    else self._live_snapshot(record, notice))
        if loops.get((record.owner, record.notice_id)) != snapshot:
            self._inbox.update_loop(record, snapshot)
        return snapshot

    def _live_snapshot(self, record: DeliveryRecord, notice: Notice) -> LoopSnapshot:
        """Derive the loop state while this notice is the newest of the board."""
        return self._deriver.derive(LoopInputs(
            record=record, notice=notice,
            signal=self._read_signal(record.owner),
            new_board_since=self._new_board_since(record, notice), now=self._clock()))

    def _newer_notice(self, record: DeliveryRecord, notice: Notice,
                      notices: dict[tuple[OwnerId, str], Notice | None]) -> Notice | None:
        """The newest later notice of the same board and owner, None when none."""
        later = [n for (owner, notice_id), n in notices.items() if n is not None
                 and owner == record.owner and notice_id != record.notice_id
                 and n.board == notice.board and n.created > notice.created]
        return max(later, key=lambda n: n.created, default=None)

    def _superseded(self, record: DeliveryRecord, notice: Notice,
                    newer: Notice) -> LoopSnapshot:
        """The snapshot that ends this loop: a newer notice took over."""
        return LoopSnapshot(notice_id=record.notice_id, board=notice.board,
                            owner=record.owner.text(), stage=LoopStage.DONE,
                            reason="Moved on", since=newer.created,
                            last_action="", summary="", can_retry=False)

    def _new_board_since(self, record: DeliveryRecord, notice: Notice) -> bool:
        """Whether a new board of this owner appeared since the last try."""
        try:
            since = datetime.fromisoformat(record.last_try)
        except ValueError:
            return False
        if since.tzinfo is None:
            since = since.replace(tzinfo=timezone.utc)
        return self._detector.raised_since(self._boards_open_dir, record.owner,
                                           since.astimezone(timezone.utc), notice.board)
