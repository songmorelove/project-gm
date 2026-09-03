"""Bounded Render Cron entry point for the disposable ENG-005 proof."""

from __future__ import annotations

import argparse
import uuid

from worker_core import execute_from_environment


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument("--run-key", default=f"eng005-cron-{uuid.uuid4()}")
    parser.add_argument("--fail-until-attempt", type=int, default=0)
    arguments = parser.parse_args()
    execute_from_environment(arguments.run_key, arguments.fail_until_attempt)


if __name__ == "__main__":
    main()
