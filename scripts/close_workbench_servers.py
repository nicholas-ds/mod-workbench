"""Close every running workbench server process, on every OS."""

from __future__ import annotations

import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

from workbench.core.process_probe import ProcessProbe


class WorkbenchServerCloser:
    """Stop every python process whose command line runs `workbench serve`."""

    def close(self, probe: ProcessProbe) -> tuple[int, ...]:
        """Stop every matched pid and return the pids that were found."""
        pids = probe.find_by_command("workbench serve")
        for pid in pids:
            probe.stop_tree(pid)
        return pids


def main() -> None:
    probe = ProcessProbe()
    for pid in WorkbenchServerCloser().close(probe):
        print(f"closing pid {pid}")


if __name__ == "__main__":
    main()
