import { mkdir, writeFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("..", import.meta.url));
const authUserId = process.env.ENG009_EDITOR_AUTH_USER_ID;
if (!authUserId || !/^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(authUserId)) {
  throw new Error("ENG009_EDITOR_AUTH_USER_ID must be the existing authorized synthetic DEV user's UUID.");
}

const escapedUserId = authUserId.replaceAll("'", "''");
const fixture = `-- Generated locally; do not commit. Grants the existing Police Tero DEV validation user editor scope.\n` +
`insert into public.project_gm_role_assignments (membership_id, role_id)\n` +
`select membership.id, 'ROLE_SQUAD_EDITOR_V1'\n` +
`from public.project_gm_club_memberships membership\n` +
`where membership.auth_user_id = '${escapedUserId}'::uuid\n` +
`  and membership.club_id = 'CLB_POLICE_TERO'\n` +
`  and membership.status = 'active'\n` +
`on conflict (membership_id, role_id) do nothing;\n`;
const cleanup = `-- Destructive validation cleanup; execute only with separate approval.\n` +
`delete from public.project_gm_squad_depth_charts where club_id = 'CLB_POLICE_TERO' and season_id = 'SEA_2026_27';\n` +
`delete from public.project_gm_role_assignments assignment using public.project_gm_club_memberships membership\n` +
`where assignment.membership_id = membership.id and assignment.role_id = 'ROLE_SQUAD_EDITOR_V1'\n` +
`  and membership.auth_user_id = '${escapedUserId}'::uuid and membership.club_id = 'CLB_POLICE_TERO';\n`;

await mkdir(`${root}/work`, { recursive: true });
await writeFile(`${root}/work/eng009-validation-fixture.sql`, fixture);
await writeFile(`${root}/work/eng009-validation-cleanup.sql`, cleanup);
console.log("Generated ignored ENG-009 validation fixture and cleanup SQL without credentials.");
