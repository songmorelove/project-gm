# Fixture Tactical Plan authorization and provider gate — ENG-011

Status: Product Owner approved the exact migration and bounded validation; executed once on 6 September 2026. This document preserves the approved gate specification. See ENG_011_VALIDATION_RESULT.md for execution evidence. Cleanup/merge are not authorized.

## Least privilege

Supabase Auth and the existing HttpOnly session boundary remain unchanged. The application derives club/action permissions from ENG-007, never client role assertions. Ordinary database reads/writes use publishable apikey plus verified user JWT, never a service-role credential.

ROLE_MATCH_PREP_READER_V1: squad:read, fixtures:read, tactics:read, match_plan:read.

ROLE_MATCH_PREP_EDITOR_V1: the same four actions plus match_plan:write. It does NOT receive tactics:write. Master editing remains a separate explicitly assigned role.

Three new tables have authenticated SELECT policies; direct INSERT/UPDATE/DELETE grants are revoked. The view is security-invoker. Shared-board SELECT policies distinguish null Master ownership (tactics:read) from fixture ownership (match_plan:read); child rows inherit visible-board access. Master-only users cannot read fixture boards by querying shared tables directly.

The bounded SECURITY DEFINER save RPC follows the established ENG-010 write pattern: empty search_path, explicit auth.uid(), four permissions, exact Match scope and validation. PUBLIC/anon execution is revoked; authenticated receives EXECUTE only. Source imports additionally require tactics:read. Trigger helpers are SECURITY INVOKER and are not directly executable by public/anon/authenticated.

API writes require matching Origin, existing session, bounded payload, no-store responses, generic failures and explicit 409 conflicts. No provider errors or credentials are serialized to clients.

## Provider Action Gate

### Target

Existing non-production project-gm-validation, ref fkfzuvuiqlvioamcnyqe, Singapore / Free. No new project, resource or plan.

### Exact migration

supabase/migrations/20260906044555_eng011_fixture_plans.sql

Generated locally with Supabase CLI 2.81.3 migration new. CLI 2.116.0 could not initialize its local config directory in this sandbox; the supported older CLI generated the file without provider access. No migration was applied.

### Database change inventory

New tables: project_gm_fixture_tactical_plans, project_gm_fixture_plan_roster, project_gm_fixture_plan_phases.

Changed tables: project_gm_tactical_boards (nullable fixture ownership, composite FK/unique/index, guard, read policy); project_gm_tactic_phases (ownership guard only); project_gm_tactical_board_frames and project_gm_tactical_board_objects (read policies only). Catalogue tables receive only the rows listed below.

View: project_gm_fixture_plans_v1 (security_invoker).

Functions: project_gm_save_fixture_plan(text,text,text,jsonb); project_gm_eng011_board_owner_guard(); project_gm_eng011_match_scope_guard(). Three triggers enforce board ownership on Master phases/boards and canonical Match scope on plans.

Constraints/indexes: stable PKs; unique Club+Match; scoped plan identity; source Master FK and paired positive source revision; positive revision; InternalData/name checks; roster-kind/selection/order checks; unique player within roster kind and unique selection order; composite Squad-membership and plan FKs; five-phase check; unique board link; scoped board ownership FK; supporting Match, source, roster-player and fixture-board indexes. Deleting canonical/source facts is not part of this migration.

Policies: three new SELECT policies (fixture plans, roster, phases); three replaced SELECT policies (shared boards, frames, objects). Existing ENG-006–009 policies and Master Tactics/roster/phase policies are otherwise unchanged.

Grants: authenticated SELECT on the three tables/view and EXECUTE on the save RPC. No ordinary direct mutation grant. PUBLIC/anon access revoked. Existing shared table grants remain SELECT only.

### Seed

Exactly 13 new catalogue rows: 2 roles + 2 permissions + 9 role-permission mappings (conflict-safe).

Zero new formation geometry. Existing 66 slots retained.
Zero plans, rosters, phases, boards, planned selections, Auth users or assignments seeded.
Zero subjective real-club match-preparation judgements.

### Proposed synthetic validation and auth gate

Use the existing Police Tero memberships MEM_ENG007_A_POLICE_TERO and MEM_ENG008_A_POLICE_TERO after read-only identity verification; no new users or memberships.

- Temporarily assign Match Prep Reader to MEM_ENG007_A_POLICE_TERO.
- Temporarily assign Match Prep Editor to MEM_ENG008_A_POLICE_TERO.
- For the independent source-edit proof only, temporarily assign ROLE_TACTICS_EDITOR_V1 to MEM_ENG007_A_POLICE_TERO. This does not give the Match Prep Editor Master-write permission. The first identity remains read-only for fixture plans.
- Retain the existing no-membership synthetic identity for denial tests.

Create at most one labelled disposable synthetic Master Tactic and two labelled disposable Fixture Plans (blank and source-copy paths), with small explicit synthetic tactical/planned selections. Test persistence, all phases, update/reload, stale/invalid/duplicate rejection, reader/editor permissions, cross-club/anonymous/no-membership denial, application/session/adapter, browser desktop/mobile and canonical hashes. Do not infer or seed a real match squad.

Prior temporary passwords were intentionally transient; do not recover them. If fresh auth is needed, approval must include official server-side auth.admin.updateUserById password reset ONLY for the three existing synthetic identities: add02668-0cdd-4509-b56c-ece413cd1799, 31b0643c-e88d-400b-a30b-bcecdae74194, b270233f-beb8-4932-90fc-7d1776cc8805, after verifying their membership mapping. Use the existing secure local secret injection only. Generate passwords in isolated process memory; never log, persist or send them in command arguments. No email/identity/membership mutation. Never rerun the ENG-010 authenticated reset harness.

Tokens pass transiently through Supabase Auth -> existing POST /api/auth/session -> HttpOnly cookie -> server adapter. Clear references and close ephemeral sessions afterward; no claim of cryptographic memory zeroization. No old-password restoration. Synthetic data and temporary roles remain for SEPARATE destructive cleanup approval.

### Earlier-ticket effects

ENG-006: no fact/membership/position writes; new selection references existing membership and canonical Player.
ENG-007: catalogue extension only; no identity/Auth changes from migration, no baseline assignment removal.
ENG-008: Match/competition facts and snapshot unchanged; new FK references.
ENG-009: no schema, data, rank or permission changes.
ENG-010: shared-board ownership/RLS/guard extensions; 66 geometry rows, Master Tactic RPC and source data unchanged. Source reads are allowed only with tactics:read.

### Rollback / reversibility

supabase/rollback/20260906044555_eng011_fixture_plans.rollback.sql removes ENG-011 plan/roster/phase data and fixture-owned shared boards/frames/markers; removes new functions/view/triggers, fixture ownership column/constraints/index, roles/assignments/mappings/permissions; restores the original three ENG-010 board policies. It preserves Master boards/tactics, 66 slots, canonical facts and Auth users.

This is destructive to any saved match preparation and future Match Prep assignments. Export wanted data first and obtain separate approval. Local in-memory rollback has been tested; hosted rollback has NOT run. Schema reversal does not recover deleted data. ENG-005 isolated recovery proof remains a Production Release Gate.

### Cost / production

Expected incremental charge: $0 within the existing Free DEV project for this bounded proof. No paid service, provisioning, recurring subscription, Render deployment or API-billed engineering. Stop if the provider proposes a charge or upgrade.

Production impact: none. No production environment touched. Existing backup/restore and Render Node-major release gates remain unchanged.

## Local gate evidence

See the final local validation section in MATCH_CENTRE_MODEL_V1.md and hosted execution evidence in ENG_011_VALIDATION_RESULT.md. No merge is authorized.
