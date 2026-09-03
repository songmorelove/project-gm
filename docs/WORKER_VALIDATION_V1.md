# Project GM Worker Validation V1

Status: PASSED

Validation date: 4 September 2026

## Topology proved

```text
Render Dashboard or Cron schedule
  -> Python execution in Singapore
  -> server-only HTTPS call to Supabase
  -> disposable validation row
  -> Render logs/run history plus persisted success/failure state
```

## Workflow result

Workflow `project-gm-validation-worker` registered task `validate_infrastructure` from GitHub branch `eng-005-infrastructure-validation`, commit `a7e7a2d`.

| Case | Render run | Result | Evidence |
|---|---|---|---|
| Immediate success | `trn-0bd4gdacsrp8ae00c73ddlh10` | Succeeded | One attempt, 4.5 s, $0.0000299 |
| Retry then success | `trn-0bd4gdacss2m7bikc73916k80` | Succeeded | Attempts 1 and 2 failed intentionally; attempt 3 succeeded with persisted `attempt_count: 3`; 6.1 s, $0.0000862 |
| Terminal failure | `trn-0bd4gdacss6gae00c73ddmh30` | Failed | Three attempts visible; final message `intentional ENG-005 failure on attempt 3`; 5.9 s, $0.0000831 |

The task uses Render's Flex plan, two configured retries, a one-second initial wait, exponential backoff, and a 300-second timeout. Input/output and per-attempt history were visible in the Render dashboard.

## Cron result

Cron `project-gm-validation-cron` used the 0.5 CPU / 512 MB plan and a five-minute schedule. The scheduler produced timestamped Scheduled run entries. After an encrypted environment value was corrected and the Cron resource was manually rebuilt, the 03:00 Bangkok-time scheduled run completed successfully, logged `attempt: 2` and `state: succeeded`, and persisted the update in Supabase. Early scheduled runs failed visibly because the initial URL entry was malformed; no product data was touched.

Immediately after the successful scheduled proof, the Cron Job was suspended. Render displayed `Suspended`, `Suspended by you`, and `You are not billed for suspended services.`

The Cron resource is a trigger for bounded work, not the durable retry engine. Render Workflows is the recommended retry/run-history mechanism; Cron should enqueue/trigger work and exit.

## Browser automation constraint

No football site was accessed. Browser ingestion was not implemented. Future browser workers should use a pinned Docker runtime with a pinned browser/Playwright version and measured memory footprint; they must not run inside Next.js request handling.

## Operational decision

- Use Workflow tasks for work needing automatic retries, long execution, or detailed run history.
- Use Cron for UTC schedules and short trigger commands.
- Persist an application-level run record in PostgreSQL because provider logs are not the product audit ledger.
- Keep run keys idempotent and record attempt count plus terminal state.
- Suspend non-production recurring schedules when a validation is complete.

Official references:

- https://render.com/docs/workflows
- https://render.com/docs/workflows-defining
- https://render.com/docs/workflows-limits
- https://render.com/docs/cronjobs
