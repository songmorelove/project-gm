# Master Tactics Authorization — ENG-010

Status: ENG-010 implemented; hosted Auth/session, adapter and browser validation passed on 2026-09-05. Synthetic data and temporary role assignments remain for separately approved cleanup. No merge or deployment.

Supabase Auth verifies identity. ENG-007 active club memberships and role assignments remain the authorization authority. No role, club, actor or audit timestamp is trusted from browser state.

## Permissions

- ROLE_TACTICS_READER_V1: squad:read and tactics:read.
- ROLE_TACTICS_EDITOR_V1: squad:read, tactics:read and tactics:write.
- ROLE_SQUAD_READER_V1 receives no new permission. Existing combined dashboard access remains unchanged.

Tactics readers can read the protected snapshot and cannot save. Editors may create or replace a template in their configured club-season. Anonymous, invalid-session, inactive/no-membership and cross-club requests fail closed. A direct /tactics entry supports the two minimal roles; the combined dashboard retains its existing permissions.

The seven new tables have RLS and authenticated SELECT only. The neutral slot catalogue is readable by authenticated users; all club-owned rows require tactics:read through ENG-007. The view uses security_invoker. No authenticated direct INSERT/UPDATE/DELETE grant exists.

One SECURITY DEFINER RPC is the bounded write entry. It has an empty search path, requires auth.uid(), squad:read, tactics:read and tactics:write, validates the club-season and active roster, and enforces complete five-phase assignments. PUBLIC and anon execution are revoked. The revision/default rules are transactionally enforced.

Ordinary requests send the publishable key in apikey and the verified user's JWT in Authorization. No service-role path or privileged credential exists in the Tactics adapter. HTTP requests use the existing HttpOnly session cookie, same-origin write checks, bounded input, no-store responses and generic errors. A 409 tells the client to reload instead of overwriting another editor.

## Provider Action Gate

Target: project-gm-validation, fkfzuvuiqlvioamcnyqe, Singapore, Free.

Migration: supabase/migrations/202609050002_eng010_master_tactics.sql.

New objects: seven tables (tactics, roster, phases, boards, frames, objects, slot templates), seven SELECT policies, one security-invoker view project_gm_master_tactics_v1, and one RPC project_gm_save_master_tactic(text,text,jsonb). The RPC is the only new function. Two roles, two permissions and five role-permission mappings are seeded, plus the 66 existing neutral UI slots. Zero tactic, roster, phase or board rows are seeded. No Auth identities or assignments are seeded.

Proposed synthetic validation: use existing authorized DEV identities, temporarily add reader/editor roles to their current Police Tero memberships, retain an existing no-membership identity, create an explicitly named disposable synthetic DEV tactic, save/reload each phase and board, update/reload, reject invalid and stale writes, and prove reader/no-membership/cross-club/anonymous behavior. Verify all canonical counts and hashes before/after. No new Auth users are needed. Synthetic cleanup and removal of validation role assignments need separate destructive approval.

ENG-006–009 data and policies are not mutated by this migration. Existing role catalogue is extended only with the two new Tactics roles. No hosted resource or plan changes are needed. Expected incremental charge is $0 within the existing Free project; no spending is authorized. Production impact is none.

Rollback is scoped to ENG-010 but is destructive to subsequent staff templates and Tactics assignments; the file is prepared, not authorized for execution. Until provider approval, the database-backed Tactics endpoint will fail closed because its objects do not exist.

## Evidence

### Authenticated completion — 2026-09-05

The Product Owner provided the admin channel through environment variables and approved password reset of the three existing synthetic identities only. The isolated `validation/eng010/authenticated.mjs` runner used official `auth.admin.updateUserById`, random in-memory passwords and real password login. No identity, email, membership or permission changed. A first attempt established sessions but failed at local cookie transport before writing tactics; using localhost in the harness resolved secure-cookie handling without changing application security. A second isolated attempt reset the same three approved users and completed successfully.

Real signed-in reader/editor/no-membership sessions passed through `/api/auth/session`, Supabase token verification and HttpOnly SameSite=Strict cookies. Ordinary application requests used the existing modern public key plus user JWT, with the admin secret excluded from the Next.js and browser child environments. Reader loaded and could not write. Editor loaded revision 2, saved the existing disposable tactic to revision 3, and reloaded exact persisted placements. Stale revision returned 409; duplicate assignment returned 422. No-membership application access returned 403 and direct RLS returned zero rows; cross-club rows were zero; anonymous application access returned 401.

The provider-connected conventional Node browser run passed at 1440px and 390px: Tactics load, phase switching/reload, Squad 30 rows, Player Profile, Squad Depth, Fixtures, Calendar, Competitions and navigation, with no body overflow or console/page errors. The earlier synthetic browser suite also covers select/place, formation edits and cancel without writes. No privileged credential patterns were found in client bundles.

The runner never prints caught provider errors, request bodies, credentials or session data; passwords remain in memory, browser storage is ephemeral, token references are cleared and the process exits after closing browser/server children. This releases plaintext references but does not claim cryptographic memory zeroization or revoke already issued tokens. No old passwords were restored and no Auth users were deleted. The admin secret was excluded from build/test child environments.

Remaining cleanup scope: the single tactic `TAC_98adbd4f-4e8f-436f-bc49-2bc95bb9fa9f` at revision 3, with five boards/frames and 55 markers, plus the two temporary Tactics role assignments. Cleanup is NOT performed. The migration is NOT rerun. Canonical hashes/counts and ENG-008 snapshot remain unchanged.

### Approved provider execution — 2026-09-05

Applied the exact prepared migration once through Supabase apply_migration, name `eng010_master_tactics`, to `fkfzuvuiqlvioamcnyqe`. Verified zero initial tactics, 66 slots and seven policies. Do not rerun the migration.

Temporary assignments: `MEM_ENG007_A_POLICE_TERO` received `ROLE_TACTICS_READER_V1`; `MEM_ENG008_A_POLICE_TERO` received `ROLE_TACTICS_EDITOR_V1`. Both existing Squad reader assignments remain intact; no Auth users were created.

Disposable tactic: `TAC_98adbd4f-4e8f-436f-bc49-2bc95bb9fa9f`, named `ENG-010 SYNTHETIC DEV VALIDATION — DISPOSABLE`, currently revision 2. Contains one XI player, one bench player, five phases/boards/frames and 55 markers. It is synthetic InternalData, not real club tactical truth. Do not delete it or remove the temporary assignments without separate cleanup approval.

Hosted SQL checks used transaction-local authenticated/anon roles and existing synthetic user subject claims: exact phase/placement reload passed, update/reload passed, reader write denied, stale revision denied, duplicate assignment denied, no-membership returned zero rows, cross-club save denied, anonymous view denied. These are database RLS/RPC proofs, NOT real Supabase Auth login/JWT, PostgREST or browser validation.

Before/after canonical MD5 fingerprints match: players `f8bd398f1e23fcbd4cd3a7850eb94554`, positions `4c6f97a51632a449df9917b47d5a4d0d`, memberships `b0a389e70e4f89dd8091a16aa026a222`, matches `da48b533593ad6b6d615a3bda19c2d06`. Counts remain 30 players, 30 positions, two unknowns, 17 matches and depth 0/0.

Security advisor flags authenticated execution of the new security-definer RPC, which is intentional and guarded by identity/three-permission checks; see [advisor explanation](https://supabase.com/docs/guides/database/database-linter?lint=0029_authenticated_security_definer_function_executable). Other notices concern existing import-table policies, existing RPCs, `rls_auto_enable` anonymous execution and disabled leaked-password protection; no out-of-scope security settings were changed.

Remaining blocker: current browser inventory has no tabs/sessions and the local workspace/process has no configured validation environment or synthetic login session. Restore a secure authenticated DEV validation path for the existing identities, without pasting credentials into chat, before claiming application adapter/browser completion or creating the completed-ticket commit.

On local continuation, read-only SQL found zero ENG-010 migration entries, tables, roles and permissions, while the baseline remained 30 Squad memberships, 30 player-position rows, two unknown positions, 17 fixtures, zero Squad Depth charts and zero entries. The prior integration calls in this conversation were SELECT-only. No hosted write was performed.

Local PostgreSQL validation uses the actual ENG-007 helper and RLS with synthetic local Auth identities. Hosted Supabase Auth/session, PostgREST and browser persistence verification remain pending the Product Owner's explicit provider approval.

## Local gate — 2026-09-05

Vinext and conventional Next.js production builds, TypeScript and lint pass. The Node suite passes 47/47 (including 11 ENG-010 focused tests and ENG-006–009 regression coverage); Python passes 3/3. Local PostgreSQL persistence/RLS validation passes 1/1. The synthetic desktop/mobile browser suite passes 1/1 at 1440px and 390px, including phase formations, select/place, save/reload/cancel, Player Profile, prior navigation, no body overflow and no unexpected console/page errors. Screenshot inspection identified and corrected only the new library selector's inherited narrow width.

ENG-006 and ENG-008 saved provider-export parity checks pass (30 players, 17 matches). These exports are parity references, not a replacement for post-approval live adapter validation. A fresh read-only provider check confirms 30 memberships, 30 position rows, two unknown positions, 17 fixtures and zero depth charts/entries, with zero ENG-010 tables/roles/permissions. Canonical source and seed files remain unchanged. No credential-pattern matches were found in changed/new files; nothing is staged or committed.

Migration review: composite club/season foreign keys bind phases to tactics and boards; replacement deletes phase links before boards, cascading frames/markers, and leaves canonical players untouched. There is no delete API. Direct administrative deletion of a tactic is intentionally not offered and would need board cleanup review. A club-season advisory transaction lock, row revision comparison and partial unique default index protect save/default changes. Membership eligibility is checked on save. The security-invoker view respects RLS; the bounded security-definer RPC revokes PUBLIC/anon execution and verifies identity and all three permissions. Ordinary operations require no service-role credential.

Seed total: 75 catalogue rows (66 fixed slot templates, two roles, two permissions, five mappings), with zero club tactics or membership assignments. Rollback removes the seven new tables and contained future tactic data, view, RPC, the two Tactics roles and their assignments/mappings, and the two permissions; it is separately approval-gated and requires exporting any wanted data first. No hosted resources, plans, production services or earlier canonical entities are changed.
