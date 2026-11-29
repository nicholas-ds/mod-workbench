# AGENTS.md: mod-workbench

Shared rules: `E:/repos/mods/AGENTS.md` and `E:/repos/mods/docs/agent-rules.md`. Coding and communication: user `CLAUDE.md`. This file adds only what is specific to this repo.

Local desktop platform on top of the Starfield mod repos. Read `docs/game-testing.md` before you change anything.

## Project rules

The user-level `CLAUDE.md` coding standards apply in full (classes, functional style, pipelines, types, constructor injection, 250-line files). Tests are test-driven: one test file per class, and tests name the behavior.

- R1. Plain files in mod repos are the source of truth. No private database.
- R2. Agents never wait for the author. They write a decision card and continue on the default (`E:/repos/mods/AGENTS.md`).
- R3. Agents never make a UI decision. They write a card and stop that work.
- R4. The workbench hardcodes no vocabulary. Tags, columns, labels and colors come from files.
- R5. Asset work sits behind a files-in, files-out interface so Rust can replace Python.
- R6. Game launch and tests: `E:/repos/mods/AGENTS.md`, "Game testing".
- R7. Each layer is useful alone.
- R8. Build so Rust can plug in later. Do not write Rust now. Keep any part that may become Rust behind a boundary of plain data:
  - The boundary is a command line program or a file. Input and output are files and JSON. No Python objects, pickle, or shared memory cross it.
  - Boundary data types are frozen dataclasses that map one to one to JSON. Use only str, int, float, bool, list, and dict with string keys. File formats (cards, status, config) stay language-neutral: TOML, YAML front matter, JSON, Markdown.
  - A class behind a boundary takes and returns boundary types only. It hides parsing, I/O and format details. Callers never see them.
  - A contract test suite checks each boundary with sample files. Any implementation (Python or Rust) must pass the same suite.
  - The boundary itself (CLI + JSON) is the interface. When a second implementation exists, add an abstract base class (user `CLAUDE.md`, "Base Classes", author, 2026-11-18).
- R9. Mod designs stay inside vanilla Starfield (`E:/repos/mods/AGENTS.md`, "Vanilla only").
- R10. Machine-agnostic (author, 2026-11-28). The workbench must run on Windows, Linux and macOS, on any machine. No hardcoded drive letters, user folders or repo roots: read them from config. No Windows-only APIs, shells or tools (`ctypes.windll`, `creationflags`, PowerShell, wmux) outside one edge class per concern that has a variant for each OS. Use `pathlib` and cross-platform libraries. Only the Starfield game launch and game test code may stay Windows-only, because the game is.

## Design standard

- The UI follows `docs/design-standard.md`. It comes from the StarExplorer project: its palette, spacing, type and clay shapes.
- All colors, spacing and type come from `web/src/styles/tokens.css`. Shapes come from `web/src/styles/clay.css`. No hex value outside `tokens.css`. Every new workbench element or feature is styled from these two files.
- Use only StarExplorer colors and their complements (hue rotated 180 degrees). A surface and its accent are complements. No other hue.
- Dark only. There is no light theme. Greyscale is an option for tired eyes. A change to the standard needs the author's approval.
- Board pages: `E:/repos/mods/AGENTS.md`, "Board pages are styled HTML".

## Design review gate

GLM workers are weaker at visual design. The orchestrator has the final say on every UI change. Design and CSS decisions stay with the orchestrator.
- After a worker changes anything under `web/`, take screenshots of the running page (Playwright with Edge: home, board view, at 1500 and 1920 px wide). Compare them with `docs/board-clay.html`.
- Grade each area from A to F: layout and proportions, color and accents, shapes and shadows, type and spacing, controls, contrast and legibility, fit to the design standard.
- Send the worker the grades and exact fixes for every area below B. Repeat until all areas are B or better.
- Only then report the UI as done.

## Workflow

- Python is `.venv/Scripts/python`. Run tests with `.venv/Scripts/python -m pytest`.
