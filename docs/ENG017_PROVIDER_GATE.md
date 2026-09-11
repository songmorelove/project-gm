# ENG-017 Training / Football Operations V1 — Provider Action Gate

Status: Historical pre-provider proposal. Founder subsequently approved both scopes and narrow Auth resets; hosted validation/cleanup completed. See ENG017_FINAL_VALIDATION.md. The proposal below is retained as approval lineage, not fresh authorization to rerun.
Branch: eng-017-training-football-operations-v1.
Baseline HEAD: 47a6a647e2762c41c78f2b6f3d0401d6236e321f.
Local closeout: 2026-09-12 Asia/Bangkok. No commit, merge, deployment or ENG-018.

## Target

project-gm-validation; fkfzuvuiqlvioamcnyqe; Singapore / Free / non-production.
No new service, database, subscription or hosting resource.

## Database

Forward: supabase/migrations/20260911090415_eng017_training_football_operations.sql.
SHA256: 0a0ed727ad6185a4c15bad7ad65e8ad369bc31828cbe42b5be7014c4afe1332b.
CLI-generated version, LF policy. Eighteen approved forward migrations remain immutable; this is the sole pending nineteenth version.

Four new tables:

- project_gm_training_sessions
- project_gm_training_session_blocks
- project_gm_training_participation
- project_gm_football_operations_events

Functions:

- project_gm_validate_training(text,jsonb): non-public invoker validation helper.
- project_gm_save_training_record(text,text,jsonb): authenticated, explicitly club-authorized, atomic write RPC.
- project_gm_training_context(text,text): authenticated, explicitly club-authorized read RPC; independently filters training versus operations permission.

View: project_gm_training_sessions_v1, security_invoker=true; reconstructs ordered child records without duplicating authoritative arrays.
No new triggers. Scope, reference eligibility, revision and validation are enforced by the RPC; ordinary users receive no table DML privileges.
Four primary keys, two unique constraints, eleven foreign keys, thirteen checks; nine explicit secondary indexes (plus constraint indexes). Constraints cover parent scope, member scope, ordinal uniqueness, participation states, bounded content/revisions and InternalData classification.
Secondary indexes: gm17_session_scope/season/match/author, gm17_participation_member, gm17_ops_scope/season/match/author.
Parent deletion cascades only to its blocks and participation. Canonical references have no cascading deletion from this capability.

## Domain and planner

Calendar owns Training Planner. Canonical Match, Training Session and Football Operations Event are distinct agenda items; canonical Matches are not copied or seeded. Weekly Monday–Sunday projection deduplicates Match IDs.
An explicitly linked Match with a known date permits MD-n / MD / MD+n labels. Unlinked sessions are valid. Times are explicitly Asia/Bangkok local schedule times; V1 events are single-date with optional same-day end time.

Session: owner Club/Season, date/start/end, title, location, type, objective, planned intensity, notes, optional canonical Match, status, reference metadata, revision and database author/time.
PLANNED / CONFIRMED / COMPLETED / CANCELLED are explicit staff states; completed-session source selection cannot silently change.
Types: TRAINING, RECOVERY, MATCH_PREP, SET_PIECE, TACTICAL, TECHNICAL, PHYSICAL, VIDEO_MEETING, OTHER.

Blocks: ordered title, type, optional minutes, objective, coaching note, optional existing five-phase code. Array order becomes database ordinal. Up to 30 blocks; known block minutes cannot exceed known scheduled duration. No drill library or new Tactical Board.

Participation: current canonical Squad member IDs, independent planned/actual FULL / MODIFIED / RECOVERY / ABSENT / NOT_SELECTED / UNKNOWN, and non-medical notes. Duplicate/foreign/ineligible players rejected. No injury inference, availability module, diagnosis or canonical status update.

Operations: TEAM_MEETING, VIDEO_MEETING, MATCHDAY_MEETING, RECOVERY, TRAVEL, MEDIA, REST, OTHER. Schedule only: no bookings, spending, HR or ERP.

## Integration and reference semantics

Existing Calendar includes training/operations links and readable agenda items; its Match cards remain canonical. Calendar only fetches the new endpoint when server-derived permissions permit it. Direct /training also supports users with only the new domain permission.
Match Centre links to /training?match=...; Player Profile links to participation history. Session/operation deep links select only records in the server-returned workspace.

MASTER_TACTIC / FIXTURE_PLAN / OPPONENT_REPORT references require source-domain read permission, same Club/Season, and (for fixture records) matching canonical Match. Source rows are share-locked and the requested revision checked when attaching.
Saved metadata includes kind, stable ID, revision, title and capture time. It does NOT copy source content or geometry. Existing shared-board editors remain the authorized destination. A training reader can see metadata intentionally retained in the session, not automatically read the source domain.
Unchanged references retain their original snapshot on subsequent saves; source edits never update it. A completed session cannot change Match/reference provenance. No claim that opening a source shows its historical board: the link opens its current authorized record.

## Authorization and PT409

Permissions: training:read, training:write, football_operations:read, football_operations:write.
Roles: ROLE_TRAINING_READER_V1, ROLE_TRAINING_EDITOR_V1, ROLE_FOOTBALL_OPERATIONS_READER_V1, ROLE_FOOTBALL_OPERATIONS_EDITOR_V1.
Migration seeds exactly four permissions, four roles, six role-permission mappings; ZERO users, assignments or domain rows.
Four SELECT RLS policies use project_gm_has_club_permission. PUBLIC/anon table/view/function access revoked. Authenticated SELECT only on four tables and view; EXECUTE only on the two public RPCs. No direct insert/update/delete grant.
RPC security-definer use is deliberate for atomic child replacement and narrowly projected canonical/reference context, with auth.uid(), live membership permission, explicit scope checks and empty search_path. No service-secret requirement for ordinary reads/writes.
HTTP boundary uses verified Supabase identity, server-revalidated Club/Season, HttpOnly active-context preference, rendered-workspace old-tab guard, origin check and no-store responses. Cookie preference is not authorization.
Record row lock + expected revision reject stale updates. Source-revision and completed-provenance conflicts use PT409. HTTP409 maps to one bounded request, retained draft and explicit reload; no retries, 40001 or silent overwrite. All children and parent commit or fail together.

## Proposed synthetic provider validation — NOT YET AUTHORIZED

Core bounded rows, all named SYNTHETIC ENG017 DEV and classified InternalData:

- Session A: linked to MCH_ENG008_001; three blocks; participation PLY_000001 and PLY_000002.
- Session B: unlinked; three blocks; participation PLY_000003 and PLY_000004.
- One TRAVEL operations event, linked to MCH_ENG008_001.
- Owner CLB_POLICE_TERO, season SEA_2026_27. Dates/times are disposable test scheduling, not claims about actual club activity. Database-generated UUIDs captured on creation; revise these records rather than creating additional ones.

Core temporary assignments:

- MEM_ENG007_A_POLICE_TERO: ROLE_TRAINING_READER_V1 and ROLE_FOOTBALL_OPERATIONS_READER_V1.
- MEM_ENG008_A_POLICE_TERO: ROLE_TRAINING_EDITOR_V1 and ROLE_FOOTBALL_OPERATIONS_EDITOR_V1.

Separate, explicit dependent-fixture approval requested for POSITIVE HOSTED reference validation because the approved source baseline is empty:

- At most one disposable Master Tactic, one Fixture Tactical Plan for MCH_ENG008_001, and one empty-evidence Opponent Report for that Match.
- Reuse existing source-domain RPCs. Master/fixture templates have empty XI/bench, five phases each, up to ten shared boards/ten frames/110 empty player-marker slots total. No Opponent Knowledge row, public assessment, new geometry catalogue, or real match judgement.
- Temporarily assign ROLE_TACTICS_EDITOR_V1, ROLE_MATCH_PREP_EDITOR_V1 and ROLE_OPPONENT_EDITOR_V1 to MEM_ENG008_A_POLICE_TERO solely to create/edit these source fixtures. Seven total temporary assignments if this separate scope is approved.
- Without this extra approval, no dependent records/roles will be created; positive reference persistence is locally proven but hosted positive reference validation will remain pending.

Use existing three synthetic identities only; no new Auth users. If fresh credentials are necessary, seek narrowly scoped password-only admin-reset approval, with passwords/tokens transient server memory only. This gate does not itself authorize resets.
Validate reader/editor, no membership, cross-club, anonymous, old tab, invalid/repeated participant, block reorder, all statuses, exact reload, atomic failures, source independence and prompt PT409; desktop/mobile and all canonical baselines.
Request exact-ID cleanup approval for only the created rows/children and temporary assignments after validation. Do not infer deletion or rollback approval from migration approval.

## ENG-006–016 effects

No Player/position/Match/competition/source fact mutation, ingestion, paid API, photo import or identity reconciliation. Players 30, positions 30, unknown 2, Matches 17; ENG-008 frozen SHA256 9e94b648a0b5f110b45b7ac3db17d9cc102517a35eaf7d81e2ea99e4e1e46607.
ENG-013 remains 103 observations / 102 resolved / 1 unresolved; Mahasarakham CC unresolved. ENG-014 seven foundation tables empty. Squad Depth, Master Tactics, Fixture Plans, ENG-015 and ENG-016 internal rows remain empty before approval; geometry catalogue 66.
Published application behavior retained; no historical migration modifications. Permission catalogue additions do not grant existing members new access.

## Rollback / cost / impact

supabase/rollback/20260911090415_eng017_training_football_operations.rollback.sql is outside discovery.
Refuses retained rows, assignments or unexpected permission dependencies. Removes only ENG017 functions/view/tables/catalogue, no broad CASCADE. Separate explicit approval required; never automatically run it.
Expected incremental cost $0 within existing Free DEV project; no resource provisioning or production spending. No production impact or deployment authorized.

## Local evidence and stop

See ENG017_LOCAL_VALIDATION.md for final command results and precise local/hosted distinction.
The implementation is intentionally uncommitted pending authorized hosted validation.
Request Founder approval for the exact forward migration and the explicitly chosen synthetic scopes above. Do not apply before approval.
