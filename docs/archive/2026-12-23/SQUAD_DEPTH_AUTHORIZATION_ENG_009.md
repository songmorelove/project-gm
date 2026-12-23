# Project GM Squad Depth Authorization — ENG-009

Status: Implemented and validated in the approved non-production Supabase project

Date: 5 September 2026

## Actions and least privilege

- `squad_depth:read` permits reading factual eligibility and any staff order for an authorized club.
- `squad_depth:write` permits creating, replacing, or clearing a staff order for an authorized club.
- Existing `squad_reader` receives `squad_depth:read` so the approved Squad surface remains available.
- New `squad_editor` receives `squad:read`, `squad_depth:read`, and `squad_depth:write`. It receives no fixture, authorization-administration, service-role, or provider privilege.

The server derives both actions from the verified Supabase identity and active Project GM club membership. It never accepts a trusted club, role, permission, actor, or rank from browser state. Ordinary reads and writes use the Supabase publishable key with the user's JWT; service-role credentials are not part of the application path.

## Defense in depth

The application requires club-matching read and write actions before repository mutation. The tightly scoped `SECURITY DEFINER` RPC has an empty search path and rechecks `squad_depth:write`, exact eligible membership, position, completeness, and duplicates. Authenticated users have no direct table mutation grants. PostgreSQL RLS independently restricts chart and entry reads by `project_gm_has_club_permission`, while write policies remain defense in depth. Guard triggers force `InternalData` and actor/timestamp audit fields from `auth.uid()`. Anonymous, invalid-session, no-membership, read-only, and cross-club callers fail closed.

The HTTP mutation endpoint is same-origin only, reads the JWT from the existing HttpOnly SameSite cookie, uses `no-store`, limits the request shape, and returns generic denial or validation responses without exposing provider details.

## Synthetic DEV validation

No new Auth user was created. After explicit provider approval, the existing authorized Police Tero synthetic DEV membership received the additional `squad_editor` role exactly once. A separate existing authorized reader remained read-only, and the existing no-membership identity remained unchanged for negative validation. No password, access token, key, UUID, or generated validation SQL is committed.

Live provider checks proved reader read/deny-write behavior, editor write and reload behavior, exact eligibility rejection, no-membership zero-row behavior, cross-club zero-row behavior, and anonymous denial. The editor RPC is intentionally executable by the authenticated role because it is the single controlled mutation boundary; the function has an empty search path and rechecks domain permission and data integrity before writing. Direct authenticated table mutation remains revoked.

The generated cleanup removes only ENG-009 DEV depth rows and the generated editor role assignment. Cleanup is destructive and is not implicitly authorized by migration approval.

## Production posture

This ticket creates no production identity or infrastructure. ENG-005 recovery validation and Node-major pinning remain mandatory Production Release Gates. No real private club data may enter production until those gates pass.
