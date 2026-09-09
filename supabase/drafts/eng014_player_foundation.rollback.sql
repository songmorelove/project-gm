-- LOCAL ONLY rollback proposal; no provider execution authorized. No CASCADE.
begin;
do $$declare t text; occupied boolean; begin
 foreach t in array array['source_identity_policies','player_observations','player_source_identities','player_alias_evidence','player_fact_evidence','player_membership_evidence','player_position_evidence'] loop
 execute format('select exists(select 1 from public.project_gm_%I)',t) into occupied;
 if occupied then raise exception 'Rollback blocked: ENG014 data remains'; end if;
 end loop;
 if exists(select 1 from public.project_gm_players where full_name is null or nationality is null or preferred_foot is null) then raise exception 'Rollback blocked: nullable Player facts remain'; end if;
end $$;
drop view public.project_gm_player_fact_conflicts_v1;
drop trigger gm14_edition_scope on public.project_gm_competition_edition_details;
drop table public.project_gm_player_position_evidence,public.project_gm_player_membership_evidence,public.project_gm_player_fact_evidence,public.project_gm_player_alias_evidence,public.project_gm_player_source_identities;
drop table public.project_gm_player_observations;
drop table public.project_gm_source_identity_policies;
drop function public.project_gm_validate_player_foundation();
alter table public.project_gm_players drop constraint gm14_player_display_name;
alter table public.project_gm_players alter column full_name set not null;
alter table public.project_gm_players alter column nationality set not null;
alter table public.project_gm_players alter column preferred_foot set not null;
commit;
