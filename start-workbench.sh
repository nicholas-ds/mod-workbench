#!/usr/bin/env bash
# Start the detached workbench server. Open http://127.0.0.1:8760 in a browser.
set -e
cd "$(dirname "$0")"
if [ -z "${WORKBENCH_ROOTS:-}" ]; then
  WORKBENCH_ROOTS="$(cd .. && pwd)"
fi
export WORKBENCH_ROOTS
# Run "python -m workbench serve" by hand for a foreground server.
.venv/bin/python -m workbench server start
