# ENG-017 local closeout evidence

2026-09-12; local branch eng-017-training-football-operations-v1; uncommitted work preserved.

## Recovery diagnosis

The early navigation run occurred during Vite dependency optimization. A subsequent isolated run reached the operations editor and exposed an exact-label selector timeout on Type. The control now has an explicit accessible name; no redesign.
The first whole-browser run passed ENG015/016/017 but failed the older three suites' strict console assertions due to the new Calendar endpoint request in fixtures without that endpoint. Fixed by deriving canReadTraining server-side and gating the Calendar fetch. Default false in existing client fixtures; no relaxed console assertions or unauthorized eager request.
Fresh whole-browser run: six suites PASS (desktop 1440 and mobile 390); zero unexpected console/page errors or body overflow. Extended ENG017 rerun also PASS: Calendar → Training; session save/reload, participation, operations, one-request PT409 retained draft; all three reference selectors and Match Centre → Training.

## Validation boundaries

Browser validation uses local synthetic intercepted responses, never an Auth bypass in product code. PostgreSQL suites use isolated PGlite with platform test scaffolding and real migration SQL/RLS. No provider mutation, Auth login/reset, temporary assignment, ingestion, deployed runtime or production claim is made.
Local reference tests cover Master Tactic / Fixture Plan / Opponent Report scope, source read permissions, revision checks, frozen metadata and independence. Invalid saves leave prior rows unchanged. Guarded rollback is exercised only inside a disposable local database.

## Latest completed gates

- Vinext production build: PASS.
- Conventional Next.js production build: PASS.
- TypeScript: PASS.
- ESLint: PASS (generated ENG017 Vite dependency cache excluded, consistent with prior harnesses; application files remain linted).
- PostgreSQL: 10/10 PASS; clean full-chain replay includes 19 migrations, plus source-reference tests.
- Python: 3/3 PASS.
- Browser: 6/6 PASS; extended ENG017 desktop/mobile rerun PASS.
- Node final rerun: 95/95 PASS, including six focused ENG017 domain/adapter tests and ENG006–016 regressions.
- Migration discovery / LF / saved exports / canonical parity: part of Node and PostgreSQL gates.
- Credential scan after documentation/evidence finalization and final builds: 93 files scanned, zero matching files across changed/untracked code and both client build outputs.

Node recovery: the first closeout run was 94/95 due solely to an existing source-text assertion expecting fixture props first. Kept the assertion unchanged and restored the established JSX prop order; no behavior change. Final rerun passed 95/95.

## Read-only hosted baseline

Supabase project fkfzuvuiqlvioamcnyqe has 18 migrations, no ENG017 version, no training table and zero ENG017 assignments.
Forty-five canonical/dependent table count+sorted-JSON MD5 fingerprints exactly match ENG016's retained post-cleanup evidence. The three permission catalogue tables were deliberately not compared to that file's normalized pre-ENG016 catalogue representation; this is NOT a claim of a fresh 48-table comparison.
Fresh counts: Players30 / positions30 / Unknown2 / Matches17; ENG008 frozen hash unchanged; ENG013 tiers 16 + (17 resolved/1 unresolved) + 69; ENG015 knowledge/reports0/0; ENG016 four tables0/0/0/0.
The 45-table comparison includes all seven empty ENG014 foundation tables, Squad Depth0/0, Master Tactics0, Fixture Plans0 and formation slots66.
No hosted schema/data/Auth/permission write was attempted. No credentials were fetched.

## Scope and skills

Supabase guidance informed CLI-generated migration packaging, explicit grants/RLS and definer-RPC safeguards. Existing Render/Supabase architecture and ordinary user-JWT adapter pattern retained. Sites profile check left existing scripts/configuration unchanged (portable, configured=false); no hosting action.
No commit, merge, push or ENG018. Provider gate and dependent-fixture/reset/cleanup approvals remain distinct.
