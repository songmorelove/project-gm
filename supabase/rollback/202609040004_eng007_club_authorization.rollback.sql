begin;

revoke all on public.project_gm_my_authorization_v1 from authenticated;
revoke select on public.project_gm_source_records,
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
from authenticated;

drop policy if exists project_gm_source_records_squad_read on public.project_gm_source_records;
drop policy if exists project_gm_contracts_squad_read on public.project_gm_contracts;
drop policy if exists project_gm_positions_squad_read on public.project_gm_positions;
drop policy if exists project_gm_player_positions_squad_read on public.project_gm_player_positions;
drop policy if exists project_gm_player_aliases_squad_read on public.project_gm_player_aliases;
drop policy if exists project_gm_players_squad_read on public.project_gm_players;
drop policy if exists project_gm_squad_memberships_squad_read on public.project_gm_squad_memberships;
drop policy if exists project_gm_seasons_squad_read on public.project_gm_seasons;
drop policy if exists project_gm_clubs_squad_read on public.project_gm_clubs;

drop view if exists public.project_gm_my_authorization_v1;
drop function if exists public.project_gm_has_club_permission(text, text);
drop table if exists public.project_gm_role_assignments;
drop table if exists public.project_gm_club_memberships;
drop table if exists public.project_gm_role_permissions;
drop table if exists public.project_gm_permissions;
drop table if exists public.project_gm_roles;
drop table if exists public.project_gm_users;

commit;
