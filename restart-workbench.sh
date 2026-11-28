#!/usr/bin/env bash
# One click: close every old workbench server, then restart the detached one.
# When the status says running, refresh the browser at http://127.0.0.1:8760
set -e
cd "$(dirname "$0")"
echo "Closing old workbench servers..."
.venv/bin/python scripts/close_workbench_servers.py
echo "Restarting the workbench server..."
.venv/bin/python -m workbench server restart
.venv/bin/python -m workbench server status
