# ENG-019 candidate commit and exact staging review

Current status update: see ENG019_HOSTED_PT409_VALIDATION.md. Database migration is applied, ledger21, bounded hosted validation and cleanup complete. Do not repeat the historical database proposal below. The follow-up commit containing that evidence supersedes the initial candidate for eventual staging; no push/deployment is authorized.

This document belongs to the candidate commit: use the full SHA of the commit containing this document (reported in the handoff), not an unpinned branch tip.
Branch: eng-019-release-hardening-staging-v1.
Pre-candidate main and cached github/main: d86e2df3bf1359952b260d360a342fac4c424943.
No fresh live GitHub verification is claimed this turn. No push or merge authorized here.

## Live access finding
On 2026-09-12 the authenticated Render settings page for srv-dacofn7avr4c73fvrit0 returned Access denied. Current branch, auto-deploy setting, environment values, plan and previous deployment SHA cannot be verified. Do not push until an authorized owner provides read access or exact safe-setting verification. Branch publication is needed for Git-backed deployment if the candidate object is absent on GitHub. Whether publication automatically deploys is UNKNOWN. No repository workflow change proves Render auto-deploy is off.

## Exact proposed deployment configuration (NOT verified live settings)
- Existing project-gm-validation-web / srv-dacofn7avr4c73fvrit0; Singapore, Free, non-production validation.
- Repository songmorelove/project-gm; branch eng-019-release-hardening-staging-v1; immutable candidate SHA from this commit.
- Repository root; build: npm ci --include=dev && npx next build --webpack
- Start: npx next start --hostname 0.0.0.0 --port $PORT
- Node 24.20.0, conventional Next.js production runtime serving NON-PRODUCTION data.
- URL: https://project-gm-validation-web.onrender.com
- Proposed manual deploy of pinned SHA, after verifying auto-deploy is disabled. Changing auto-deploy is itself gated; no setting changed now.
- Before any change, record current deploy SHA and nonsecret setting names, with encrypted recovery of any environment configuration. No values in Git/chat.
- GitHub branch publication and Render settings/deploy require subsequent approval. Main is not the staging source.

## Environment names and classification
| Name | Classification / proposed action |
|---|---|
| SUPABASE_URL | Public endpoint, server-consumed; ensure correct validation target |
| SUPABASE_PUBLISHABLE_KEY | Client-safe credential class, server-consumed here; ensure configured; never substitute secret key |
| PROJECT_GM_DATA_ADAPTER | Nonsecret server configuration; database |
| PROJECT_GM_ENVIRONMENT | Nonsecret server configuration; validation |
| NODE_VERSION | Nonsecret runtime configuration; 24.20.0 |
| NODE_ENV | Server runtime configuration; production for Secure cookies; NOT production data authorization |
| PORT | Render-provided server configuration; do not hardcode |
| PROJECT_GM_ALLOW_DATA_OPS | Keep absent/disabled on web |
| PROJECT_GM_SUPABASE_SECRET_KEY / SUPABASE_SECRET_KEY | Server-only privileged secrets; not required by ordinary candidate application; no addition or transfer proposed |

Actual add/change delta is blocked by Render access. Existing legacy health configuration must be inventoried before touching it. No NEXT_PUBLIC secret variables. No passwords, tokens or connection strings documented.

## Database correction and validation
Pending version 20260912075038, eng019_business_conflict_pt409.sql; see ENG019_PROVIDER_GATE.md for exact paths/functions.
Three business conflicts:
1. Master tactic expected revision differs from stored revision.
2. Fixture plan expected revision conflicts with stored revision / existing provenance boundary.
3. Initial plan snapshot references an outdated source master-tactic revision.
These are application optimistic conflicts, not ordinary uniqueness failures. Old23505 already maps toHTTP409; PT409 makes intent explicit. No40001 serialization retry is introduced.
Local tests prove rejection/atomicity and bounded one-request adapter conflict handling. Hosted PT409 → HTTP409 → draft retained and zero unintended mutation is an EXPECTATION requiring live validation, not a completed hosted result.

Apply only the pending forward via approved linked migration execution after verifying target/history/body and no unexpected pending migration. No ledger repair. Ledger20→21. No grants/RLS/Auth/data changes; guards abort unexpected definitions.
Read-only post-apply definitions/ledger/fingerprints require no data. Functional stale-path proof needs separately approved disposable writes and editor access; no assignments or rows created by this gate.

## Founder access options
1. Existing synthetic DEV identity: suitable for operator smoke only if usable credentials already exist. No reset authorized. Baseline reader alone cannot cover every module. Temporarily add only approved missing reader roles; revoke those exact assignments after smoke; preserve identity/baseline membership.
2. Dedicated Founder DEV identity: recommended for personal playtest, separately approved official Auth creation/invitation and personal password setup. One ACTIVE Police Tero membership, only the eight reader roles below initially. No shared synthetic password. Disable membership/remove exact new assignments and revoke sessions at end; account deletion separately approved.
3. Existing Founder Auth identity in this project: if identified and ownership confirmed, reuse it with the same scoped membership/reader roles rather than duplicate identity. Do not infer existence. Revoke only new access at end.

Reader role set: ROLE_SQUAD_READER_V1, ROLE_TACTICS_READER_V1, ROLE_MATCH_PREP_READER_V1, ROLE_OPPONENT_READER_V1, ROLE_SCOUTING_READER_V1, ROLE_RECRUITMENT_READER_V1, ROLE_TRAINING_READER_V1, ROLE_FOOTBALL_OPERATIONS_READER_V1.
Workspace CLB_POLICE_TERO / SEA_2026_27, no cross-club membership, no admin/service role. Visible data: authorized canonical30-player/17-match baseline and truthful empty internal surfaces. No system ingestion access.
Recommendation: personal Founder DEV account (reuse an existing confirmed personal identity if present), read-only first. Exact Auth UUID/email and new membership ID must be separately approved; no mutation now. Revoking membership blocks new application/RLS access, but provider access-token revocation semantics require session revocation/expiry, not a promise that user deletion instantly invalidates JWTs.

## Exact read-only smoke
/login → select/revalidate Club+Season → / (existing Squad home, not a new dashboard) → Squad → first canonical Player Profile → factual unranked Squad Depth → /tactics empty state → Calendar → Fixtures → /matches/MCH_ENG008_001 → Opponent Intelligence empty report/knowledge → /training empty sessions/operations → /scouting discovery → select two canonical players for nonpersistent comparison → Recruitment empty pipeline.
Also Competitions coverage, reload, direct deep link, logout/anonymous denial, desktop/mobile, no body overflow/unexpected errors. No persistent writes to populate screens.

## Separately gated write acceptance
Minimum new-migration proof: at most one disposable Master Tactic and one fixture plan on MCH_ENG008_001, using eligible PLY_000001 only, with associated mandatory phases/boards. Confirm current save, stale master, stale plan and stale initial snapshot source; one request/draft retention; canonical fingerprint unchanged. Exact generated parent UUIDs and temporary editor membership assignments must be recorded in a separate approval before creation.
Existing ENG015–018 write semantics have prior hosted evidence; do not recreate all domain data automatically. Candidate browser save/reload and stale-draft behavior across those modules has local evidence. Any additional full write playtest must specify its exact bounded rows and roles and receive approval.
Cleanup: guarded exact-identifier transaction removing only approved synthetic parents/children and temporary assignments, no broad deletes; recheck baseline0 and protected hashes. No password resets implicit.

## Recovery plans
1. DB: separately approved guarded rollback file outside migrations reverses only three error messages to23505. No data deletion; coordinate ledger evidence without rewriting history.
2. Deploy: redeploy recorded previous working SHA on the same validation service; no production/resource deletion.
3. Environment: restore captured prior encrypted config values/settings through authorized provider UI; never copy secrets to repository. Redeploy only if required and approved.
4. Founder: revoke exact temporary roles/membership and sessions; keep unrelated identity/access untouched. No password restoration or user deletion.
Production isolated backup/restore gate remains UNRESOLVED. None of these is production recovery proof.

## Baseline and approval status
Preserve30 Players/30 positions/2 unknown/17 Matches; ENG008 hash 9e94b648a0b5f110b45b7ac3db17d9cc102517a35eaf7d81e2ea99e4e1e46607; ENG013103/102/1; ENG014 seven empty; ENG015–018 clean internal/journal baselines; empty Master Tactics/Fixture Plans/Squad Depth. Hosted ledger remains20 until approved correction21.
Expected incremental cost $0 within existing Free limits; stop on any charge/upgrade. No production action.
Cloudflare-wide TypeScript: NON-BLOCKING for this proposed Node path. next.config.mjs explicitly selects tsconfig.conventional.json; both successful Next builds and conventional TypeScript gate use it; no worker/D1 runtime is started. This does not assert Cloudflare deployment compatibility.
Provider proposal is ready for review but NOT executable until Render access/autodeploy/previous-SHA configuration and Founder identity are resolved and specific actions approved. V1.0 Candidate acceptance remains NO.
