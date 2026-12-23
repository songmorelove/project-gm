# ENG-005 — Non-Production Infrastructure Validation

Status: APPROVED — Product Owner approval recorded 4 September 2026

Validation date: 4 September 2026

Scope: disposable validation resources only. No production deployment, canonical football schema, club data, or ingestion was created.

## Result

The approved hybrid direction is technically suitable:

- Render deployed the existing conventional Next.js application from the durable GitHub repository in Singapore.
- The Render service reached the Supabase Singapore project over TLS using server-only encrypted configuration.
- Supabase Auth, RLS, private Storage, signed access, and deletion invalidation passed.
- A Render Workflow registered a Python task, wrote disposable validation rows, retried failures, and exposed terminal failure history.
- A Render Cron Job triggered the Python validation entry point on schedule and exposed per-run logs.
- The remaining production gate is recovery: the Supabase Free plan provides no managed backups, so an isolated restore was not performed.

## Resources

| Provider | Resource | Region/environment | Evidence |
|---|---|---|---|
| Render | `project-gm-validation-web` (`srv-dacofn7avr4c73fvrit0`) | Singapore / Project GM / development | Free web service; conventional Next.js live at `https://project-gm-validation-web.onrender.com` |
| Render | `project-gm-validation-worker` (`wfl-dacspu67bikc7390utu0`) | Singapore / Project GM / development | Python Workflow task `validate_infrastructure` registered from commit `a7e7a2d` |
| Render | `project-gm-validation-cron` (`crn-dacsqgu7bikc73910sgg`) | Singapore / Project GM / development | Five-minute validation schedule; suspended after proof |
| Supabase | `project-gm-validation` (`fkfzuvuiqlvioamcnyqe`) | Singapore / separate validation project | Free PostgreSQL, Auth, RLS, and private Storage proof |

## GitHub CI

GitHub Actions run `33681757748` on durable `main` commit `8451489` succeeded in 1 minute. The `verify` job (`100419729329`) completed checkout, Node 22.13.0 setup, locked dependency installation, production build, lint, and automated tests. GitHub emitted one action-runtime deprecation warning for `actions/checkout@v4` and `actions/setup-node@v4`; it did not fail the job.

## Render and Supabase connectivity

The first live health request exposed two validation-only integration gaps that were corrected without changing application architecture:

1. Modern Supabase `sb_secret_...` keys must be sent as the `apikey` header and must not be treated as bearer JWTs.
2. PostgREST access for the server role required an explicit `service_role` table grant in addition to RLS policy setup.

After correction, `GET /api/validation/supabase-health` returned HTTP 200 with `ok: true` and `environment: validation`.

Twelve warm Render-to-Supabase samples all returned HTTP 200:

| Metric | Total request | Database portion reported by Render |
|---|---:|---:|
| Minimum | 153.59 ms | 34.80 ms |
| p50 | 169.20 ms | 37.21 ms |
| p95 | 243.68 ms | 46.72 ms |
| Maximum | 306.60 ms | 74.27 ms |

This is adequate evidence for the selected cross-provider direction, not a production load benchmark.

## Application parity

The live Render application loaded Squad, navigated to Tactics and Fixtures, rendered fixture content, produced no browser console errors, and showed no horizontal body overflow at the tested desktop viewport (`clientWidth` and `scrollWidth` both 1265 px). ENG-005 introduced no UI change.

## Final local gate

- Vinext production build: passed.
- Conventional Next.js 16.2.6 production build: passed.
- Conventional TypeScript validation: passed with `tsconfig.conventional.json`.
- ESLint: passed.
- Existing Node tests: 8/8 passed.
- Python validation tests: 3/3 passed.

The Node test runner emitted a non-failing local diagnostic that port `24678` was already in use; all eight assertions completed successfully.

## Security

- Provider secrets were transferred only through encrypted Render environment variables.
- No secret was printed, committed, embedded in a remote URL, or written to documentation.
- Browser-anonymous table access was denied.
- The synthetic authenticated owner could access its own row; cross-owner access was denied.
- The Storage bucket remained private; signed access worked and object deletion invalidated access.
- Only disposable ENG-005 records were used.

## Production Release Gate — recovery

The Supabase dashboard confirms that the Free plan does not include project backups. A real restore into the same project would be destructive, and no second isolated restore project or paid backup capability was authorized. Therefore ENG-005 did not claim an isolated restore pass. This does not block DEV Data Foundation work, but it is a mandatory Production Release Gate. No real private/internal club data may be placed into production until the recovery exercise in `BACKUP_RECOVERY_VALIDATION_V1.md` passes.

## Runtime observations

- Render used Python 3.14.3 for the Python validation resources.
- Render selected Node 26.8.1 because `package.json` declares `>=22.13.0`. Production should pin an exact supported Node major after ENG-006 compatibility confirmation.
- Free Render web services spin down when idle and are suitable only for validation, not production.
- No production provider spending or production infrastructure is authorized by ENG-005 approval.

## Cost result

The proof stayed below the Product Owner's $2 authorization. The Cron Job has a $1 monthly minimum; executed Workflow runs cost less than $0.0002 in total as displayed by Render. The web service and Supabase project use free validation plans. The $1 card verification authorization is temporary and is not a service charge.

Current official pricing assumptions for planning:

| Scenario | Estimated monthly cost | Assumptions |
|---|---:|---|
| Validation | $0.00 currently shown; no more than about $1 plus negligible Workflow/bandwidth usage | Supabase Free, Render Free web, suspended Cron; Render documents a $1 monthly Cron minimum |
| Minimal production | about $34 plus usage | Supabase Pro $25, Render Starter web $7, Cron $1 minimum, approximately $1 allowance for light Workflow usage |
| Expected v1 | about $52–62 plus usage | Supabase Pro $25, Render Standard web $25, Cron/Workflow $2–12 |
| Stronger recovery | about $152–162 plus usage | Expected v1 plus Supabase 7-day PITR at about $100/month |

Taxes, domain/email, monitoring exports, data-source fees, and overages are excluded. Re-price before purchasing production resources.

At completion, Render's Billing page showed `$0.00` unbilled Services, Cron Jobs, and Pipeline Minutes. The Cron dashboard confirmed that suspended services are not billed.

## Official references

- https://render.com/docs/free
- https://render.com/docs/cronjobs
- https://render.com/docs/workflows-limits
- https://supabase.com/pricing
- https://supabase.com/docs/guides/platform/backups
- https://supabase.com/docs/guides/getting-started/migrating-to-new-api-keys
