"""Render Workflow registration for the disposable ENG-005 proof."""

from render import Retry, TaskContext, Workflows

from worker_core import execute_from_environment


app = Workflows(default_plan="flex")


@app.task(
    name="validate_infrastructure",
    plan="flex",
    timeout_seconds=300,
    retry=Retry(max_retries=2, wait_duration_ms=1000, backoff_scaling=2),
)
def validate_infrastructure(
    _context: TaskContext,
    run_key: str,
    fail_until_attempt: int = 0,
) -> dict[str, object]:
    result = execute_from_environment(run_key, fail_until_attempt)
    return {
        "run_key": result.run_key,
        "attempt_count": result.attempt_count,
        "state": result.state,
        "terminal_failure": result.terminal_failure,
    }


app.start()
