"""Build version reports for the tools the workbench depends on."""

from __future__ import annotations

from workbench.versions.installed_version_reader import InstalledVersionReader
from workbench.versions.latest_version_fetcher import LatestVersionFetcher
from workbench.versions.version_comparer import VersionComparer
from workbench.versions.version_report import VersionReport

_NOT_INSTALLED = "not installed"
_NO_LATEST = "could not read the latest version"


def check_versions(
    reader: InstalledVersionReader,
    fetcher: LatestVersionFetcher,
    comparer: VersionComparer,
) -> tuple[VersionReport, ...]:
    """Compare installed tool versions with their latest known versions."""
    return (
        _report(comparer, "claude-agent-sdk",
                reader.package("claude-agent-sdk"), fetcher.pypi("claude-agent-sdk")),
        _report(comparer, "claude-code",
                reader.command(("claude", "--version")), fetcher.npm("@anthropic-ai/claude-code")),
        _report(comparer, "opencode",
                reader.command(("opencode", "--version")), fetcher.npm("@opencode/cli")),
    )


def _report(comparer: VersionComparer, name: str, installed: str, latest: str) -> VersionReport:
    return VersionReport(
        name=name,
        installed=installed,
        latest=latest,
        update_available=comparer.is_newer(latest, installed),
        note=_note(installed, latest),
    )


def _note(installed: str, latest: str) -> str:
    if installed == "":
        return _NOT_INSTALLED
    if latest == "":
        return _NO_LATEST
    return ""
