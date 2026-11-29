# Add a mod to the workbench

Do this for CityBuilder or any new mod repo.

1. Run from the mod-workbench folder (`python` below means the venv Python: `.venv/Scripts/python` on Windows, `.venv/bin/python` on Linux/macOS):
   `python -m workbench init <path to the mod repo> --name <Mod name>`
2. The command writes `workbench.toml` and creates `boards/open`, `boards/done`, `status` and `notes`. It never overwrites an existing file.
3. Add three lines to the repo's `CLAUDE.md` or `AGENTS.md`:
   ```
   ## Workbench
   Ask the author questions and show drafts on a workbench board. Use the `workbench-board` skill.
   Config: `workbench.toml`. Guide: `docs/orchestrator-guide.md` in the mod-workbench repo.
   ```
4. Optional: if another repo answers this repo's `docs/research-handoff/requests.md`, name it in `workbench.toml` with `research = "<repo name>"`. Without this key, the home page shows no open requests for this repo.
5. Start the workbench with `python -m workbench serve`. The new mod appears in the rail. By default the server scans the folder that holds the mod-workbench repo. Set `WORKBENCH_ROOTS` to change it.

A mod that lives inside another repo (CityBuilder is inside StarfieldModResearch) needs its own folder with its own `workbench.toml`, or it shares the parent repo's boards. Ask the author which.
