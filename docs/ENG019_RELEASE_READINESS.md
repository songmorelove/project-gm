# ENG-019 local release-readiness audit

Current status (2026-09-12): corrected application `91f37b6d18633f0d0c91a83ce1600901ac6f0184` is LIVE and approved read-only staging smoke PASS. See ENG019_FINAL_STAGING_ACCEPTANCE.md for current deployment, cleanup, 21-version ledger and preserved fingerprints. Earlier pending/blocked statements below are historical phase records, not current status. Production and merge remain unapproved.

Closeout update: hosted PT409 validation is recorded in ENG019_HOSTED_PT409_VALIDATION.md. The20-version references below describe the original local gate; current hosted ledger is21. Staging/Founder acceptance remains pending.

Status: local candidate work; provider approval and staging acceptance pending. Branch: eng-019-release-hardening-staging-v1. Starting published commit: d86e2df3bf1359952b260d360a342fac4c424943. No deployment, provider mutation, Auth reset, synthetic provider data or merge performed.

## Architecture summary
The locked PROJECT_GM_ARCHITECTURE_V1.md remains scope authority. Conventional Next.js/Node is the staging runtime; Vinext compatibility remains tested. Server application services use provider-neutral contracts and database adapters. Supabase Auth establishes identity; Project GM membership/role permissions authorize the analyzing Club + Season. Public Club/Player entities do not create internal workspace access. HttpOnly selected-context preference is revalidated server-side, not authorization. Render/Supabase Singapore is the approved hybrid direction, not production provisioning approval.

Canonical facts, InternalData and Analysis remain separate. Fixture plans/reports snapshot references rather than mutating source tactics/knowledge. No medical diagnosis, automatic unsupported ratings, football facts or new modules introduced.

## Local hardening changes
- Minimal password sign-in surface using publishable key and official Auth password endpoint server-side; browser receives only success/failure and HttpOnly cookie.
- Strict same-origin login, bounded request, safe error messages, no token/password logging or storage.
- Deliberate candidate session expiry/re-login: no refresh token persisted. Sign-out clears application cookies; this is NOT a claim of immediate provider-wide JWT revocation.
- Compact workspace return shortcuts and generic error/not-found recovery surfaces. Legacy sidebar and hash navigation preserved.
- Single-request bounded fetch for existing clients/adapters; HTTP conflicts returned to existing draft-retention handling. Timeout is not proof a write failed; UI directs saved-state verification before retry.
- Node candidate pin 24.20.0 and expanded CI gates, with locked validation dependencies.
- Additive PT409 proposal for three legacy tactical business conflicts. Historical SQL unchanged.

## Environment checklist
| Requirement | Candidate policy |
|---|---|
| Runtime | .node-version 24.20.0; provider pin requires approval |
| Web mode | database adapter; validation/non-production environment |
| Supabase URL / publishable key | Server environment SUPABASE_URL / SUPABASE_PUBLISHABLE_KEY; no administrator key needed for ordinary reads/writes |
| Session | HTTPS production-mode Secure, HttpOnly, SameSite Strict cookie; expiry capped at one hour |
| System/admin secrets | Not browser code, not arguments/logs/files; not used by ordinary app adapters |
| Data operations | No automatic jobs; PROJECT_GM_ALLOW_DATA_OPS absent on web |
| CI | No hosted credentials required for local replay/browser fixtures |
| Existing validation health endpoint | Review its historical server-only configuration before staging; do not broaden grants or expose diagnostic detail |
| Founder account | Existing identity and least-privilege memberships must be identified/approved before staging playtest |

No actual environment values are documented. A Node pin file does not itself change Render configuration.

## Reproducibility and migration runbook
Install root lockfile and validation/eng010 lockfile. Use Node 24.20.0. Windows direct equivalents avoid the legacy Bash wrapper:
- npx vinext build
- npx next build --webpack
- npx tsc --noEmit -p tsconfig.conventional.json
- npx eslint . --ignore-pattern dist --ignore-pattern .next --ignore-pattern work
- node --test --test-concurrency=1 tests/*.test.mjs
- node --test --test-concurrency=1 validation/eng010/*postgres.test.mjs validation/eng010/eng014-integrity-reconcile.test.mjs
- python -m unittest discover -s validation/eng005/python
- node --test --test-concurrency=1 validation/eng010/*browser.test.mjs
- node scripts/eng017-credential-scan.mjs

CI Linux uses the established Bash wrappers. The legacy base tsconfig additionally requires Cloudflare-generated types; it is not the conventional Node gate and its raw invocation is not reported as passing. Browser dependency installation is explicit. Local browser fixtures use synthetic data, not hosted Auth or real user evidence. Clean full-chain replay is embedded PostgreSQL, not a hosted restore proof.

Hosted ledger remains 20 aligned versions. Local discovery has those 20 plus exactly one pending ENG-019 additive migration, unique version and LF policy. Rollbacks remain outside forward discovery. Never use a real db push as a diagnostic. After approved execution, verify migration list and linked dry-run only. Older ledger gaps remain baseline-accepted from current-state equivalence, not historically proven executions.

## Security audit and production gaps
RLS/membership checks remain fail-closed; ordinary users cannot write public evidence foundations or execute ingestion system RPCs. Login uses no service role. Existing old-tab write scope is checked against fresh active Club + Season. No retry loop added. Pattern scans are useful checks, not a formal penetration test.

Production gates still include isolated backup/restore, recovery objectives and retention, login abuse/rate-limit controls, session revocation/refresh policy, approved production identities/roles, pinned production runtime, secrets lifecycle, provider spend/provisioning approval and operational alerting. No unrelated advisor finding or grant was changed to make an admin preflight succeed.

## Recovery / backup checklist
Git plus migrations preserves source/schema/versioned seeds, not all internal data, Auth sessions/users, Storage objects or runtime configuration. Free-plan availability is not a recovery guarantee. Before production: secure logical backup, catalogue/config inventory, Storage object copy where applicable, isolated restore, counts/hashes/RLS/Auth/application checks, measured RPO/RTO, documented operator and retention. Do not restore over DEV as a test. Real private club data remains barred from production until recovery validation passes.

Reference: https://supabase.com/docs/guides/platform/backups

## Performance / observability
Bounded application requests (15 seconds; login browser 20 seconds) and one-attempt conflict semantics prevent unbounded waits. Existing responsive tests are functional, not load/soak or Lighthouse certification. No production throughput claim. Generic failures avoid raw provider errors. Ingestion run/quarantine history remains system-only; no new paid observability service. Production monitoring/correlation/alert ownership remains a release gate.

## Evidence and limits
Read-only ENG-019 provider fingerprint comparison: 61 protected tables equal ENG-018 baseline; hosted ledger 20. Players 30, positions 30, unknown 2, Matches 17, ENG-013 103/102/1, ENG-014 foundation empty. Frozen ENG-008 SHA256: 9e94b648a0b5f110b45b7ac3db17d9cc102517a35eaf7d81e2ea99e4e1e46607.

Local gate logs are in ignored work/eng019-*.log. Final results are recorded in ENG019_LOCAL_RESULTS.md. No hosted candidate smoke has been performed. Mahasarakham CC remains unresolved; incomplete licensed roster/performance coverage is explicit, not fabricated. Squad Depth's existing ordering model is preserved, not silently upgraded to a new concurrency contract.

See ENG019_MODULE_ACCEPTANCE.md, ENG019_FOUNDER_ACCEPTANCE.md and ENG019_PROVIDER_GATE.md.

## Historical pre-redeploy staging correction status (2026-09-12)

The historical pre-provider paragraphs above are superseded by ENG019_HOSTED_PT409_VALIDATION.md (21 aligned migrations, hosted PT409 PASS) and ENG019_LOGIN_ORIGIN_CORRECTION.md. Approved candidate 34fe008 was deployed successfully to the Free Singapore validation service, but its login origin guard blocked the public HTTPS origin. Staging acceptance remains BLOCKED, not passed. The local follow-up adds explicit server-only PROJECT_GM_PUBLIC_ORIGIN; environment change and redeployment require the new Founder gate. No production approval or merge is implied.
