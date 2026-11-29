from pathlib import Path

import pytest

from workbench.core.config import (
    ConfigError,
    ModConfig,
    ModError,
    discover_mods,
    load_config,
)

CONFIG_TOML = "\n".join(
    [
        'name = "Test Mod"',
        'platform = ".."',
        'screens = ["ui/**/*.swf"]',
        'boards = "boards"',
        'status = "STATUS.md"',
        'tracking = "tracking.md"',
        'log = "LOG.md"',
        'briefs = "briefs"',
        'exports = "exports"',
    ]
)


def make_repo(parent: Path, name: str, content: str = CONFIG_TOML) -> Path:
    repo = parent / name
    repo.mkdir()
    (repo / "workbench.toml").write_text(content + "\n", encoding="utf-8")
    return repo


def test_load_valid_config(tmp_path: Path) -> None:
    repo = make_repo(tmp_path, "mod-a")
    cfg = load_config(repo)
    assert isinstance(cfg, ModConfig)
    assert cfg.name == "Test Mod"
    assert cfg.repo == repo
    assert cfg.boards == repo / "boards"
    assert cfg.platform == tmp_path
    assert cfg.screens == ("ui/**/*.swf",)
    for path in (cfg.repo, cfg.platform, cfg.boards, cfg.status, cfg.tracking,
                 cfg.log, cfg.briefs, cfg.exports):
        assert path.is_absolute()


def test_research_is_none_when_absent(tmp_path: Path) -> None:
    assert load_config(make_repo(tmp_path, "mod-r")).research is None


def test_research_reads_the_named_repo(tmp_path: Path) -> None:
    repo = make_repo(tmp_path, "mod-r", CONFIG_TOML + '\nresearch = "ResearchRepo"')
    assert load_config(repo).research == "ResearchRepo"


def test_research_that_is_not_a_string_raises(tmp_path: Path) -> None:
    repo = make_repo(tmp_path, "mod-r", CONFIG_TOML + "\nresearch = 3")
    with pytest.raises(ConfigError):
        load_config(repo)


def test_missing_name_raises(tmp_path: Path) -> None:
    repo = make_repo(tmp_path, "mod-b", 'platform = ".."\n')
    with pytest.raises(ConfigError):
        load_config(repo)


def test_discover_returns_error_for_bad_repo(tmp_path: Path) -> None:
    make_repo(tmp_path, "good")
    make_repo(tmp_path, "bad", 'boards = "boards"\n')
    results = discover_mods([tmp_path])
    mods = [r for r in results if isinstance(r, ModConfig)]
    errors = [r for r in results if isinstance(r, ModError)]
    assert len(mods) == 1
    assert mods[0].name == "Test Mod"
    assert len(errors) == 1
    assert errors[0].repo == tmp_path / "bad"
