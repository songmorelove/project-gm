# ENG-012 Provider Action Gate — APPROVED AND APPLIED

Product Owner approval received 7 September 2026. The exact approved SQL was applied once; hosted migration history version `20260907025331`, name `eng012_club_workspaces`. Four approved synthetic metadata rows and six missing temporary assignments were created once. This document preserves the approved scope below; it is not an instruction to rerun setup. Authenticated final validation is recorded separately. Cleanup is not authorized.

Target: project-gm-validation, `fkfzuvuiqlvioamcnyqe`, Singapore, Free. No production impact, deployment, infrastructure creation or paid plan change. Expected incremental provider charges: $0 within existing Free limits; no spending approved.

## Migration

Apply only `supabase/migrations/20260906184106_eng012_club_workspaces.sql` after approval.

- New/changed tables: no new tables; two metadata-read policies added to existing clubs/seasons.
- View: `project_gm_my_workspaces_v1`, security invoker.
- Functions/RPCs, constraints/indexes, roles/permissions: none added or changed.
- Policies: `project_gm_clubs_workspace_metadata_read`, `project_gm_seasons_workspace_metadata_read`; authenticated SELECT, own active membership plus active Project GM identity.
- Grants: SELECT on new view to authenticated; all view access revoked from PUBLIC/anon. No privileged credential requirement.
- Preferences: application HttpOnly cookie only; no provider preference data.
- Migration seeds: exactly 0 records; subjective real-club tactic/football facts: 0.

## Proposed disposable validation setup — approval required

Create exactly one clearly synthetic DEV club/workspace, not a real public opponent:

- Source `SRC_ENG012_DEV`: InternalData, "Disposable DEV validation metadata", `urn:project-gm:eng012:synthetic`.
- Club `CLB_ENG012_DEV`: "Synthetic DEV workspace", linked only to that source.
- Season `SEA_ENG012_DEV`: "Synthetic DEV season", 07 Sep 2026 metadata cutoff, 0 competitive matches, same InternalData source.
- Membership `MEM_ENG012_MULTI_DEV`: existing synthetic user `31b0643c-e88d-400b-a30b-bcecdae74194` → synthetic club, active.

Exactly 4 setup rows above; no new Auth or Project GM users. No player, player-position, Squad, Match, competition, depth, tactic, plan or board records created. The zero is a disposable synthetic fixture, not a claim about any real-world club.

Temporarily add at most 6 missing assignments (never duplicate an existing assignment):

| Membership | Role |
| --- | --- |
| MEM_ENG007_A_POLICE_TERO | ROLE_MATCH_PREP_READER_V1 |
| MEM_ENG008_A_POLICE_TERO | ROLE_MATCH_PREP_READER_V1 |
| MEM_ENG008_A_POLICE_TERO | ROLE_TACTICS_EDITOR_V1 |
| MEM_ENG012_MULTI_DEV | ROLE_SQUAD_READER_V1 |
| MEM_ENG012_MULTI_DEV | ROLE_MATCH_PREP_READER_V1 |
| MEM_ENG012_MULTI_DEV | ROLE_TACTICS_EDITOR_V1 |

Existing Squad Reader assignments stay unchanged. One-club user: `add02668-0cdd-4509-b56c-ece413cd1799`. Multi-club: `31b0643c-e88d-400b-a30b-bcecdae74194`. No-membership: `b270233f-beb8-4932-90fc-7d1776cc8805` (no role/membership added).

Validate all routes, labels, empty states, explicit choice/reload, tampered IDs, inaccessible public opponents and old-tab save denial. Temporarily mark only `MEM_ENG012_MULTI_DEV` inactive, prove invalidation, then restore active; no baseline membership changed. Attempt stale-context writes only; no persisted tactic/plan data planned. Local service/SQL suites retain successful-save/revision coverage from prior tickets.

Credentials: if a secure transient session is unavailable, request authorization to password-reset only the three existing synthetic UUIDs above through official server-side `auth.admin.updateUserById`. Strong random passwords/JWTs remain in isolated process memory, consumed through the existing session endpoint, never output or committed. No raw Auth SQL, new users or identity changes. Clear transient material and close ephemeral sessions afterward.

## Effects and rollback

- ENG-006: read scoping generalized; 30-player snapshot and Unknown/null/lineage unchanged.
- ENG-007: identity/membership/action model retained; active self membership adds workspace metadata access only.
- ENG-008: 17-match snapshot unchanged; no participants become workspaces; runtime labels/calendar scoped.
- ENG-009: factual/ranked separation and empty 0/0 baseline retained; saves gain rendered-scope guard.
- ENG-010: empty tactic baseline, geometry and RPC unchanged; saves gain rendered-scope guard.
- ENG-011: empty plan baseline, snapshot/board/RPC unchanged; deep links and saves use selected scope.

Rollback file: `supabase/rollback/20260906184106_eng012_club_workspaces.rollback.sql`. Removes exactly the view and two policies, no data/catalogues/migrations. Revert consuming code first. Synthetic rows/assignments remain separately cleanup-gated and are not removed by rollback. No rollback execution requested.

Local results are recorded in `CLUB_CONTEXT_MODEL_V1.md`. Explicit Product Owner approval is required before any provider mutation, including synthetic setup or password reset.
