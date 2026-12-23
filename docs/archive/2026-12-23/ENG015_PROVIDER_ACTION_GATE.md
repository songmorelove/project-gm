# ENG015 Opponent Intelligence V1 — LOCAL provider action gate

Status: LOCAL implementation; no provider write authorized or performed. Branch eng-015-opponent-intelligence-v1, based on published main 6ee7c94e19dd02035e7240335235f32caa25aae1. Locked architecture: Opponents persistent knowledge is distinct from Fixtures > Opponent Report.

## Target

Proposed project-gm-validation / fkfzuvuiqlvioamcnyqe / Singapore / Free / non-production only. Hosted ledger stays at the approved 15-version ENG014 baseline. One new forward migration is local-only; no repair or old migration replay is proposed.

## Database

Forward: supabase/migrations/20260909152338_eng015_opponent_intelligence.sql. The CLI-created file from initial preflight was reused, not regenerated. Rollback: supabase/rollback/20260909152338_eng015_opponent_intelligence.rollback.sql.

Two tables: project_gm_opponent_knowledge and project_gm_opponent_reports. Bounded versioned JSON content embeds evidence/conclusions, avoiding independently mutable evidence changing historical snapshots. No duplicate public Club, Player or source registry.

Four functions:
- project_gm_validate_opponent_content(jsonb,text): invoker; validates structured content and canonical subject eligibility.
- project_gm_guard_opponent_document(): invoker trigger; scope, evidence and immutable provenance guards.
- project_gm_save_opponent_document(text,text,text,text,jsonb): authenticated, permission-checked definer RPC; atomic save and server-derived snapshot.
- project_gm_opponent_context(text,text,text,text): stable authenticated, permission-checked definer RPC; bounded canonical reference projection, no opponent workspace access.

No new views. Two BEFORE INSERT/UPDATE triggers: gm15_knowledge_guard and gm15_report_guard. Five explicit supporting indexes plus five PK/UNIQUE backing indexes = ten. Constraints include owner/opponent distinct; owner/opponent uniqueness for knowledge; owner/match uniqueness for report; positive revision; InternalData category; owner-scoped knowledge provenance FK; complete-or-null snapshot provenance; canonical Club/Season/Match/domain-user FKs. No broad cascades.

Ordinary users have SELECT only on these two RLS tables, plus EXECUTE only on the two guarded entry RPCs. PUBLIC/anon have no table or RPC access. Helper EXECUTE is revoked from PUBLIC/anon/authenticated. Security-definer functions have an empty search_path, explicit auth.uid and owner permission checks, parameterized SQL, no dynamic SQL. RLS read predicates use the analyzing owner Club. Existing grants/policies are not broadened.

## Domain model / persistent knowledge

Knowledge ownership = analyzing Club + canonical opponent Club, not a fixture or season; reusable across fixtures/seasons. Every access still requires an active server-revalidated Club + Season workspace. Revision1 on initial save, expectedRevision on updates. Advisory transaction locks serialize concurrent create/update; stale revision uses SQLSTATE40001. UpdatedBy is derived from auth.uid; UpdatedAt comes from the database.

## Fixture report

Owner Club + canonical Match, with exact season/opponent scope validated against the Match. On creation, staff may select an expected knowledge revision. The RPC takes the source ID, revision and JSON snapshot from the locked server row, never trusts client-supplied snapshot provenance. Later knowledge changes do not mutate the report, and report edits do not mutate knowledge. Source provenance/snapshot cannot be replaced by an update. Report-specific evidence and conclusions remain editable through revision-checked explicit saves. No separate report approval workflow was invented.

## Evidence model

Evidence fields: local stable evidence ID, source/analyst reference, observation date, canonical Club/Player/Match subject, kind, classification, verification, confidence, note, optional HTTP(S) reference. Kinds: CanonicalReference, ManualObservation, ExternalReference, VideoReference, StructuredPerformance. Classification FACT is limited to Verified CanonicalReference; manual UI entries remain INTERNAL STAFF ASSESSMENT / Unverified. Container ownership always remains InternalData: a FACT label never publishes canonical data. Verified identity reference does not automatically verify arbitrary analyst prose; staff remain responsible for review.

Conclusions have section, category, ANALYSIS or INTERNAL STAFF ASSESSMENT, note, nonempty linked evidence IDs and optional canonical key-player role. Missing/duplicate IDs, dangling links, invalid dates/URLs or ineligible opponent Players fail validation. No AI/LLM calls or automatic conversion of notes into public facts.

## Taxonomy and future extensions

Sections: Strengths, Weaknesses, Key Players, Tactical / Match Notes, How We Can Hurt Them, What We Must Protect Against. Thirty provider-neutral categories cover build-up, progression, chance creation, crosses/cutbacks, direct play, transitions, set pieces, pressing/block, defending, turnovers/spaces/pressure resistance and player roles. They are analyst labels, not derived measurements.

Key Player roles: Key Threat, Creator, Finisher, Progression Outlet, Defensive Target, Other. A canonical opponent membership and evidence/note context are required. Local positive validation uses an existing Police Tero Player reference only in disposable in-memory content; no new football facts are persisted hosted.

StructuredPerformance evidence kind is an extension point for a separately approved licensed provider. Future minutes/starts/goals/assists/cards/ratings/events/lineups/substitutions/team or Player match-statistics need typed provenance/coverage contracts before ingestion. This V1 does not pretend free-form notes are complete event data, compute percentages, infer poor form, or classify conceded goals automatically.

## Authorization

Two permissions: opponent_intelligence:read and opponent_intelligence:write. Two roles: ROLE_OPPONENT_READER_V1 and ROLE_OPPONENT_EDITOR_V1. Three mappings: reader→read, editor→read, editor→write. Zero automatic memberships or assignments. No added match_plan/tactics permissions.

Proposed temporary DEV assignments, after approval only:
- ROLE_OPPONENT_READER_V1 → MEM_ENG007_A_POLICE_TERO.
- ROLE_OPPONENT_EDITOR_V1 → MEM_ENG008_A_POLICE_TERO.
- Existing ROLE_MATCH_PREP_READER_V1 → MEM_ENG008_A_POLICE_TERO, solely to exercise Match Centre navigation during validation; no tactical write permission. Three temporary assignments total, all separately cleanup-gated.

Existing no-membership synthetic user used for denial. No new Auth users. If transient credentials are unavailable, password-only resets would need explicit approval for existing synthetic IDs add02668-0cdd-4509-b56c-ece413cd1799,31b0643c-e88d-400b-a30b-bcecdae74194,b270233f-beb8-4932-90fc-7d1776cc8805 using official in-memory Auth Admin flow; this gate does not perform them.

The HTTP boundary uses verified session + publishable key/user JWT; no service-role requirement. Same-origin writes and X-Project-GM-Workspace checks reject old-tab Club/Season mismatches. Opponent ID is not an authorized workspace selection.

## Exact proposed synthetic provider validation

Analyzing Club CLB_POLICE_TERO, season SEA_2026_27; target CLB_ENG008_001 (Muang Loei United); fixture MCH_ENG008_001. Verify exact live identifiers and no pre-existing ENG015 records before write. Maximum one disposable knowledge row and one disposable fixture report row, server-generated UUIDs captured immediately. No additional rows by repeated save.

Knowledge content: exactly one evidence object E_ENG015_DEV_001, ManualObservation / INTERNAL STAFF ASSESSMENT / Unverified / confidence Unknown, source 'ENG015 disposable synthetic DEV validation', subject target Club, observation date actual validation date, note explicitly 'Synthetic test only; not a football claim', reference null. Two linked ANALYSIS conclusions A_ENG015_DEV_STRENGTH and A_ENG015_DEV_WEAKNESS, category other, each text explicitly synthetic test only; no Player ID.

Create blank knowledge revision1, update that row with this content revision2. Create one blank report revision1 OR create with knowledge revision2 snapshot (do not create a second report to run both); test blank creation locally and snapshot creation hosted. Report contains cloned one evidence/two analysis objects plus immutable source snapshot of the same bounded content. Update knowledge/report independently, verify exact reload, stale-save and invalid references denied with no partial data. No public fact or subjective real-club judgment seed. No target Player roster is verified currently, so positive key-player classification is local-only; hosted validation must reject invalid Player IDs and leave Key Players Unknown rather than invent a membership.

Additional denial checks: reader write, no-membership read/write, forged owner/opponent/match/season, anonymous, old-tab save. Live authenticated/browser validation remains required after approval. Synthetic rows and temporary assignments must be inventoried for separately approved narrow cleanup; no automatic hosted deletion or rollback.

## Match Centre / UI integration

Fixtures/Calendar retain existing Match Centre navigation; Match Centre adds Opponent Report link. /opponents?match=... opens fixture report; /opponents?opponent=... opens persistent knowledge. Public canonical opponent context never switches owner workspace. Links return to Match Centre/Tactical Preparation. Desktop/mobile editor shows coverage/Unknown states, structured manual observations, evidence-linked analysis, revision/save/read-only/error states, and canonical public squad snapshot context where available. No broad redesign or automatic report prose. Tactical Board diagrams are not necessary for this V1; no new engine or Master Tactic ownership coupling. Future diagram attachments must reuse the shared board model through an explicitly scoped additive ticket.

## ENG006-014 effects

No existing canonical rows, schemas or policy definitions modified by migration. Existing Player30/position30/unknown2/Match17 and frozen ENG008 snapshot remain. ENG013103/102/1 and Mahasarakham unresolved remain. Seven ENG014 foundation tables stay empty. Local discovery tests are updated for baseline15 + future ENG015=16, not falsely claiming hosted ENG015 applied. Prior compatibility tests remain, including public Club != authorized workspace, old-tab scope guard, Master Tactics and Fixture Plans.

## Rollback / cost / production

Guarded rollback outside discovery refuses retained knowledge/reports, temporary assignments or unexpected role-capability dependencies. Drops only ENG015 functions/tables then exact catalogue entries; no CASCADE, no public football/Auth data deletion. Unknown dependencies abort transaction. Tested only in isolated local PostgreSQL. Hosted rollback and cleanup require separate approval.

Expected incremental schema-only DEV cost: $0 within existing Free plan; no paid activation, ingestion, external AI/API or infrastructure. Future usage remains subject to provider quotas. Production impact: none; no production deployment/provisioning authorized.

## Validation status

See ENG015_LOCAL_VALIDATION.md for exact commands/results and limitations. No provider action has been executed. Request explicit Founder approval for this migration and narrowly listed temporary synthetic validation before proceeding.
