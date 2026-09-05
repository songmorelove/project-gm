begin;

revoke execute on function public.project_gm_save_squad_depth_position(text, text, text, text[]) from authenticated, service_role;
drop function if exists public.project_gm_save_squad_depth_position(text, text, text, text[]);
drop view if exists public.project_gm_squad_depth_v1;
drop table if exists public.project_gm_squad_depth_entries;
drop table if exists public.project_gm_squad_depth_charts;
drop function if exists public.project_gm_guard_squad_depth_entry();
drop function if exists public.project_gm_guard_squad_depth_chart();

delete from public.project_gm_role_permissions
where role_id = 'ROLE_SQUAD_EDITOR_V1'
   or (role_id = 'ROLE_SQUAD_READER_V1' and permission_code = 'squad_depth:read');
delete from public.project_gm_roles where id = 'ROLE_SQUAD_EDITOR_V1';
delete from public.project_gm_permissions where code in ('squad_depth:read', 'squad_depth:write');

commit;
