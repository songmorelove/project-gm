begin;

insert into public.project_gm_permissions (code, description)
values
  ('squad_depth:read', 'Read factual position availability and saved staff Squad Depth ordering for an authorized club.'),
  ('squad_depth:write', 'Create, update, or clear staff Squad Depth ordering for an authorized club.')
on conflict (code) do update set description = excluded.description;

insert into public.project_gm_roles (id, code, name, description, is_system)
values (
  'ROLE_SQUAD_EDITOR_V1',
  'squad_editor',
  'Squad editor',
  'Least-privilege role for authorized Squad Depth ordering; staff ordering is Internal Club Data.',
  true
)
on conflict (id) do update set
  code = excluded.code,
  name = excluded.name,
  description = excluded.description,
  is_system = excluded.is_system;

insert into public.project_gm_role_permissions (role_id, permission_code)
values
  ('ROLE_SQUAD_READER_V1', 'squad_depth:read'),
  ('ROLE_SQUAD_EDITOR_V1', 'squad:read'),
  ('ROLE_SQUAD_EDITOR_V1', 'squad_depth:read'),
  ('ROLE_SQUAD_EDITOR_V1', 'squad_depth:write')
on conflict (role_id, permission_code) do nothing;

create table if not exists public.project_gm_squad_depth_charts (
  id text primary key,
  club_id text not null references public.project_gm_clubs(id) on delete cascade,
  season_id text not null references public.project_gm_seasons(id) on delete cascade,
  data_category text not null default 'InternalData' check (data_category = 'InternalData'),
  is_active boolean not null default true,
  created_by uuid not null references public.project_gm_users(auth_user_id),
  updated_by uuid not null references public.project_gm_users(auth_user_id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create unique index if not exists project_gm_squad_depth_one_active_chart
  on public.project_gm_squad_depth_charts(club_id, season_id)
  where is_active;

create table if not exists public.project_gm_squad_depth_entries (
  id text primary key,
  depth_chart_id text not null references public.project_gm_squad_depth_charts(id) on delete cascade,
  player_id text not null references public.project_gm_players(id),
  position_code text not null references public.project_gm_positions(code),
  depth_rank integer not null check (depth_rank > 0),
  data_category text not null default 'InternalData' check (data_category = 'InternalData'),
  created_by uuid not null references public.project_gm_users(auth_user_id),
  updated_by uuid not null references public.project_gm_users(auth_user_id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (depth_chart_id, player_id, position_code),
  unique (depth_chart_id, position_code, depth_rank)
);

alter table public.project_gm_squad_depth_charts enable row level security;
alter table public.project_gm_squad_depth_entries enable row level security;

create or replace function public.project_gm_guard_squad_depth_chart()
returns trigger
language plpgsql
security invoker
set search_path = ''
as $function$
begin
  if auth.uid() is null then
    raise exception 'Authenticated user required.';
  end if;
  if not exists (
    select 1 from public.project_gm_seasons season
    where season.id = new.season_id and season.club_id = new.club_id
  ) then
    raise exception 'Depth Chart season does not belong to the requested club.';
  end if;
  new.data_category := 'InternalData';
  new.updated_by := auth.uid();
  new.updated_at := now();
  if tg_op = 'INSERT' then
    new.created_by := auth.uid();
    new.created_at := now();
  end if;
  return new;
end;
$function$;

create or replace function public.project_gm_guard_squad_depth_entry()
returns trigger
language plpgsql
security invoker
set search_path = ''
as $function$
declare
  target_club_id text;
  target_season_id text;
begin
  if auth.uid() is null then
    raise exception 'Authenticated user required.';
  end if;
  select chart.club_id, chart.season_id
    into target_club_id, target_season_id
    from public.project_gm_squad_depth_charts chart
   where chart.id = new.depth_chart_id and chart.is_active;
  if target_club_id is null then
    raise exception 'Active Squad Depth chart not found.';
  end if;
  if not exists (
    select 1
      from public.project_gm_squad_memberships membership
      join public.project_gm_player_positions player_position
        on player_position.player_id = membership.player_id
     where membership.club_id = target_club_id
       and membership.season_id = target_season_id
       and membership.player_id = new.player_id
       and player_position.position_code = new.position_code
       and player_position.data_status in ('Public', 'Verified')
  ) then
    raise exception 'Player is not an active eligible squad member for this position.';
  end if;
  new.data_category := 'InternalData';
  new.updated_by := auth.uid();
  new.updated_at := now();
  if tg_op = 'INSERT' then
    new.created_by := auth.uid();
    new.created_at := now();
  end if;
  return new;
end;
$function$;

drop trigger if exists project_gm_squad_depth_chart_guard on public.project_gm_squad_depth_charts;
create trigger project_gm_squad_depth_chart_guard
before insert or update on public.project_gm_squad_depth_charts
for each row execute function public.project_gm_guard_squad_depth_chart();

drop trigger if exists project_gm_squad_depth_entry_guard on public.project_gm_squad_depth_entries;
create trigger project_gm_squad_depth_entry_guard
before insert or update on public.project_gm_squad_depth_entries
for each row execute function public.project_gm_guard_squad_depth_entry();

drop policy if exists project_gm_squad_depth_charts_read on public.project_gm_squad_depth_charts;
create policy project_gm_squad_depth_charts_read
on public.project_gm_squad_depth_charts for select to authenticated
using (public.project_gm_has_club_permission(club_id, 'squad_depth:read'));

drop policy if exists project_gm_squad_depth_charts_insert on public.project_gm_squad_depth_charts;
create policy project_gm_squad_depth_charts_insert
on public.project_gm_squad_depth_charts for insert to authenticated
with check (public.project_gm_has_club_permission(club_id, 'squad_depth:write'));

drop policy if exists project_gm_squad_depth_charts_update on public.project_gm_squad_depth_charts;
create policy project_gm_squad_depth_charts_update
on public.project_gm_squad_depth_charts for update to authenticated
using (public.project_gm_has_club_permission(club_id, 'squad_depth:write'))
with check (public.project_gm_has_club_permission(club_id, 'squad_depth:write'));

drop policy if exists project_gm_squad_depth_entries_read on public.project_gm_squad_depth_entries;
create policy project_gm_squad_depth_entries_read
on public.project_gm_squad_depth_entries for select to authenticated
using (
  exists (
    select 1 from public.project_gm_squad_depth_charts chart
    where chart.id = project_gm_squad_depth_entries.depth_chart_id
      and public.project_gm_has_club_permission(chart.club_id, 'squad_depth:read')
  )
);

drop policy if exists project_gm_squad_depth_entries_write on public.project_gm_squad_depth_entries;
create policy project_gm_squad_depth_entries_write
on public.project_gm_squad_depth_entries for all to authenticated
using (
  exists (
    select 1 from public.project_gm_squad_depth_charts chart
    where chart.id = project_gm_squad_depth_entries.depth_chart_id
      and public.project_gm_has_club_permission(chart.club_id, 'squad_depth:write')
  )
)
with check (
  exists (
    select 1 from public.project_gm_squad_depth_charts chart
    where chart.id = project_gm_squad_depth_entries.depth_chart_id
      and public.project_gm_has_club_permission(chart.club_id, 'squad_depth:write')
  )
);

create or replace view public.project_gm_squad_depth_v1
with (security_invoker = true)
as
select
  membership.club_id,
  membership.season_id,
  membership.sort_order as squad_sort_order,
  membership.player_id,
  player.name as player_name,
  membership.shirt_number,
  eligible_position.position_code,
  coalesce(position.name, 'Unassigned / Unknown Position') as position_name,
  coalesce(eligible_position.data_status, 'Unknown') as position_status,
  chart.id as chart_id,
  entry.depth_rank as staff_rank,
  entry.data_category as staff_data_category
from public.project_gm_squad_memberships membership
join public.project_gm_players player on player.id = membership.player_id
left join public.project_gm_player_positions eligible_position
  on eligible_position.player_id = membership.player_id
 and eligible_position.position_code is not null
 and eligible_position.data_status in ('Public', 'Verified')
left join public.project_gm_positions position on position.code = eligible_position.position_code
left join public.project_gm_squad_depth_charts chart
  on chart.club_id = membership.club_id
 and chart.season_id = membership.season_id
 and chart.is_active
left join public.project_gm_squad_depth_entries entry
  on entry.depth_chart_id = chart.id
 and entry.player_id = membership.player_id
 and entry.position_code = eligible_position.position_code;

create or replace function public.project_gm_save_squad_depth_position(
  p_club_id text,
  p_season_id text,
  p_position_code text,
  p_player_ids text[]
)
returns text
language plpgsql
security definer
set search_path = ''
as $function$
declare
  target_chart_id text;
  eligible_count integer;
  submitted_count integer;
begin
  if not public.project_gm_has_club_permission(p_club_id, 'squad_depth:write') then
    raise exception 'Squad Depth write denied.';
  end if;
  if p_player_ids is null then
    raise exception 'Player order is required.';
  end if;
  select count(*), count(distinct submitted.player_id)
    into submitted_count, eligible_count
    from unnest(p_player_ids) as submitted(player_id);
  if submitted_count <> eligible_count then
    raise exception 'Duplicate player in Squad Depth order.';
  end if;
  if not exists (select 1 from public.project_gm_positions where code = p_position_code) then
    raise exception 'Unknown position.';
  end if;
  select count(*) into eligible_count
    from public.project_gm_squad_memberships membership
    join public.project_gm_player_positions player_position
      on player_position.player_id = membership.player_id
   where membership.club_id = p_club_id
     and membership.season_id = p_season_id
     and player_position.position_code = p_position_code
     and player_position.data_status in ('Public', 'Verified');
  if submitted_count > 0 and submitted_count <> eligible_count then
    raise exception 'Squad Depth order must contain every eligible player.';
  end if;
  if exists (
    select 1 from unnest(p_player_ids) submitted(player_id)
    where not exists (
      select 1
      from public.project_gm_squad_memberships membership
      join public.project_gm_player_positions player_position
        on player_position.player_id = membership.player_id
      where membership.club_id = p_club_id
        and membership.season_id = p_season_id
        and membership.player_id = submitted.player_id
        and player_position.position_code = p_position_code
        and player_position.data_status in ('Public', 'Verified')
    )
  ) then
    raise exception 'Ineligible player in Squad Depth order.';
  end if;

  select chart.id into target_chart_id
    from public.project_gm_squad_depth_charts chart
   where chart.club_id = p_club_id and chart.season_id = p_season_id and chart.is_active;
  if target_chart_id is null then
    target_chart_id := 'SDC_V1_' || md5(p_club_id || ':' || p_season_id);
    insert into public.project_gm_squad_depth_charts (
      id, club_id, season_id, data_category, is_active, created_by, updated_by
    ) values (
      target_chart_id, p_club_id, p_season_id, 'InternalData', true, auth.uid(), auth.uid()
    );
  else
    update public.project_gm_squad_depth_charts
       set updated_by = auth.uid(), updated_at = now()
     where id = target_chart_id;
  end if;

  delete from public.project_gm_squad_depth_entries
   where depth_chart_id = target_chart_id and position_code = p_position_code;

  insert into public.project_gm_squad_depth_entries (
    id, depth_chart_id, player_id, position_code, depth_rank,
    data_category, created_by, updated_by
  )
  select
    'SDE_V1_' || md5(target_chart_id || ':' || p_position_code || ':' || ordered.player_id),
    target_chart_id,
    ordered.player_id,
    p_position_code,
    ordered.ordinality::integer,
    'InternalData',
    auth.uid(),
    auth.uid()
  from unnest(p_player_ids) with ordinality as ordered(player_id, ordinality);

  return target_chart_id;
end;
$function$;

revoke all on public.project_gm_squad_depth_charts,
  public.project_gm_squad_depth_entries,
  public.project_gm_squad_depth_v1
from anon, authenticated;

grant select on public.project_gm_squad_depth_charts,
  public.project_gm_squad_depth_entries
to authenticated;
grant select on public.project_gm_squad_depth_v1 to authenticated;

revoke all on function public.project_gm_save_squad_depth_position(text, text, text, text[]) from public;
grant execute on function public.project_gm_save_squad_depth_position(text, text, text, text[]) to authenticated, service_role;

grant select, insert, update, delete on public.project_gm_squad_depth_charts,
  public.project_gm_squad_depth_entries
to service_role;
grant select on public.project_gm_squad_depth_v1 to service_role;

commit;
