"""Disposable ENG-005 worker core with no football or production data."""

from __future__ import annotations

import json
import os
import urllib.error
import urllib.parse
import urllib.request
from dataclasses import dataclass
from typing import Any


MAX_ATTEMPTS = 3


def _required_environment(name: str) -> str:
    value = os.environ.get(name)
    if not value:
        raise RuntimeError(f"{name} is required")
    return value


@dataclass(frozen=True)
class RunRecord:
    run_key: str
    attempt_count: int
    state: str
    terminal_failure: bool


class SupabaseRunStore:
    """Server-only adapter for the disposable validation table."""

    def __init__(self, base_url: str, secret_key: str) -> None:
        self._base_url = base_url.rstrip("/")
        self._secret_key = secret_key

    @classmethod
    def from_environment(cls) -> "SupabaseRunStore":
        return cls(
            _required_environment("SUPABASE_URL"),
            _required_environment("SUPABASE_SECRET_KEY"),
        )

    def _request(
        self,
        method: str,
        path: str,
        payload: dict[str, Any] | None = None,
        prefer: str | None = None,
    ) -> list[dict[str, Any]]:
        headers = {
            "apikey": self._secret_key,
            "Content-Type": "application/json",
        }
        if not self._secret_key.startswith("sb_secret_"):
            headers["Authorization"] = f"Bearer {self._secret_key}"
        if prefer:
            headers["Prefer"] = prefer
        request = urllib.request.Request(
            f"{self._base_url}{path}",
            data=None if payload is None else json.dumps(payload).encode("utf-8"),
            headers=headers,
            method=method,
        )
        try:
            with urllib.request.urlopen(request, timeout=15) as response:
                body = response.read()
        except urllib.error.HTTPError as error:
            raise RuntimeError(
                f"Supabase request failed with HTTP {error.code}"
            ) from error
        return json.loads(body) if body else []

    def get(self, run_key: str) -> RunRecord | None:
        encoded = urllib.parse.quote(run_key, safe="")
        rows = self._request(
            "GET",
            "/rest/v1/eng005_validation_runs"
            f"?select=run_key,attempt_count,state,terminal_failure"
            f"&run_key=eq.{encoded}&limit=1",
        )
        if not rows:
            return None
        return RunRecord(**rows[0])

    def write(
        self,
        *,
        owner_user_id: str,
        run_key: str,
        attempt_count: int,
        state: str,
        terminal_failure: bool,
        detail: str,
    ) -> RunRecord:
        rows = self._request(
            "POST",
            "/rest/v1/eng005_validation_runs?on_conflict=run_key",
            {
                "owner_user_id": owner_user_id,
                "run_key": run_key,
                "attempt_count": attempt_count,
                "state": state,
                "terminal_failure": terminal_failure,
                "detail": detail,
            },
            "resolution=merge-duplicates,return=representation",
        )
        row = rows[0]
        return RunRecord(
            run_key=row["run_key"],
            attempt_count=row["attempt_count"],
            state=row["state"],
            terminal_failure=row["terminal_failure"],
        )


def execute_validation(
    store: SupabaseRunStore,
    *,
    owner_user_id: str,
    run_key: str,
    fail_until_attempt: int = 0,
) -> RunRecord:
    previous = store.get(run_key)
    attempt = 1 if previous is None else previous.attempt_count + 1
    should_fail = attempt <= fail_until_attempt
    terminal = should_fail and attempt >= MAX_ATTEMPTS
    state = "failed_terminal" if terminal else "retrying" if should_fail else "succeeded"

    record = store.write(
        owner_user_id=owner_user_id,
        run_key=run_key,
        attempt_count=attempt,
        state=state,
        terminal_failure=terminal,
        detail="intentional ENG-005 failure" if should_fail else "ENG-005 validation succeeded",
    )
    print(
        json.dumps(
            {
                "event": "eng005_validation_attempt",
                "run_key": run_key,
                "attempt": attempt,
                "state": state,
            }
        ),
        flush=True,
    )
    if should_fail:
        raise RuntimeError(f"intentional ENG-005 failure on attempt {attempt}")
    return record


def execute_from_environment(run_key: str, fail_until_attempt: int = 0) -> RunRecord:
    return execute_validation(
        SupabaseRunStore.from_environment(),
        owner_user_id=_required_environment("ENG005_OWNER_USER_ID"),
        run_key=run_key,
        fail_until_attempt=fail_until_attempt,
    )
