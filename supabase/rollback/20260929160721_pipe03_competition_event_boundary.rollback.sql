-- Empty-foundation rollback only. Never discard published data by rollback.
do $$ begin
  if exists(select 1 from public.project_gm_edition_audiences)
    or exists(select 1 from public.project_gm_competition_events)
    or exists(select 1 from public.project_gm_competition_event_revisions)
    or exists(select 1 from public.project_gm_event_report_links)
    or exists(select 1 from public.project_gm_club_event_links) then
    raise exception 'Boundary contains data; explicit reviewed data migration required' using errcode='23514';
  end if;
end $$;
drop table public.project_gm_club_event_links;
alter table public.project_gm_matches drop constraint gm_event_private_fixture_key;
drop table public.project_gm_event_report_links;
drop table public.project_gm_competition_event_revisions;
drop function public.project_gm_guard_event_revision();
drop table public.project_gm_competition_events;
drop function public.project_gm_guard_event_identity();
drop table public.project_gm_edition_audiences;
