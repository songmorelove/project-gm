-- LOCAL rollback preparation only. Requires separate authorization on a provider.
-- Refuses removal if any new catalogue contains data or a global edition remains.
begin;
do $$ declare t text; occupied boolean; begin
  foreach t in array array['foundation_evidence','countries','football_seasons','competition_details','competition_edition_details',
    'club_details','club_aliases','competition_stages','competition_groups','participant_evidence','group_memberships'] loop
    execute format('select exists(select 1 from public.%I)', 'project_gm_'||t) into occupied;
    if occupied then raise exception 'Rollback blocked: % contains data',t; end if;
  end loop;
  if exists(select 1 from public.project_gm_competition_seasons where season_id is null) then
    raise exception 'Rollback blocked: global editions exist';
  end if;
end $$;
drop view public.project_gm_competition_foundation_v1;
drop policy gm13_clubs_reference_read on public.project_gm_clubs;
drop policy gm13_competitions_reference_read on public.project_gm_competitions;
drop policy gm13_editions_reference_read on public.project_gm_competition_seasons;
drop policy gm13_participants_reference_read on public.project_gm_competition_participants;
drop policy gm13_sources_reference_read on public.project_gm_source_records;
drop table public.project_gm_group_memberships;
drop table public.project_gm_participant_evidence;
drop table public.project_gm_competition_groups;
drop table public.project_gm_competition_stages;
drop table public.project_gm_club_aliases;
drop table public.project_gm_club_details;
drop table public.project_gm_competition_edition_details;
drop table public.project_gm_competition_details;
drop table public.project_gm_football_seasons;
drop table public.project_gm_countries;
drop table public.project_gm_foundation_evidence;
drop function public.project_gm_guard_foundation_structure();
drop function public.project_gm_guard_foundation_coverage();
drop function public.project_gm_can_read_foundation();
alter table public.project_gm_competition_seasons drop constraint gm13_edition_competition_key;
alter table public.project_gm_competition_seasons alter column season_id set not null;
commit;
