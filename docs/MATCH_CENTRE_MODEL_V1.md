# Match Centre and Fixture Tactical Plan V1 — ENG-011

Status: ENG-011 implementation and approved DEV provider validation completed on 6 September 2026. Cleanup and merge remain separately gated. See ENG_011_VALIDATION_RESULT.md.

## Baseline and manual bridge

Branch: eng-011-match-centre-fixture-plan-v1, based on approved main 5614a4995d9bf43cf64619acd015e5b65fb7d233. Local main and cached github/main matched; live publication was previously confirmed externally. SSH transport is unchanged.

Deferred ENG-AUTO-001 was preserved in local-only archival commit db9f841 on its own branch. No automation assets enter ENG-011, no automation is activated, and no API-billed engineering is used. Architecture V1 remains unchanged.

## Domain separation

Canonical Match remains the ENG-008 factual entity: Fixture and Result are states of the same Match. Match Centre loads that authorized snapshot, not a new source. Legacy fixture URLs resolve to the canonical Match before plan API operations. Fixtures and Calendar retain selection interactions and share an Open Match Centre link.

The fixture plan is one InternalData aggregate per Club + Match, scoped to the canonical season. It is not a Master Tactic, official lineup, actual participation or Match Report. No subjective real-club plan or selection is seeded.

### Copy semantics and manual planned squad

An explicit staff import copies the Master Tactic's five formations, tactical player selections and marker placements into independent boards. The source ID and exact source revision are immutable provenance. First save verifies and locks that source revision and requires an exact tactical snapshot. The UI creates that snapshot before permitting subsequent independent edits. Later edits to either aggregate never update the other.

Planned Match Squad is deliberately separate from copied tactical selections. Import always initializes planned XI and planned bench empty; no planned selection is inferred from Master Tactics, position, ability, shirt number or Squad Depth. Staff select planned players explicitly. Tactical board markers may reference any active club-season Squad member, whether or not that player has been selected for the planned match squad. The UI labels tactical players/reserves separately from planned XI/bench.

Planned XI has a maximum of 11; incomplete drafts are valid. Planned bench has no invented competition limit. A player cannot occur twice or be both planned XI and planned bench. Tactical XI/bench retain the ENG-010 editor's established validation and five-phase consistency. Unknown/inactive membership statuses fail closed.

## Normalized persistence

- project_gm_fixture_tactical_plans: stable FPL UUID, canonical Match/club/season, name, source reference/revision, optimistic revision, actor/timestamps and InternalData.
- project_gm_fixture_plan_roster: plan/player, roster_kind (PLANNED or TACTICAL), selection (XI or BENCH), order and club/season. Composite foreign keys reference both the plan and canonical Squad membership. Tactical and planned membership are independent; uniqueness applies within each kind.
- project_gm_fixture_plan_phases: five explicit phases and composite scoped foreign keys to plan and shared boards.

The existing ENG-010 boards/frames/markers/66-slot geometry are reused, not duplicated. Boards gain nullable fixture_plan_id with a composite scoped FK. Fixture phases must reference boards owned by their own plan. Guards prevent Master phases attaching fixture boards or converting Master-owned boards into fixture-owned boards. Existing Master boards retain null fixture ownership. All existing Master Tactic contracts and interaction behavior remain.

The security-invoker project_gm_fixture_plans_v1 view assembles the application read model including five shared TacticalBoard contracts. The adapter validates scope, revision, formations, markers and geometry before returning it.

## Atomic save and concurrency

project_gm_save_fixture_plan(text,text,text,jsonb) is the single write boundary. A transaction advisory lock per Club + Match serializes first saves and revisions. A unique Club + Match constraint prevents duplicates. Updates lock the scoped row and reject a stale expected revision; each successful update increments exactly once.

Validation covers permissions, Match/season/club, source provenance, active Squad membership, planned selection, five phases and complete nonduplicate tactical markers. Roster/phase/board replacement is atomic: rejected writes leave all existing data intact. Actor and audit times come from the authenticated database context, never the client.

No end-user delete endpoint exists. Plan deletion under a separately approved administrative procedure cascades only its roster, phases and fixture-owned boards/frames/markers. Source Master Tactic deletion is restricted while provenance references it. Code rollback never restores data.

## Application and UI

MatchCentre / shared TacticsView -> same-origin /api/match-plan -> FixturePlansService -> FixturePlansRepository -> database adapter -> PostgreSQL. Server session verification and authorization precede access. UI sees no SQL/provider row types or privileged credentials.

Draft edits remain in memory, never localStorage. Save persists the tactical and planned selection state together; failed saves retain drafts. Cancel restores the last saved selection/shape without writing. The planned squad list is expandable to keep the board accessible on mobile. Empty, denied, unavailable and conflict states are explicit. No automatic static fallback is used for internal plans.

## Verification and limits

Local suites cover domain/application/adapter contracts, real in-memory PostgreSQL migration and RLS, exact save/reload, atomic rejection, snapshot independence, baseline equality and rollback. Synthetic browser fixtures exercise the real shared editor at 1440px and 390px. Separately approved live validation now proves real Supabase Auth, PostgREST and application/browser persistence; see the validation result for evidence and retained disposable state.

Local SQL test assertions preserve 30 players, 30 position records, two unknown positions, 17 Matches, depth 0/0 and the ENG-008 snapshot. Saved provider-export parity is a reference, not a fresh provider read.

Migration: supabase/migrations/20260906044555_eng011_fixture_plans.sql.
Rollback: supabase/rollback/20260906044555_eng011_fixture_plans.rollback.sql.
See FIXTURE_TACTICAL_PLAN_AUTHORIZATION_ENG_011.md for the exact provider gate.

Deferred: actual lineups, events, reports, statistics, ingestion, opponents, predictions/recommendations, training, scouting, production and ENG-012.

## Final local gate — 6 September 2026

- Vinext production build: PASS (native Windows vinext.cmd build).
- Conventional Next.js production build: PASS (Next 16.2.6, --webpack).
- TypeScript: PASS, tsconfig.conventional.json --noEmit.
- Repository ESLint: PASS, zero errors/warnings. Only generated ENG-011 browser dependency cache is newly excluded, matching the existing ENG-010 exclusion; no product lint rule is disabled.
- Node: 55/55 PASS, including eight ENG-011 tests and all 47 ENG-006–010/application/UI regressions.
- Python: 3/3 PASS using the bundled interpreter; no provider operation.
- Local PostgreSQL: 2/2 PASS (ENG-010 and ENG-011), including transactional rejection, source revision validation, shared-board isolation, canonical equality and local rollback.
- Browser: 2/2 PASS (ENG-010 and ENG-011) at 1440px/390px. Fixtures and Calendar open the same Match Centre; planned squad, shape/placement, save/reload/revise/cancel, reader-disabled controls and source import work. No body overflow or console/page errors in final runs. Screenshots inspected.
- ENG-006 and ENG-008 saved provider-export parity: PASS, 30 players and 17 Matches/18 participants. This is not a fresh hosted read.
- Canonical source/seed files, locked architecture and hosting metadata: unchanged. Local SQL asserts 30 players, 30 positions, two unknowns, 17 Matches and depth zero; ENG-008 SHA-256 remains 9e94b648a0b5f110b45b7ac3db17d9cc102517a35eaf7d81e2ea99e4e1e46607.
- Credential-pattern scan: zero findings in changed/new files and 39 generated client JavaScript files. Actual privileged environment values were not inspected and were excluded from build/test child environments. Pattern scanning is not a guarantee against every possible secret format.

The first cold browser harness run recorded a Vite Outdated Optimize Dep error; warmed-cache reruns passed with the error assertion intact. The initial full lint picked up generated browser dependencies; the narrowly scoped cache exclusion fixed this without relaxing source lint. All final commands exited successfully. No hosted migration, provider SQL, credential reset, role assignment, cleanup, deployment or spending occurred.

The above is the historical pre-provider gate. Subsequent approved provider execution and final results are recorded in ENG_011_VALIDATION_RESULT.md. No merge is authorized.
