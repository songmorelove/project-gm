# ENG-016 Scouting / Recruitment V1 — local provider gate

Date: 2026-09-11. Branch: eng-016-scouting-recruitment-v1.
Baseline: 727e76237ead9f729fff0e75f47bbfdcb8d13f75.
Historical pre-provider proposal: subsequently approved, applied externally with the exact version, validated live and cleaned up. See ENG016_FINAL_VALIDATION.md for current completion evidence. The original proposal below is retained for scope/approval lineage; its pending-action descriptions are historical, not instructions to repeat execution.

## Domain and ownership

Canonical Player is not a scouting observation, report, watchlist entry or recruitment case. Every internal record references an existing stable Player ID and belongs to the analyzing Club + Season. The player's public Club does not become an authorized workspace. Canonical Player facts, positions, Squad membership, Matches, public evidence and opponent intelligence are never updated by these commands.

Four independent records:
- Watchlist: one per owner/season/player, monitoring reason, priority, target role/Squad need, next review date, staff notes; WATCHING / SCOUTING / SHORTLISTED / ON HOLD / CLOSED. Closing retains the record; V1 permits reopening via an explicit save.
- Observation: dated, typed internal note, optional permitted HTTP(S) source reference and canonical Match ID, confidence. Explicitly unverified internal observation, never automatically promoted to Public/Verified Fact. Multiple observations per player.
- Report: reviewed observation ID/revision references and database-captured evidence snapshots; strengths, weaknesses/risks, role fit, development projection, recommendation, confidence, optional ratings. Multiple reports per player. No automatic overall score.
- Recruitment case: one per owner/season/player; priority, reason, target role, next action/date, decision, report snapshots and append-only stage transitions (stage, revision, database time, authenticated author).

Pipeline begins IDENTIFIED. Forward steps are MONITORING, SCOUTING, SHORTLISTED, PRIORITY, CONTACT, NEGOTIATION, AGREED. A nonterminal case may instead be REJECTED/CLOSED; AGREED/REJECTED may close; CLOSED cannot reopen. AGREED is departmental handoff only, not a transfer, contract, payment or canonical Squad change. Terminal decisions require a reason.

## Evidence and assessments

Report save verifies every selected observation belongs to the same analyzing Club, Season and Player, locks the referenced row, verifies its revision and copies its complete internal snapshot. Case save does the same for selected reports. Source edits do not change saved snapshots. Explicitly saving a revised report/case revalidates its references and captures snapshots for the new revision; stale evidence must be reviewed again, not silently refreshed.

A case reader may read evidence snapshots intentionally shared into that case, even without current scouting-read permission. Linking evidence requires scouting-read plus the case's recruitment read/write permissions. This is deliberate department handoff, not a cross-workspace disclosure. No live access to another workspace is granted.

Technical / Tactical / Physical / Mental-behavioral / Fit ratings use labelled internal 1–5 anchors, or null/Not observed. A rated aspect requires reviewed evidence; no averaging, automatic percentages or inferred performance. Empty assessments with INSUFFICIENT EVIDENCE are valid. Unknown facts remain null/Unknown. Duplicate references, malformed nested fields, dangling evidence, invalid dates/ratings and nonexistent Players are rejected. Content, evidence counts, snapshot size and revisions are bounded.

## Application and UI

Provider-neutral contracts/service + authenticated database adapter; native fetch, user JWT plus publishable key, no server-secret requirement. Active Club/Season is server-revalidated; the existing rendered-workspace guard rejects old-tab commands after switching context. Cookie preference is not authorization. Origin checked on POST; no-store responses; safe generic error payloads.

New /scouting route: Home, Discovery, Watchlist/Shortlist, Player view, observation/report editors, comparison, recruitment pipeline. Existing Player Profile and Squad Depth provide small links. No unrelated redesign.
Discovery projects existing canonical identity, DOB, nationality, foot and factual position/status only; maximum 100, loaded/total explicitly displayed. Current Club is not projected and remains explicitly Unknown; full league coverage is not claimed. No salary, photos, transfer values or licensed performance data.
Comparison allows up to three distinct known Players and separates public facts from internal report assessments. No overall score. Scope is V1 canonical coverage, not unlicensed external search.
Saved evidence details and stage history are inspectable. Draft remains in memory until save succeeds; conflict retains it. Read-only roles have no Save controls.

## Database proposal

Target: project-gm-validation / fkfzuvuiqlvioamcnyqe / Singapore / Free / non-production.
Forward: supabase/migrations/20260910151204_eng016_scouting_recruitment.sql.
Exactly one pending migration following 17 approved versions. Local Supabase CLI generated the filename. No historical SQL or LF checkout policy changed.

Four new tables:
- project_gm_scouting_watchlist
- project_gm_scouting_observations
- project_gm_scouting_reports
- project_gm_recruitment_cases

Each: UUID PK, Club/Season/Player/auth-author FKs, immutable owner/identity/created time, revision 1–1000, structured validated JSON content, internal provenance/history, InternalData-only classification, database timestamps.
Watchlist/case unique(owner_club_id,season_id,player_id).
Four guard triggers validate Club/Season and typed content; update revision must increase exactly one.
Indexes: 16 explicit lookup/FK indexes + 4 PK + 2 unique indexes (22 total). No views.
Four functions:
- project_gm_validate_scouting(text,jsonb): invoker validation helper, not exposed.
- project_gm_guard_scouting(): invoker trigger helper, not exposed.
- project_gm_scouting_context(text,text): authenticated security-definer scoped projection.
- project_gm_save_scouting_record(text,text,jsonb): authenticated security-definer atomic command.
All functions have empty search_path; dynamic table identifiers come only from a closed four-kind allowlist.

RLS: enabled on all four tables, four authenticated SELECT policies, owner-club permission checks.
No authenticated direct INSERT/UPDATE/DELETE grant; no anon/PUBLIC access. Only the two scoped RPCs executable by authenticated. Helpers revoked. Existing grants/policies unchanged.

Catalogue seed only: four roles ROLE_SCOUTING_READER_V1, ROLE_SCOUTING_EDITOR_V1, ROLE_RECRUITMENT_READER_V1, ROLE_RECRUITMENT_EDITOR_V1; four permissions scouting:read/write and recruitment:read/write; six mappings (reader=read, editor=read+write).
14 catalogue rows. ZERO assignments, ZERO internal records, ZERO Player/public fact seeds.

## Revision and retry semantics

Creation expects null ID/revision; updates exact ID/revision. Scope/player/kind advisory lock, row update lock, referenced-evidence share locks, atomic transaction. Duplicate unique create, stale own revision and stale evidence revision return PT409; no 40001 business conflict. No partial save on rejection. HTTP409 maps to existing application conflict and draft retained. Native fetch makes one request, AbortSignal bounds server-to-provider call at 15 seconds, no application retry loop. Hosted PostgREST timing remains a post-approval validation requirement.

## Proposed synthetic DEV validation — not executed

Use existing synthetic identities only:
- MEM_ENG007_A_POLICE_TERO: temporary SCOUTING_READER and RECRUITMENT_READER.
- MEM_ENG008_A_POLICE_TERO: temporary SCOUTING_EDITOR and RECRUITMENT_EDITOR.
Four assignments total; no changes to baseline Squad Reader grants or membership.
Existing no-membership synthetic user receives no assignment.

At most 2 watchlist entries, 2 observations, 2 reports and 1 recruitment case, all explicitly labelled ENG016 DISPOSABLE SYNTHETIC DEV / InternalData. Reference existing PLY_000001 / PLY_000002; third existing Player may be compared without storing another record. No genuine evaluation of those players is asserted. No new Auth users, public Clubs, canonical Players, fixtures or provider resources.

Prove real Auth → HttpOnly session → authorized workspace → adapter → RPC → UI; reader read/no write, editor persistence/reload, unknown partial report, snapshot independence, stage/history, one-per-player uniqueness, stale own/evidence conflict single bounded request, invalid atomic rejection, no-membership/anonymous/cross-club denial, old-tab guard, desktop/mobile comparison/navigation, no overflow/errors/secrets. Recheck all existing hashes and ledger.

Fresh credentials are NOT assumed available. If needed, request separately scoped password-only reset approval for the three existing synthetic users using the established secure server-side Auth Admin channel; no credentials in logs/files/browser source. No reset in this local phase.
Cleanup is separately approval-gated: record exact synthetic IDs and four assignments, do not delete them without approval. Schema rollback is not validation cleanup.

## Rollback

supabase/rollback/20260910151204_eng016_scouting_recruitment.rollback.sql.
Excluded from forward discovery. Transaction aborts if any of four tables contains data, any new role is assigned, or unexpected permission dependencies exist. Removes only ENG016 functions/tables/triggers/indexes and four roles/four permissions/six mappings. No CASCADE, no deletion of operational/canonical rows. Dependency failures abort. Not authorized for execution.

## Baseline / security / cost

Read-only hosted verification on 2026-09-11: 17 aligned versions; no ENG016 tables/roles. All 48 protected table fingerprints unchanged from validation/eng015-final-provider.json; identity/membership/assignment fingerprints unchanged. Players30, positions30, unknown2, Matches17, formation66, ENG013103/102/1, ENG014 foundation empty, opponent knowledge/reports0/0.
Local full-chain and prior regression tests preserve frozen ENG008 SHA256 9e94b648a0b5f110b45b7ac3db17d9cc102517a35eaf7d81e2ea99e4e1e46607.
No provider writes, Auth changes, ingestion, paid access, infrastructure or production action. Expected incremental validation charge $0 within existing Free resources; no paid activation authorized. ENG005 production release gates remain unchanged.

## Validation evidence

See ENG016_LOCAL_VALIDATION.md for completed commands/results. Local browser uses synthetic intercepted transport, not live Supabase; local PostgreSQL independently validates actual migration/RPC/RLS behavior. Hosted end-to-end approval remains mandatory. Implementation remains uncommitted until ticket workflow permits completion after provider validation.
