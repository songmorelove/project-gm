# ENG-016 local validation

2026-09-11 — historical pre-provider evidence. Hosted completion and the final rerun are recorded in ENG016_FINAL_VALIDATION.md.

## Results

- Node: 89/89 PASS, serial suite `node --test --test-concurrency=1 tests/*.test.mjs`.
- ENG016 focused domain/adapter: 6/6 PASS (included in Node total).
- PostgreSQL: 9/9 PASS, including clean full forward-chain replay and guarded rollback, `node --test --test-concurrency=1 validation/eng010/*postgres.test.mjs validation/eng010/eng014-integrity-reconcile.test.mjs`.
- Python: 3/3 PASS, ENG005 unittest discovery using the configured bundled Python runtime.
- Browser coverage: ENG010/011/012/015 suites PASS in the complete local run; ENG016 initially exposed value-dependent accessible labels. Explicit input/select/textarea names corrected the ENG016 UI. Final focused ENG016 desktop 1440 / mobile 390 suite PASS. Total five browser suites covered. No unexpected console/page errors or body overflow; expected deliberate HTTP409 console response excluded.
- ENG016 browser: Player Profile → Scouting, watchlist create/shortlist/save/reload, observation, evidence-backed partial report, single-request stale conflict/draft retention, recruitment case/transition, pipeline, two-player comparison, reader no Save. Intercepted local transport; NOT hosted Auth proof.
- Vinext production build PASS; conventional Next.js production build PASS. /scouting and /api/scouting included.
- TypeScript conventional configuration PASS; lint PASS.
- `node scripts/verify-eng016-local.mjs`: 18 forward migrations, 17 historical files byte-identical to HEAD, LF stable, zero rollback/duplicate versions, no credential-pattern matches in changed files/client bundles.
- ENG006/007/008/009/010/011/012/013/014/015 regressions and saved-export/hash checks PASS within Node/PostgreSQL suites.

Full Node suite emitted non-failing Vite dependency/HMR port noise while other local validation servers were active. No assertion failure or production behavior change was inferred from those warnings. No global runtime/retry changes introduced.

## PostgreSQL proof boundary

The test uses disposable local PGlite PostgreSQL with Auth/Storage schema stubs, applies real forward SQL, executes RPCs as authenticated/anonymous identities and checks RLS. It verifies all four stale record types, unique watchlist creation, stale evidence, snapshots, report→case independence, invalid nested ratings/references, atomic rejection, stage history, terminal transitions, denied direct writes and canonical preservation. It does not claim live Supabase/PostgREST behavior; that is the next approval-gated validation.

The database adapter's actual fetch call is separately tested: exactly one bounded request with synthetic user credential placeholders, HTTP409 → ScoutingConflict, no retry. No real secrets enter these tests.

## Provider read-only baseline

`validation/eng016-pre-provider.json` contains only aggregate/hash evidence and the hosted 17-version ledger. Every one of the 48 table fingerprints equals ENG015 final evidence, as do identity, membership and assignment fingerprints. ENG016 tables and roles both zero; opponent records remain zero. No reset, assignment, synthetic record, migration or cleanup was executed.

## Local artifacts

Ignored logs under work/eng016-*: node-final, postgres-final, browser-final, browser-focused, vinext-final, next-final, lint-final.
Reviewed desktop/mobile screenshots: work/eng016-1440.png and work/eng016-390.png. They contain clearly synthetic internal assessments, never an asserted public evaluation.
Provider gate and model/security/rollback detail: ENG016_PROVIDER_GATE.md.
The Founder subsequently approved provider validation and cleanup. See ENG016_FINAL_VALIDATION.md; do not repeat migrations or validation mutations.
