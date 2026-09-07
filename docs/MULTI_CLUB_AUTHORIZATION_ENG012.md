# ENG-012 — multi-club authorization

Status: provider migration/setup approved and applied once; authenticated validation passed. No further setup, catalogue changes, cleanup or rollback authorized. See `ENG012_VALIDATION_REPORT.md`.

`PUBLIC CLUB ENTITY != AUTHORIZED CLUB WORKSPACE`.

The user JWT is verified through the existing Supabase Auth boundary on every request. The security-invoker `project_gm_my_workspaces_v1` view starts with the caller's active membership and active Project GM user. Opponent visibility under fixture RLS is deliberately insufficient for inclusion. The view returns only identity, club label and supported season metadata. Existing module action checks and database RLS remain authoritative.

V1 exposes one season per club: latest canonical cutoff date, then season ID as deterministic tie-breaker. A club without a configured season is not an operable workspace. This is not a season administration feature. A changed supported season invalidates an older selection/draft.

The `project_gm_active_club_v1` HttpOnly cookie remembers Club + Season for up to 30 days. It is SameSite Strict, Secure in production and cleared on session establishment/logout. It is never authorization. Every request re-lists memberships; stale, tampered, inactive or removed selections fail closed. One workspace is automatic; multiple require explicit choice. Selection POST requires same origin and a verified session.

All ordinary Squad, Player Profile, Depth, Fixtures, Calendar, Competition, Master Tactics and Fixture Plan operations use this same scope. Static data is allowed only for the explicit historical Police Tero parity scope. No generic static fallback exists.

Writes additionally require `X-Project-GM-Workspace` to equal the Club + Season that the server currently resolves. Each editor takes this header from its server-rendered context, not client-supplied membership. A second tab changing the preference cannot redirect an old draft to the new workspace. Existing services/RPCs still validate action, club, season, eligibility and revision. Switching performs a full navigation and asks before discarding the current page's unsaved edits. Old tabs can retain already-rendered information, but their subsequent reads/writes revalidate scope.

## Migration review

Only two SELECT policies on clubs/seasons and one security-invoker view are added. No SECURITY DEFINER function, write RPC, table, index, role, permission, preference table or seeded record is introduced. Existing membership unique `(auth_user_id, club_id)` index supports lookups. Policies rely on existing self-only user/membership RLS and require active status. No football/internal-data policy is broadened. Authenticated callers receive SELECT on the new view; PUBLIC and anon receive no access.

## Local evidence and provider boundary

Focused domain/composition tests cover zero/one/multi, tampering, removed membership, stale season, public opponent exclusion, empty repositories and rendered-scope write denial. PGlite executes all historical migrations plus ENG-012 in an isolated local database and proves metadata/RLS isolation and unchanged canonical data. Browser harnesses use explicitly synthetic contexts and mocked HTTP, never an auth bypass in product code. Live Auth → session → membership view → adapter → browser proof remains pending provider approval.

Rollback removes only the new view and two metadata policies. It does not clean synthetic data; that requires separate exact-target cleanup approval. Revert the consuming application before provider rollback. Historical migrations and canonical snapshots remain unchanged.

The security-invoker design follows [Supabase's documented view/RLS guidance](https://supabase.com/docs/guides/database/postgres/row-level-security), checked 7 September 2026. The Supabase/PostgreSQL skills guided the least-privilege policy review and local SQL validation; provider execution remains user-approval gated.
