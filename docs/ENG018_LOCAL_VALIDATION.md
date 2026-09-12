# ENG-018 local gate evidence

Historical pre-provider gate evidence. For completed hosted validation,
cleanup and final regression results, see ENG018_HOSTED_VALIDATION.md.

Date: 2026-09-12. Branch: eng-018-data-ingestion-automation-data-quality-v1.
Starting HEAD: 8867013ac61689d6df88fd3a8166b042089eaeef.
No hosted writes, ingestion, Auth actions, commit, merge or deployment.

## Results

- Vinext production build: PASS.
- Conventional Next.js production build: PASS.
- TypeScript and lint: PASS.
- Full Node suite: 99/99 PASS.
- Python validation: 3/3 PASS.
- Browser desktop/mobile regression suites: 6/6 PASS.
- Final PostgreSQL suites including full-chain replay: 11/11 PASS.
- Final focused Node and migration packaging/discovery: 7/7 PASS.
- Credential-pattern scan: 76 changed/client files scanned, zero matching files
  before this evidence document was added; repeat scan at final handoff.
- git diff --check: PASS.

The source-policy test initially removed its synthetic policy before its last
run. Cleanup was moved after the final run; final PostgreSQL suite passed.
No application/product fix was required for this test fixture error.
Windows Git warnings concern future CRLF normalization of JavaScript tests;
forward SQL is LF and migration discovery/replay tests pass.

Local evidence logs are in ignored work/eng018-*.log. They are not committed.
Production builds and browser suites preceded the final SQL-only source
approval guard; the final PostgreSQL replay includes that guard. No UI or
bundled application code changed afterward.

## Coverage and limits

ENG-018 tests cover strict normalization, malformed/sensitive input rejection,
deterministic fingerprints, existing provider identity mapping, no name-only
resolution, match/no-change, quarantine, relationships, conflicting mappings,
freshness, denied ordinary users, system execution, active-run reuse,
terminal idempotence, failed/recovery runs, lease expiry, canonical-change
rejection, guarded rollback and canonical baseline preservation.
Single-request bounded adapter behavior is tested with injected HTTP 409.
Active duplicate-start behavior is exercised serially against the same live
lease; true multi-connection hosted contention remains a provider validation
item, not a claimed local parallel-load test.

Canonical preservation is covered by existing ENG-006–017 suites and the new
comparison hash: 30 Players / 30 positions / two unknown / 17 Matches,
ENG-008 frozen snapshot, ENG-013 103/102/1, and empty ENG-014 foundation after
local synthetic fixture cleanup. No historical migration is edited.

Forward discovery: 20 unique versions = 19 approved baseline + one pending
ENG-018 migration. Rollbacks remain outside discovery.
Pending migration SHA256:
0cb3777e4543c42a6ecaae90fcd1585ac0750129a8bf4fabf4139c6c8ef97171.

Hosted migration/state verification is not represented as a fresh ENG-018
result. The provider gate is pending. No canonical apply capability, live
external adapter, scheduler or completeness claim is delivered.

## Files

New: application/ingestion.mjs; scripts/ingestion.mjs;
supabase/migrations/20260912062717_eng018_ingestion_data_quality.sql;
supabase/rollback/20260912062717_eng018_ingestion_data_quality.rollback.sql;
tests/eng018-ingestion.test.mjs; validation/eng010/eng018-postgres.test.mjs;
docs/ENG018_PROVIDER_GATE.md; this document.

Existing discovery-count assertions updated from 19 to 20:
tests/migration-discovery.test.mjs and validation/eng010/
eng014-integrity-reconcile, eng015-postgres, eng016-postgres,
eng017-postgres test files. No unrelated behavior changed.

The working tree intentionally remains uncommitted pending hosted validation
approval, consistent with the ticket convention.
