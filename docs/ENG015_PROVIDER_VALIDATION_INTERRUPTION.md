# ENG-015 provider validation — blocked on non-retryable conflict response

DEV project: project-gm-validation / fkfzuvuiqlvioamcnyqe. No production actions.

## Execution and evidence

- Host applied the approved migration once at 20260909152338. All 16 forward versions align; no repair/reapplication occurred. Hosted 28-statement body matched the local SQL after comment/whitespace/statement-separator normalization.
- Two RLS tables, two SELECT policies, four functions, two triggers and ten indexes verified. Ordinary authenticated direct writes denied; only the two guarded RPCs are executable by authenticated users. No grants were broadened.
- Official server-side auth.admin.updateUserById password-only resets were performed for the three specifically approved existing synthetic users. There were two reset/login cycles: the first harness had to close after insufficient browser diagnostics; the second retained sessions for hot-loaded check retries. No other users changed. Passwords/tokens remained in process memory; no credential persistence or output. Browser/session contexts and local server closed afterward.
- Before temporary assignments, existing members without opponent permission, no-membership and anonymous access were denied. Exactly the three approved assignments were then added. Existing Match Prep Reader was required for Match Centre navigation.
- Real JWT verification and POST /api/auth/session established HttpOnly SameSite Strict cookies. Ordinary requests used publishable key + user JWT; admin secret was excluded from web/browser child environments.
- Reader read and write denial, editor create/update, direct-write denial, no-membership/anonymous/cross-club RPC denial passed. No opponent workspace membership was granted.
- Browser observation and two evidence-backed synthetic Strengths/Weaknesses persisted. A test-only exact-label locator failed initially; changing the locator resolved it without UI/product changes.
- One knowledge row and one fixture report reached revision 2. Report stored source knowledge ID/revision 1 and a copied snapshot. Independent knowledge/report edits left the other document and source snapshot unchanged. Author/time were DB-derived.
- Hosted Key Players stayed Unknown; no hosted Key Player assertion or performance statistic was inserted.

## Blocking defect

The three business-conflict branches of project_gm_save_opponent_document raise SQLSTATE 40001. The live stale-write request timed out instead of returning HTTP 409. Read-only pg_stat_activity showed repeated short-lived/aborted RPC transactions after requests timed out. This matches Supabase's documented PostgREST retry behavior:

https://supabase.com/docs/guides/troubleshooting/high-cpu-and-infinite-transaction-retries-when-using-custom-error-codes-in-rpc-functions-77326b

Local PostgreSQL rejects the write correctly, but does not reproduce PostgREST retries. Thus local tests are not proof of the live conflict response. No concurrency guarantee was weakened and no automatic retry was added.

Proposed separately approved correction: NEW additive migration replacing only the three business-conflict SQLSTATE values in this ENG-015 RPC with PT409. Preserve its signature, ownership checks, locks, revision comparisons, atomicity, grants and all data. Existing adapter already maps HTTP 409 to OpponentConflictError. Do not rewrite the applied migration, change provider settings, broaden grants, or upgrade infrastructure to conceal the defect. Require a bounded live response-time regression after correction. No corrective provider SQL has been executed or migration filename invented.

The authenticated harness now refuses execution unless ENG015_PROVIDER_CONFLICT_FIX_CONFIRMED=1, preventing accidental repeat reset/probes before a separately approved, verified correction. This flag is not an application auth bypass.

## Authorized cleanup and preservation

Guarded exact-ID transaction deleted report 40a25e7d-a18c-46d8-a46b-a69215dfdb77, then knowledge 49dbe443-f9ab-481a-804f-d64ba237cc8e and their embedded evidence/analysis. The exact three temporary assignments were removed. These disposable test records are no longer retained in the application; permanent catalogue capability remains. No rollback or broad CASCADE ran.

Final knowledge/report/temporary assignments: 0/0/0. No active ENG-015 RPC query remained. All 48 compared Project GM data hashes unchanged from the pre-validation baseline. Membership/assignment hashes restored exactly. Auth identity hash and unaffected-user metadata hash unchanged; only the explicitly approved users' password/reset/login metadata is excluded.

Players 30, positions 30, unknown 2, Matches 17. ENG-008 frozen hash remains 9e94b648a0b5f110b45b7ac3db17d9cc102517a35eaf7d81e2ea99e4e1e46607. Canonical source/evidence/competition, seven empty ENG-014 tables, Master Tactics and Fixture Plans unchanged. Evidence: validation/eng015-provider-before.json and validation/eng015-provider-after.json.

## Tests and remaining work

This continuation: Node 80/80; PostgreSQL 8/8; Python 3/3; local desktop/mobile browser suites 4/4 PASS. Prior production builds were green; final builds/TypeScript/full lint and full credential scan must be rerun after correction. The newly added harness received syntax/lint checks, including correction of a lint-only variable name.

Live stale response, subsequent atomic-invalid/context probes and final desktop/mobile Match Centre flows remain incomplete. Do not label these passing based on local mocks. No ticket commit/push/merge; ENG-016 not started. Further provider mutation requires narrow corrective approval. A later rerun must inspect empty state, use only the same approved bounded records/roles, and obtain fresh credential authority as needed rather than assume discarded sessions remain.
