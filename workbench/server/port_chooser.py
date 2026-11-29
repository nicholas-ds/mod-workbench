"""Pick the serve port from the flag, then the env var, then the default."""

from __future__ import annotations


class BadPortError(ValueError):
    """The requested port is not an integer from 1 to 65535."""


def choose_port(argv_port: str | None, env_port: str | None, default: int) -> int:
    """Return the flag port, else the env port, else the default."""
    requested = argv_port if argv_port is not None else env_port
    if requested is None:
        return default
    try:
        port = int(requested)
    except ValueError:
        raise BadPortError(f"port must be an integer, got {requested!r}") from None
    if not 1 <= port <= 65535:
        raise BadPortError(f"port must be between 1 and 65535, got {port}")
    return port
