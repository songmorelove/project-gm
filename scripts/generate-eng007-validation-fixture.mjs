import { mkdir, writeFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";

const uuidPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const authorizedUserId = process.env.ENG007_AUTHORIZED_USER_ID;
const unauthorizedUserId = process.env.ENG007_UNAUTHORIZED_USER_ID;

if (!authorizedUserId || !uuidPattern.test(authorizedUserId)) {
  throw new Error("ENG007_AUTHORIZED_USER_ID must be a valid synthetic Supabase Auth user UUID.");
}
if (!unauthorizedUserId || !uuidPattern.test(unauthorizedUserId)) {
  throw new Error("ENG007_UNAUTHORIZED_USER_ID must be a valid synthetic Supabase Auth user UUID.");
}
if (authorizedUserId === unauthorizedUserId) {
  throw new Error("ENG-007 validation users must be distinct.");
}

const quote = (value) => `'${value.replaceAll("'", "''")}'`;
const fixtureSql = `-- Generated locally for the authorized non-production ENG-007 validation only.
-- Contains synthetic Auth UUIDs but no email, password, token, or privileged credential.
begin;

insert into public.project_gm_users (auth_user_id, display_name, is_active)
values
  (${quote(authorizedUserId)}::uuid, 'ENG-007 authorized synthetic user', true),
  (${quote(unauthorizedUserId)}::uuid, 'ENG-007 unauthorized synthetic user', true)
on conflict (auth_user_id) do update set
  display_name = excluded.display_name,
  is_active = excluded.is_active,
  updated_at = now();

insert into public.project_gm_club_memberships (id, auth_user_id, club_id, status)
values ('MEM_ENG007_A_POLICE_TERO', ${quote(authorizedUserId)}::uuid, 'CLB_POLICE_TERO', 'active')
on conflict (id) do update set
  auth_user_id = excluded.auth_user_id,
  club_id = excluded.club_id,
  status = excluded.status,
  updated_at = now();

insert into public.project_gm_role_assignments (membership_id, role_id)
values ('MEM_ENG007_A_POLICE_TERO', 'ROLE_SQUAD_READER_V1')
on conflict (membership_id, role_id) do nothing;

commit;
`;

const cleanupSql = `-- Deletes only Project GM authorization fixtures; Auth-user deletion remains a separate dashboard action.
begin;
delete from public.project_gm_users
where auth_user_id in (${quote(authorizedUserId)}::uuid, ${quote(unauthorizedUserId)}::uuid);
commit;
`;

const workUrl = new URL("../work/", import.meta.url);
await mkdir(fileURLToPath(workUrl), { recursive: true });
await Promise.all([
  writeFile(new URL("eng007-validation-fixture.sql", workUrl), fixtureSql),
  writeFile(new URL("eng007-validation-cleanup.sql", workUrl), cleanupSql),
]);
process.stdout.write("Generated ignored ENG-007 validation fixture and cleanup SQL in work/.\n");
