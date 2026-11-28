"""Command-line entry point for the in-cluster telemetry agent image."""

from __future__ import annotations

import argparse
import logging

import uvicorn

from .agent.app import create_app
from .settings import AgentSettings


def _log_level(name: str) -> str:
    value = name.lower()
    return value if value in {"critical", "error", "warning", "info", "debug"} else "info"


def main() -> None:
    parser = argparse.ArgumentParser(prog="tangerine-telemetry")
    parser.add_argument(
        "command",
        choices=["agent"],
        help="agent: in-cluster heartbeat service",
    )
    parser.parse_args()

    settings = AgentSettings.load()
    logging.basicConfig(level=_log_level(settings.log_level).upper())
    app = create_app(settings)
    uvicorn.run(
        app,
        host=settings.host,
        port=settings.port,
        log_level=_log_level(settings.log_level),
    )


if __name__ == "__main__":
    main()
