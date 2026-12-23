# ENG-019 hosted PT409 validation and cleanup

Date: 2026-09-12. Local starting candidate: 52b26616be5cb15e7063c9eb92a6f4e03df66708. No staging deployment, branch push, merge or production action.

## Provider and ledger
Target project-gm-validation / fkfzuvuiqlvioamcnyqe, non-production Singapore Free. Founder externally applied 20260912075038_eng019_business_conflict_pt409.sql. Read-only ledger verification shows21 aligned forward versions. No migration reapplication, ledger repair, historical rewrite or rollback occurred in this validation.

## Auth
Exactly one official server-side auth.admin.updateUserById password-only operation for existing synthetic DEV identity31b0643c-e88d-400b-a30b-bcecdae74194. Real password login, getUser verification and POST /api/auth/session established the HttpOnly application session. Modern publishable key + user JWT used by ordinary adapters; privileged key only in isolated parent process. No password, JWT or refresh token was printed, stored in files or committed.

Before roles were added, authenticated access to /api/tactics returned403. Two temporary assignments added only to MEM_ENG008_A_POLICE_TERO:
ROLE_TACTICS_EDITOR_V1 and ROLE_MATCH_PREP_EDITOR_V1.
Baseline Squad Reader assignment preserved.

After cleanup, authenticated access again returned403 and RLS view read returned zero rows. Local sign-out was invoked, application cookie cleared, browser contexts closed and process exited. A read-only auth.sessions count for the approved identity then returned0. No password restoration attempted. This is not a claim of instant global JWT invalidation.

Auth comparison: all other auth.users rows unchanged; approved user's stable fields unchanged excluding only encrypted_password, updated_at, last_sign_in_at. Identity rows unchanged except allowed login timestamps on that user's identity. No email, identity ownership, permanent membership or assignment changed.

## Hosted conflicts
| Path | Direct RPC | Browser application | Outcome |
|---|---|---|---|
| Master expected revision stale | PT409/HTTP409,169ms |506ms, one POST | Draft retained; persisted master unchanged |
| Initial source-tactic revision stale | PT409/HTTP409,71ms |511ms, one POST | Draft retained; no plan created |
| Fixture plan expected revision stale | PT409/HTTP409,73ms |536ms, one POST | Draft retained; persisted plan unchanged |
| Stale initial-snapshot request with existing plan present | PT409/HTTP409,61ms | Direct RPC additional probe | Existing plan/provenance unchanged |

Current-revision master and plan updates succeeded. Exact persisted payload comparisons after every stale attempt passed. No retry loop or timeout observed. Requests were bounded at10–15seconds in validation, application fetch15seconds.

Important semantics: existing fixture-plan snapshots are independent. Advancing a source Master Tactic does NOT invalidate an existing plan's captured provenance. The source PT409 applies to initial snapshot creation (id:null), not ordinary updates to an independent existing snapshot. Both independence and rejected stale initial-save behavior were verified without weakening that contract.

## Synthetic footprint and cleanup
Exactly one master TAC_7decd743-6120-48ea-b010-10708dee8cf2 and one plan FPL_70eb9874-1da3-4db0-a2a3-0411bd114118, scoped to CLB_POLICE_TERO / SEA_2026_27 / MCH_ENG008_001. All names explicitly ENG019 SYNTHETIC/InternalData. Empty XI/bench/rosters; zero Player assignments. Schema minimum was five boards/frames per parent and eleven empty slot objects per board:10boards,10frames,110objects. No fabricated public tactical judgements.

Guarded exact-ID transaction checked parent scope, creator, names and five child-board IDs each, then removed only those children/parents and the exact two temporary roles. Owned board cascade removed only their frames/objects. No canonical cascade, no catalogue deletion.
Final masters/plans/boards/frames/objects and temporary ENG019 assignments all zero.

## Isolation and browser
Cross-club RPC denied; forged rendered-workspace application command403; direct ordinary table UPDATE denied with unchanged record; anonymous application401. Authenticated no-editor denial tested before/after roles without resetting any other identity. Desktop1440 and mobile390 Match Centre render with no overflow or unexpected console/page errors.
This is local conventional Node application → hosted Supabase validation, NOT deployed Render staging smoke.

## Integrity
61 protected table fingerprints match the pre-validation baseline exactly, including memberships and permanent role assignments. Players30, positions30, unknown2, Matches17; canonical Squad unchanged; formations66; ENG013103/102/1; ENG014 foundation and ENG015–018 internal/journal baselines empty. Master Tactics/Fixture Plans/Squad Depth baseline empty.
ENG008 hash:9e94b648a0b5f110b45b7ac3db17d9cc102517a35eaf7d81e2ea99e4e1e46607.
RLS/grants remain unchanged; no schema mutation during this validation.

## Execution safeguards
validation/eng010/eng019-authenticated.mjs is an explicit-approval-only interactive harness, not automatically run by tests or CI. It must NOT be launched again without a fresh reset approval: initialization intentionally performs the one-user reset. Public publishable key is the only stdin configuration; credentials stay in process memory. On failure it retains the same session for inspection rather than automatically resetting users/recreating data. Do not rerun the create-data command after partial success.

## Final gate
Final logs: work/eng019-hosted-{vinext,next,node,pg,browser,ts,lint,python}.log. Prior local candidate results remain historical evidence, not substitutes for this run.

Final results: Vinext PASS; conventional Next.js PASS; conventional TypeScript PASS; direct ESLint PASS; Node102/102PASS; PostgreSQL11/11PASS including clean full-chain replay, LF/migration discovery and ENG006–019 regressions; Python3/3PASS; browser7/7PASS in one completed serial run. Python used the bundled interpreter because the short python command was absent from PATH. No product change was made for that tooling issue. Credential-pattern scan found zero matching files in changed source/docs and client bundles. git diff --check passed; no migration file changed.

Staging remains separately approval-gated. Render access/auto-deploy remains unresolved. No branch push. Production recovery gate remains open.
