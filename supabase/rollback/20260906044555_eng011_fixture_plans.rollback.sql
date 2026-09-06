begin;
-- DESTRUCTIVE. Separate Product Owner approval required. Never run as deployment repair.
drop view public.project_gm_fixture_plans_v1;
drop function public.project_gm_save_fixture_plan(text,text,text,jsonb);
drop trigger eng011_master_phase_owner on public.project_gm_tactic_phases;
drop trigger eng011_board_owner on public.project_gm_tactical_boards;
drop trigger eng011_match_scope on public.project_gm_fixture_tactical_plans;
drop function public.project_gm_eng011_board_owner_guard();
drop function public.project_gm_eng011_match_scope_guard();
-- Delete only fixture-owned boards; cascades their frames/markers/phase links.
delete from public.project_gm_tactical_boards where fixture_plan_id is not null;
drop table public.project_gm_fixture_plan_phases;
drop table public.project_gm_fixture_plan_roster;
drop policy project_gm_tactical_boards_read on public.project_gm_tactical_boards;
create policy project_gm_tactical_boards_read on public.project_gm_tactical_boards for select to authenticated using (public.project_gm_has_club_permission(club_id,'tactics:read'));
drop policy project_gm_tactical_board_frames_read on public.project_gm_tactical_board_frames;
create policy project_gm_tactical_board_frames_read on public.project_gm_tactical_board_frames for select to authenticated using (exists(select 1 from public.project_gm_tactical_boards b where b.id=board_id and public.project_gm_has_club_permission(b.club_id,'tactics:read')));
drop policy project_gm_tactical_board_objects_read on public.project_gm_tactical_board_objects;
create policy project_gm_tactical_board_objects_read on public.project_gm_tactical_board_objects for select to authenticated using (exists(select 1 from public.project_gm_tactical_boards b where b.id=board_id and public.project_gm_has_club_permission(b.club_id,'tactics:read')));
alter table public.project_gm_tactical_boards drop constraint eng011_board_plan_fk;
alter table public.project_gm_tactical_boards drop constraint eng011_board_plan_unique;
drop index public.eng011_board_plan_idx;
alter table public.project_gm_tactical_boards drop column fixture_plan_id;
drop table public.project_gm_fixture_tactical_plans;
delete from public.project_gm_role_assignments where role_id in ('ROLE_MATCH_PREP_READER_V1','ROLE_MATCH_PREP_EDITOR_V1');
delete from public.project_gm_role_permissions where role_id in ('ROLE_MATCH_PREP_READER_V1','ROLE_MATCH_PREP_EDITOR_V1');
delete from public.project_gm_roles where id in ('ROLE_MATCH_PREP_READER_V1','ROLE_MATCH_PREP_EDITOR_V1');
delete from public.project_gm_permissions where code in ('match_plan:read','match_plan:write');
commit;
