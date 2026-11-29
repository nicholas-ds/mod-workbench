"""Command that zips old done boards and reports the result.

Spec: board archive, revision 1. Pure pipeline: no argparse
and no printing here; the caller wires, prints and maps the report to an
exit code.
"""

from __future__ import annotations

from datetime import datetime, timezone
from pathlib import Path

from workbench.archive.archive_policy import ArchivePolicy
from workbench.archive.archive_report_writer import ArchiveReportWriter
from workbench.archive.archive_types import BoardArchiveJob, BoardArchiveResult
from workbench.archive.board_zipper import BoardZipper
from workbench.core.config import ModConfig, discover_mods
from workbench.archive.done_board_scanner import DoneBoardScanner


def run_archive(roots: list[Path], days: int, apply: bool) -> str:
    """Zip every old done board across the roots and return the report text."""
    policy = ArchivePolicy(min_age_days=days)
    jobs = _jobs(_boards_dirs(roots), policy)
    results = _archive_all(jobs, apply)
    return ArchiveReportWriter().write(results, apply)


def _boards_dirs(roots: list[Path]) -> list[Path]:
    discovered = discover_mods(roots)
    return [
        config.boards for config in discovered if isinstance(config, ModConfig)
    ]


def _jobs(
    boards_dirs: list[Path], policy: ArchivePolicy
) -> list[BoardArchiveJob]:
    now = datetime.now(timezone.utc).astimezone()
    jobs: list[BoardArchiveJob] = []
    for boards_dir in boards_dirs:
        for candidate in DoneBoardScanner().scan(boards_dir, policy, now):
            jobs.append(
                BoardArchiveJob(boards_dir=boards_dir, candidate=candidate)
            )
    return jobs


def _archive_all(
    jobs: list[BoardArchiveJob], apply: bool
) -> tuple[BoardArchiveResult, ...]:
    zipper = BoardZipper()
    return tuple(
        zipper.archive(job.candidate, job.boards_dir, apply)
        for job in jobs
    )
