# Project GM Club-Scope Security — ENG-007

Status: COMPLETE — non-production provider, RLS, application, and browser validation passed

Date: 4 September 2026

## Protected slice

The protected resource is the existing Police Tero Squad and Player Profile snapshot for club `CLB_POLICE_TERO` and season `SEA_2026_27`. ENG-007 does not change the 30-player records, stable `PLY_` IDs, source lineage, status semantics, nulls, or approved authorized-user UI.

## Defense in depth

| Layer | ENG-007 control |
|---|---|
| Identity | Supabase Auth verifies the bearer access token server-side |
| Session | HttpOnly, SameSite=Strict cookie; token never enters client component props |
| Application | `AuthorizationContext` must contain the trusted club and `squad:read` before repository access |
| Repository | Every database request carries the verified user JWT and explicit trusted club/season filters |
| Database | RLS resolves `auth.uid()` through active membership and role-permission records |
| UI | Generic access denial returns no Squad or Player contract |

No client component imports Supabase, policy names, provider rows, membership tables, access tokens, publishable keys, or service-role credentials.

## Required validation identities

Two synthetic Supabase Auth users are sufficient:

- User A: active Project GM profile, active Police Tero membership, `squad_reader` role.
- User B: active Project GM profile, no Police Tero membership.

Anonymous access is the third case and requires no identity. Emails, passwords, access tokens, and provider credentials must remain outside Git and reports. `scripts/generate-eng007-validation-fixture.mjs` accepts only the two synthetic Auth UUIDs through local environment variables and writes ignored fixture/cleanup SQL under `work/`; no password or token is accepted or emitted.

## Acceptance matrix

| Case | Application result | Database result | UI result |
|---|---|---|---|
| User A / Police Tero | Authorization context includes `squad:read` | Both Squad views return 30 rows/one season | Existing Squad and Player Profile unchanged |
| User B / no membership | Denied before Squad repository call | Views return zero rows or permission helper returns false | Generic access denied; no player identity rendered |
| Anonymous | Authentication required before membership lookup | No `anon` grants; direct view read denied | Generic access denied; no player identity rendered |
| User A / different club scope | Denied by trusted application scope | RLS helper returns false for that club | No cross-club data rendered |

## Migration and rollback

The versioned migration creates six `project_gm_` authorization tables, one self-scoped authorization view, one permission helper, one read permission, one minimum role, and only named SELECT policies/grants for the existing canonical Squad tables/views. It does not update ENG-006 football rows or ENG-005 validation evidence.

The matching rollback revokes authenticated canonical reads, removes only ENG-007 policies/view/function/tables, and leaves the ENG-006 canonical schema and 30-player snapshot intact. Running the rollback is destructive to authorization fixtures and requires separate approval.

## Provider action result

The Product Owner approved the exact migration, RLS/grant changes, creation of two synthetic validation identities, reversible validation fixture, zero expected incremental cost, and zero production impact. Migration `202609040004_eng007_club_authorization.sql` then applied successfully to the existing non-production Supabase project `project-gm-validation` (`fkfzuvuiqlvioamcnyqe`) in Singapore on the Free plan.

Post-migration inspection confirmed six authorization tables, 15 named policies, one security-invoker authorization view, one permission helper, and the seeded `squad_reader` / `squad:read` mapping. The canonical Squad view still returned exactly 30 Police Tero players.

## Validation evidence

- User A authenticated successfully, received one Police Tero authorization row with `squad_reader` and `squad:read`, 30 canonical Squad rows, and one season row.
- User B authenticated successfully but received zero authorization, Squad, and season rows.
- Anonymous Squad-view access failed with PostgreSQL/PostgREST permission code `42501`; no row was disclosed.
- A different club filter returned zero rows for User A.
- The conventional Node application session endpoint accepted User A, rejected an invalid token, set an HttpOnly SameSite=Strict cookie, and returned `Cache-Control: no-store`.
- The authorized browser path rendered the unchanged 30-player Squad and opened the `PLY_000001` Player Profile. Unauthorized and anonymous paths rendered the generic denial state without any player ID, horizontal overflow, or console error.
- Ordinary live reads used only the existing browser-safe public API key plus the verified user JWT. No service-role credential or project identifier appeared in the client bundle.
- Vinext and conventional Next.js production builds, conventional TypeScript validation, lint, 23 Node tests, three Python tests, the ENG-006 fingerprint, and the 30-player provider parity check passed.
