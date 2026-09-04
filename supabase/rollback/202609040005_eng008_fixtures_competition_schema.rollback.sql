begin;

revoke select on public.project_gm_fixture_v1,
  public.project_gm_competition_context_v1,
  public.project_gm_competitions,
  public.project_gm_competition_seasons,
  public.project_gm_competition_participants,
  public.project_gm_matches
from authenticated;

drop view if exists public.project_gm_competition_context_v1;
drop view if exists public.project_gm_fixture_v1;

drop policy if exists project_gm_source_records_fixture_read on public.project_gm_source_records;
drop policy if exists project_gm_seasons_fixture_read on public.project_gm_seasons;
drop policy if exists project_gm_clubs_fixture_context_read on public.project_gm_clubs;
drop policy if exists project_gm_competition_participants_fixture_read on public.project_gm_competition_participants;
drop policy if exists project_gm_competition_seasons_fixture_read on public.project_gm_competition_seasons;
drop policy if exists project_gm_competitions_fixture_read on public.project_gm_competitions;
drop policy if exists project_gm_matches_fixture_read on public.project_gm_matches;

drop table if exists public.project_gm_fixture_import_runs;
drop table if exists public.project_gm_matches;
drop table if exists public.project_gm_competition_participants;
drop table if exists public.project_gm_competition_seasons;
drop table if exists public.project_gm_competitions;

delete from public.project_gm_role_permissions
where role_id = 'ROLE_SQUAD_READER_V1' and permission_code = 'fixtures:read';
delete from public.project_gm_permissions where code = 'fixtures:read';

delete from public.project_gm_clubs where id like 'CLB_ENG008_%';
delete from public.project_gm_source_records where id = 'SRC_ENG008_001';

commit;
