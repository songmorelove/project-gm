begin;
lock table public.project_gm_opponent_knowledge,public.project_gm_opponent_reports in access exclusive mode;
do $$begin
 if exists(select 1 from public.project_gm_opponent_knowledge) or exists(select 1 from public.project_gm_opponent_reports) then raise exception 'Refuse rollback: retained internal intelligence';end if;
 if exists(select 1 from public.project_gm_role_assignments where role_id in('ROLE_OPPONENT_READER_V1','ROLE_OPPONENT_EDITOR_V1')) then raise exception 'Refuse rollback: role assignments exist';end if;
 if exists(select 1 from public.project_gm_role_permissions where role_id in('ROLE_OPPONENT_READER_V1','ROLE_OPPONENT_EDITOR_V1') and (permission_code not in('opponent_intelligence:read','opponent_intelligence:write') or (role_id='ROLE_OPPONENT_READER_V1' and permission_code='opponent_intelligence:write'))) then raise exception 'Refuse rollback: unexpected role capability';end if;
 if exists(select 1 from public.project_gm_role_permissions where permission_code in('opponent_intelligence:read','opponent_intelligence:write') and role_id not in('ROLE_OPPONENT_READER_V1','ROLE_OPPONENT_EDITOR_V1')) then raise exception 'Refuse rollback: other roles use capability';end if;
end;$$;
drop function public.project_gm_save_opponent_document(text,text,text,text,jsonb);
drop function public.project_gm_opponent_context(text,text,text,text);
drop table public.project_gm_opponent_reports;
drop table public.project_gm_opponent_knowledge;
drop function public.project_gm_guard_opponent_document();
drop function public.project_gm_validate_opponent_content(jsonb,text);
delete from public.project_gm_role_permissions where role_id in('ROLE_OPPONENT_READER_V1','ROLE_OPPONENT_EDITOR_V1') and permission_code in('opponent_intelligence:read','opponent_intelligence:write');
delete from public.project_gm_roles where id in('ROLE_OPPONENT_READER_V1','ROLE_OPPONENT_EDITOR_V1');
delete from public.project_gm_permissions where code in('opponent_intelligence:read','opponent_intelligence:write');
commit;
