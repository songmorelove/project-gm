# Project GM Authorization Model V1

ENG-012 update: server configuration no longer selects a fixed Police Tero workspace. The caller's active memberships determine selectable Club + Season contexts; a cookie is only a revalidated preference. Existing action checks/RLS still govern each module. Ordinary requests use the modern publishable key plus verified user JWT. The single-club limitations below describe ENG-007 historically; see `MULTI_CLUB_AUTHORIZATION_ENG012.md` for current authorization.

Status: ENG-007 implemented and validated against the non-production `project-gm-validation` Supabase project

Date: 4 September 2026

## Scope

This is the minimum authenticated authorization model for the existing read-only Squad and Player Profile slice. It implements the locked Users & Roles system layer without adding a product module, login redesign, write permission, production account, or real staff identity.

Supabase Auth remains the sole identity provider. `auth.users.id` is referenced directly as `project_gm_users.auth_user_id`; Project GM does not copy passwords, emails, authentication factors, or create a second identity system. The Project GM profile exists only to attach an active/inactive football-domain authorization record to the provider identity.

## Canonical authorization entities

| Entity | Responsibility |
|---|---|
| `project_gm_users` | Project GM profile keyed one-to-one by Supabase Auth UUID |
| `project_gm_club_memberships` | Active/inactive relationship between a user and a club |
| `project_gm_roles` | Named football-domain authorization role |
| `project_gm_role_assignments` | Role assigned to a specific club membership |
| `project_gm_permissions` | Stable application action vocabulary |
| `project_gm_role_permissions` | Permission granted by a role |

ENG-007 seeds only `squad_reader` and `squad:read`. It does not guess the eventual permission combinations for GM/Sporting Director, Head Coach, Assistant Coach, Analyst, Football Operations/Team Manager, Recruitment/Scout, or Medical/Performance. Those locked roles can be added later as data and reviewed permission mappings without changing the identity or membership model.

## Authorization flow

```text
HttpOnly same-site session cookie
  -> Supabase Auth verifies the access token
  -> Project GM reads the user's active club membership and assigned role
  -> application service requires active club + squad:read
  -> repository sends the same user JWT to PostgREST
  -> PostgreSQL RLS independently requires the same club permission
  -> mapper returns the existing SquadPlayer and SquadSeason contracts
```

The browser cannot submit a trusted role or club ID. The server chooses the current `PROJECT_GM_CLUB_ID` and `PROJECT_GM_SEASON_ID`, builds an immutable `AuthorizationContext`, and checks `squad:read` before repository access. The context contains verified identity, active club, membership IDs, assigned role codes, granted actions, authentication time, and optional session ID; it never contains a password, JWT, provider key, or database credential.

## Session boundary

`POST /api/auth/session` accepts a Supabase access token only in an HTTPS `Authorization: Bearer` header, verifies it with Supabase Auth, and stores it in an HttpOnly, SameSite=Strict session cookie. `DELETE /api/auth/session` clears that cookie. Responses are non-cacheable. The approved UI never reads the token or imports Supabase code.

ENG-007 deliberately does not add a sign-in screen, invitation flow, token refresh, password recovery, MFA, or account administration. The short-lived access-token session endpoint is sufficient for synthetic DEV validation and is a documented limitation before a complete authentication experience is approved.

## Application enforcement

`loadProjectGmQueries` fails closed when the session is missing or invalid, when no active Police Tero membership exists, or when `squad:read` is absent. The repository is never called after an application denial. Both database mode and the static parity reference sit behind this same authorization check.

Authorized users receive the unchanged `ProjectGmClient`. Anonymous or unauthorized users receive one minimal generic “Access denied” state that reveals no player data and does not distinguish whether an account, club, role, or permission was missing.

## Database enforcement

Migration `202609040004_eng007_club_authorization.sql` enables RLS on all six authorization tables and adds club-scoped SELECT policies to the nine canonical tables needed by the Squad views. The `project_gm_has_club_permission` security-definer helper has an empty search path, is executable only by `authenticated` and `service_role`, and resolves `auth.uid()` through active user, membership, role assignment, and permission records.

The two existing Squad views and the new `project_gm_my_authorization_v1` view use `security_invoker`, so they do not bypass table policies. `anon` receives no grants. `authenticated` receives read-only grants only. No ordinary Squad request uses `SUPABASE_SECRET_KEY`; it uses the browser-safe API key supplied as `SUPABASE_PUBLISHABLE_KEY` plus the verified user's bearer token. The live ENG-007 proof used the project's existing legacy public `anon` key because no modern publishable key had been created; the adapter sends it only through the standard `apikey` header and remains compatible with a modern publishable key. The service role remains limited to migration, validation-fixture administration, and separately approved server duties.

## Current limitations

- One active club is selected from trusted server configuration; multi-club switching is not implemented.
- Only `squad:read` exists; no football-domain writes are authorized.
- Role catalogue visibility is allowed to authenticated users, while membership and profile rows remain self-scoped.
- Access-token refresh and the end-user login experience are deferred.
- Replace the existing legacy public `anon` API key with a modern publishable key in a separately approved provider-configuration change; this does not alter the authorization contract or RLS model.
- Audit-event persistence for ordinary public/verified Squad reads is deferred; no sensitive export or write exists in this slice.
- Production remains blocked by the ENG-005 recovery proof and Node-major pinning gates.

## Future role expansion

Future tickets may add locked football roles and permission rows, then assign them to existing club memberships. Expansion must keep application actions explicit, retain RLS defense in depth, separate Internal Data and Analysis permissions from public/verified facts, and avoid deriving permissions from UI visibility or provider workspace roles.
