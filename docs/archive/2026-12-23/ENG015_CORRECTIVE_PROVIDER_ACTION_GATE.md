# ENG-015 corrective Provider Action Gate — LOCAL ONLY

## Target and scope

project-gm-validation / fkfzuvuiqlvioamcnyqe / Singapore / Free / non-production.
Branch: eng-015-opponent-intelligence-v1, base HEAD 6ee7c94e19dd02035e7240335235f32caa25aae1. Existing uncommitted ENG-015 work preserved. No provider write, Auth reset, role assignment, seed, rollback, ledger repair, merge or deployment in this corrective phase.

The Supabase and Postgres skills informed the error-code/security review, current documentation check, local CLI migration creation and guarded validation. Existing application/UI behavior is retained.

## Root cause and exact business conflicts

Current hosted PostgREST treats deliberately raised SQLSTATE 40001 as a retryable serialization failure. The failed live probe established repeated short-lived RPC transactions and a request timeout without stale data overwrite. This is not a real transient transaction serialization failure: resubmitting an old revision cannot succeed.

Official references:

- https://supabase.com/docs/guides/troubleshooting/high-cpu-and-infinite-transaction-retries-when-using-custom-error-codes-in-rpc-functions-77326b
- https://docs.postgrest.org/en/stable/references/errors.html (PTxyz codes select the HTTP status)

Only public.project_gm_save_opponent_document(text,text,text,text,jsonb) changes:

| Path | Unchanged condition | Old | New | Reason |
| --- | --- | --- | --- | --- |
| Knowledge save | k.revision IS DISTINCT FROM v | 40001 | PT409 | Client's expected revision is stale, including an existing record when creation was expected. Reload required. |
| Report save | r.revision IS DISTINCT FROM v OR existing report with nonnull sv, different season, or different opponent | 40001 | PT409 | Stale report or attempted immutable scope/provenance change conflicts with the existing resource. Retrying the same command cannot fix it. |
| First report snapshot | k.revision IS DISTINCT FROM sv after source knowledge is locked FOR SHARE | 40001 | PT409 | Selected knowledge revision changed; user must reload/reselect the source. |

No conditions, exception messages, locks, queries, author/time generation, revision increments, return shape or signature change. No unrelated 40001 occurrences replaced.

## Client retry analysis

Actual path: OpponentWorkspace.save -> browser native fetch POST -> /api/opponent-intelligence -> opponentApplication (verified session, workspace, permissions, rendered-scope guard) -> OpponentIntelligenceDatabaseAdapter.save -> native fetch POST to /rest/v1/rpc/project_gm_save_opponent_document.

The adapter uses cache:no-store. Neither it, the route/service, nor the UI contains a retry loop. Next 16.2.6's installed patch-fetch delegates to originFetch and does not retry a 409 response. The application has no Supabase SDK dependency on this path. The validation-only installed @supabase/supabase-js 2.57.4 / @supabase/postgrest-js 1.21.4 calls fetch once and returns/throws HTTP errors, without 409 retries. No packages, global retry policies or application code were changed.

The existing adapter recognizes response.status===409 and raises OpponentConflictError; the route maps that to HTTP 409; the UI shows "Revision changed. Reload before saving." and retains its draft. A real local HTTP server test exercises the installed adapter/native-fetch path: exactly one POST, no follow-up request, conflict returned within the 2-second local bound (module setup excluded). A desktop/mobile test separately proves one UI POST, visible conflict within 5 seconds, retained unsaved draft, unchanged saved document, and re-enabled Save control. These are local proofs, not a claim of completed hosted corrected behavior.

## Corrective migration and guard

Forward: supabase/migrations/20260910011421_eng015_opponent_conflict_pt409.sql

Created by the installed CLI's local migration new command. ONE new additive version. It checks the current RPC body against the complete reviewed original (LF/CRLF normalized), then CREATE OR REPLACE FUNCTION changes only the three SQLSTATE literals. A differing or already-corrected body aborts without overwriting later work. Do not reapply after an interruption without checking the ledger and function state.

The already-applied 20260909152338 migration remains unchanged: LF-normalized SHA256 003ab5c4df2cc9cf24b41aacd6e44c871baa247dd9c13646dc776abd6827714f.
Fresh hosted and local original RPC body MD5 both 93761e872d1fb09bfe1e19924b5bd26d, confirming the guard's expected starting body.

## Database, authorization and atomicity effect

One existing function body replaced. Zero new tables/views/indexes/triggers, zero seeds, zero data updates. No RLS, role, permission, grant, function ownership, security-definer status, empty search_path or argument-type changes. Local full-chain catalog comparison proves all public function metadata/bodies are unchanged except the three substitutions.

Advisory transaction lock, row locks, snapshot source lock, expected-revision comparisons, immutable provenance, analyzing-club scope, permission checks and atomic transaction remain intact. All tested stale attempts produce PT409 and exact before/after document equality. Current updates continue to succeed. Invalid content, reader/no-membership/cross-club/anonymous and direct-write denials remain covered.

## Migration discovery and hosted preservation

Local: 17 unique forward migrations = 16 hosted versions plus exactly this pending correction. No rollback file is forward-discovered. Hosted ledger remains aligned to the first 16 with no legacy timestamp drift; no CLI push/repair was executed.

Fresh read-only verification: knowledge/report/temporary assignments 0/0/0, unknown positions 2, ENG-008 hash 9e94b648a0b5f110b45b7ac3db17d9cc102517a35eaf7d81e2ea99e4e1e46607. All 48 canonical/capability data table counts/hashes match the prior post-cleanup evidence, including Players 30, positions 30, Matches 17, ENG-013 103/102/1, seven empty ENG-014 tables, empty Master Tactics and Fixture Plans. No new credential/session operation occurred.

## Rollback

supabase/rollback/20260910011421_eng015_opponent_conflict_pt409.rollback.sql

Separate guarded file, excluded from migration discovery. Requires the exact corrected RPC body; restores only its original body, no data deletion/CASCADE or capability changes. WARNING: restores the known 40001 retry defect, so not recommended on current hosted PostgREST. Separate explicit approval required; not executed. Do not use rollback as a normal validation step on hosted DEV.

## Local results

- Node: 82/82 PASS, including real HTTP adapter 409/no-retry and immutable migration packaging checks.
- PostgreSQL: 8/8 PASS through all 17 local migrations; PT409 for all three paths, successful current updates, unchanged documents, authorization and prior canonical regressions.
- Python: 3/3 PASS.
- Browser: 4/4 PASS, desktop/mobile including one-request 409, retained draft and no unexpected errors/overflow.
- TypeScript and full lint: PASS.
- Vinext production build: PASS. Conventional Next.js 16.2.6 production build: PASS.
- Changed files/client assets credential-pattern scan: 81 files, zero matches. Git diff whitespace check: PASS (only benign Windows LF/CRLF notices).

## Requested next provider approval

Approve only the exact corrective migration above on the DEV project, preserving its filename version through the supported CLI path. Do not use an execution method that assigns a different timestamp or subsequently repair history. Verify local/hosted history before and after: expected 17 aligned versions only after approval/execution.

A subsequent authenticated validation must verify HTTP 409 within 10 seconds for the stale application request (15-second harness request timeout), zero stale mutation, all remaining checks and cleanup. The authenticated harness remains gated by ENG015_PROVIDER_CONFLICT_FIX_CONFIRMED=1 and must not run against the old RPC. No fresh reset or synthetic mutation is performed by this local gate; their next execution must stay within explicit Product Owner approval.

Expected incremental cost $0 on existing Free DEV project. No production impact, provisioning, deploy or ENG-016 work. READY for corrective provider approval only; live corrected validation and ticket completion are not yet claimed.
