-- ENG-012: membership metadata is not permission to read football/internal data.
-- No workspace, membership, role assignment or football fact is seeded here.
begin;

create policy project_gm_clubs_workspace_metadata_read
on public.project_gm_clubs for select to authenticated
using (exists (
  select 1 from public.project_gm_club_memberships m
  join public.project_gm_users u on u.auth_user_id = m.auth_user_id
  where m.club_id = project_gm_clubs.id
    and m.auth_user_id = (select auth.uid())
    and m.status = 'active' and u.is_active
));

create policy project_gm_seasons_workspace_metadata_read
on public.project_gm_seasons for select to authenticated
using (exists (
  select 1 from public.project_gm_club_memberships m
  join public.project_gm_users u on u.auth_user_id = m.auth_user_id
  where m.club_id = project_gm_seasons.club_id
    and m.auth_user_id = (select auth.uid())
    and m.status = 'active' and u.is_active
));

create view public.project_gm_my_workspaces_v1
with (security_invoker = true)
as
select u.auth_user_id, m.id as membership_id, c.id as club_id,
  c.name as club_name, s.id as season_id, s.label as season_label
from public.project_gm_users u
join public.project_gm_club_memberships m on m.auth_user_id = u.auth_user_id
join public.project_gm_clubs c on c.id = m.club_id
-- V1 exposes one supported season per club, selected deterministically.
-- A club without a season is not yet an operable workspace.
join lateral (
  select season.id, season.label
  from public.project_gm_seasons season
  where season.club_id = c.id
  order by season.cutoff_date desc, season.id asc
  limit 1
) s on true
where u.auth_user_id = (select auth.uid()) and u.is_active and m.status = 'active';

revoke all on public.project_gm_my_workspaces_v1 from public, anon, authenticated;
grant select on public.project_gm_my_workspaces_v1 to authenticated;
commit;
