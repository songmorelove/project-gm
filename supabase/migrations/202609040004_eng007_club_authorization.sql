begin;

create table if not exists public.project_gm_users (
  auth_user_id uuid primary key references auth.users(id) on delete cascade,
  display_name text not null,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.project_gm_roles (
  id text primary key,
  code text not null unique,
  name text not null,
  description text not null,
  is_system boolean not null default true
);

create table if not exists public.project_gm_permissions (
  code text primary key,
  description text not null
);

create table if not exists public.project_gm_role_permissions (
  role_id text not null references public.project_gm_roles(id) on delete cascade,
  permission_code text not null references public.project_gm_permissions(code) on delete cascade,
  primary key (role_id, permission_code)
);

create table if not exists public.project_gm_club_memberships (
  id text primary key,
  auth_user_id uuid not null references public.project_gm_users(auth_user_id) on delete cascade,
  club_id text not null references public.project_gm_clubs(id) on delete cascade,
  status text not null check (status in ('active', 'inactive')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (auth_user_id, club_id)
);

create table if not exists public.project_gm_role_assignments (
  membership_id text not null references public.project_gm_club_memberships(id) on delete cascade,
  role_id text not null references public.project_gm_roles(id) on delete cascade,
  primary key (membership_id, role_id)
);

insert into public.project_gm_permissions (code, description)
values ('squad:read', 'Read the authorized club Squad and Player Profile slice.')
on conflict (code) do update set description = excluded.description;

insert into public.project_gm_roles (id, code, name, description, is_system)
values (
  'ROLE_SQUAD_READER_V1',
  'squad_reader',
  'Squad reader',
  'Minimum ENG-007 role granting read-only Squad and Player Profile access.',
  true
)
on conflict (id) do update set
  code = excluded.code,
  name = excluded.name,
  description = excluded.description,
  is_system = excluded.is_system;

insert into public.project_gm_role_permissions (role_id, permission_code)
values ('ROLE_SQUAD_READER_V1', 'squad:read')
on conflict (role_id, permission_code) do nothing;

alter table public.project_gm_users enable row level security;
alter table public.project_gm_roles enable row level security;
alter table public.project_gm_permissions enable row level security;
alter table public.project_gm_role_permissions enable row level security;
alter table public.project_gm_club_memberships enable row level security;
alter table public.project_gm_role_assignments enable row level security;

create or replace function public.project_gm_has_club_permission(
  target_club_id text,
  target_permission text
)
returns boolean
language sql
stable
security definer
set search_path = ''
as $function$
  select exists (
    select 1
    from public.project_gm_users project_user
    join public.project_gm_club_memberships membership
      on membership.auth_user_id = project_user.auth_user_id
    join public.project_gm_role_assignments assignment
      on assignment.membership_id = membership.id
    join public.project_gm_role_permissions role_permission
      on role_permission.role_id = assignment.role_id
    where project_user.auth_user_id = auth.uid()
      and project_user.is_active
      and membership.status = 'active'
      and membership.club_id = target_club_id
      and role_permission.permission_code = target_permission
  );
$function$;

revoke all on function public.project_gm_has_club_permission(text, text) from public;
grant execute on function public.project_gm_has_club_permission(text, text) to authenticated, service_role;

drop policy if exists project_gm_users_read_self on public.project_gm_users;
create policy project_gm_users_read_self
on public.project_gm_users for select to authenticated
using (auth.uid() = auth_user_id);

drop policy if exists project_gm_memberships_read_self on public.project_gm_club_memberships;
create policy project_gm_memberships_read_self
on public.project_gm_club_memberships for select to authenticated
using (auth.uid() = auth_user_id);

drop policy if exists project_gm_role_assignments_read_self on public.project_gm_role_assignments;
create policy project_gm_role_assignments_read_self
on public.project_gm_role_assignments for select to authenticated
using (
  exists (
    select 1
    from public.project_gm_club_memberships membership
    where membership.id = project_gm_role_assignments.membership_id
      and membership.auth_user_id = auth.uid()
  )
);

drop policy if exists project_gm_roles_read_authenticated on public.project_gm_roles;
create policy project_gm_roles_read_authenticated
on public.project_gm_roles for select to authenticated
using (auth.uid() is not null);

drop policy if exists project_gm_permissions_read_authenticated on public.project_gm_permissions;
create policy project_gm_permissions_read_authenticated
on public.project_gm_permissions for select to authenticated
using (auth.uid() is not null);

drop policy if exists project_gm_role_permissions_read_authenticated on public.project_gm_role_permissions;
create policy project_gm_role_permissions_read_authenticated
on public.project_gm_role_permissions for select to authenticated
using (auth.uid() is not null);

create or replace view public.project_gm_my_authorization_v1
with (security_invoker = true)
as
select
  project_user.auth_user_id,
  project_user.is_active as user_active,
  membership.id as membership_id,
  membership.club_id,
  membership.status as membership_status,
  role.code as role_code,
  role_permission.permission_code
from public.project_gm_users project_user
join public.project_gm_club_memberships membership
  on membership.auth_user_id = project_user.auth_user_id
join public.project_gm_role_assignments assignment
  on assignment.membership_id = membership.id
join public.project_gm_roles role on role.id = assignment.role_id
join public.project_gm_role_permissions role_permission on role_permission.role_id = role.id
where project_user.auth_user_id = auth.uid();

drop policy if exists project_gm_clubs_squad_read on public.project_gm_clubs;
create policy project_gm_clubs_squad_read
on public.project_gm_clubs for select to authenticated
using (public.project_gm_has_club_permission(id, 'squad:read'));

drop policy if exists project_gm_seasons_squad_read on public.project_gm_seasons;
create policy project_gm_seasons_squad_read
on public.project_gm_seasons for select to authenticated
using (public.project_gm_has_club_permission(club_id, 'squad:read'));

drop policy if exists project_gm_squad_memberships_squad_read on public.project_gm_squad_memberships;
create policy project_gm_squad_memberships_squad_read
on public.project_gm_squad_memberships for select to authenticated
using (public.project_gm_has_club_permission(club_id, 'squad:read'));

drop policy if exists project_gm_players_squad_read on public.project_gm_players;
create policy project_gm_players_squad_read
on public.project_gm_players for select to authenticated
using (
  exists (
    select 1
    from public.project_gm_squad_memberships membership
    where membership.player_id = project_gm_players.id
      and public.project_gm_has_club_permission(membership.club_id, 'squad:read')
  )
);

drop policy if exists project_gm_player_aliases_squad_read on public.project_gm_player_aliases;
create policy project_gm_player_aliases_squad_read
on public.project_gm_player_aliases for select to authenticated
using (
  exists (
    select 1
    from public.project_gm_squad_memberships membership
    where membership.player_id = project_gm_player_aliases.player_id
      and public.project_gm_has_club_permission(membership.club_id, 'squad:read')
  )
);

drop policy if exists project_gm_player_positions_squad_read on public.project_gm_player_positions;
create policy project_gm_player_positions_squad_read
on public.project_gm_player_positions for select to authenticated
using (
  exists (
    select 1
    from public.project_gm_squad_memberships membership
    where membership.player_id = project_gm_player_positions.player_id
      and public.project_gm_has_club_permission(membership.club_id, 'squad:read')
  )
);

drop policy if exists project_gm_positions_squad_read on public.project_gm_positions;
create policy project_gm_positions_squad_read
on public.project_gm_positions for select to authenticated
using (
  exists (
    select 1
    from public.project_gm_player_positions player_position
    join public.project_gm_squad_memberships membership
      on membership.player_id = player_position.player_id
    where player_position.position_code = project_gm_positions.code
      and public.project_gm_has_club_permission(membership.club_id, 'squad:read')
  )
);

drop policy if exists project_gm_contracts_squad_read on public.project_gm_contracts;
create policy project_gm_contracts_squad_read
on public.project_gm_contracts for select to authenticated
using (
  exists (
    select 1
    from public.project_gm_squad_memberships membership
    where membership.id = project_gm_contracts.squad_membership_id
      and public.project_gm_has_club_permission(membership.club_id, 'squad:read')
  )
);

drop policy if exists project_gm_source_records_squad_read on public.project_gm_source_records;
create policy project_gm_source_records_squad_read
on public.project_gm_source_records for select to authenticated
using (
  exists (
    select 1 from public.project_gm_clubs club
    where club.source_record_id = project_gm_source_records.id
      and public.project_gm_has_club_permission(club.id, 'squad:read')
  )
  or exists (
    select 1 from public.project_gm_seasons season
    where season.stats_source_record_id = project_gm_source_records.id
      and public.project_gm_has_club_permission(season.club_id, 'squad:read')
  )
  or exists (
    select 1 from public.project_gm_squad_memberships membership
    where membership.squad_source_record_id = project_gm_source_records.id
      and public.project_gm_has_club_permission(membership.club_id, 'squad:read')
  )
  or exists (
    select 1
    from public.project_gm_contracts contract
    join public.project_gm_squad_memberships membership
      on membership.id = contract.squad_membership_id
    where contract.source_record_id = project_gm_source_records.id
      and public.project_gm_has_club_permission(membership.club_id, 'squad:read')
  )
);

revoke all on public.project_gm_users,
  public.project_gm_roles,
  public.project_gm_permissions,
  public.project_gm_role_permissions,
  public.project_gm_club_memberships,
  public.project_gm_role_assignments,
  public.project_gm_my_authorization_v1
from anon, authenticated;

grant select on public.project_gm_users,
  public.project_gm_roles,
  public.project_gm_permissions,
  public.project_gm_role_permissions,
  public.project_gm_club_memberships,
  public.project_gm_role_assignments,
  public.project_gm_my_authorization_v1,
  public.project_gm_source_records,
  public.project_gm_clubs,
  public.project_gm_seasons,
  public.project_gm_players,
  public.project_gm_player_aliases,
  public.project_gm_positions,
  public.project_gm_player_positions,
  public.project_gm_squad_memberships,
  public.project_gm_contracts,
  public.project_gm_squad_player_v1,
  public.project_gm_squad_season_v1
to authenticated;

grant select, insert, update, delete on public.project_gm_users,
  public.project_gm_roles,
  public.project_gm_permissions,
  public.project_gm_role_permissions,
  public.project_gm_club_memberships,
  public.project_gm_role_assignments
to service_role;

grant select on public.project_gm_my_authorization_v1 to service_role;

commit;
