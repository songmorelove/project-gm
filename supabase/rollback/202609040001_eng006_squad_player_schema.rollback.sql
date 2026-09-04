-- NON-PRODUCTION ONLY. This removes the entire ENG-006 canonical slice.
begin;
drop view if exists public.project_gm_squad_season_v1;
drop view if exists public.project_gm_squad_player_v1;
drop table if exists public.project_gm_import_runs;
drop table if exists public.project_gm_contracts;
drop table if exists public.project_gm_squad_memberships;
drop table if exists public.project_gm_player_positions;
drop table if exists public.project_gm_positions;
drop table if exists public.project_gm_player_aliases;
drop table if exists public.project_gm_players;
drop table if exists public.project_gm_seasons;
drop table if exists public.project_gm_clubs;
drop table if exists public.project_gm_source_records;
commit;
