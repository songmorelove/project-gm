begin;
-- Capability rollback only; no data or assignment cleanup is implicit.
do $$ begin
 if exists(select 1 from public.project_gm_training_sessions) or exists(select 1 from public.project_gm_training_session_blocks) or exists(select 1 from public.project_gm_training_participation) or exists(select 1 from public.project_gm_football_operations_events) then raise exception 'Retained ENG017 data';end if;
 if exists(select 1 from public.project_gm_role_assignments where role_id in ('ROLE_TRAINING_READER_V1','ROLE_TRAINING_EDITOR_V1','ROLE_FOOTBALL_OPERATIONS_READER_V1','ROLE_FOOTBALL_OPERATIONS_EDITOR_V1')) then raise exception 'Retained ENG017 assignments';end if;
 if (select count(*) from public.project_gm_role_permissions where role_id in ('ROLE_TRAINING_READER_V1','ROLE_TRAINING_EDITOR_V1','ROLE_FOOTBALL_OPERATIONS_READER_V1','ROLE_FOOTBALL_OPERATIONS_EDITOR_V1') or permission_code in ('training:read','training:write','football_operations:read','football_operations:write'))<>6 then raise exception 'Unexpected permission dependencies';end if;
end $$;
drop function public.project_gm_training_context(text,text),public.project_gm_save_training_record(text,text,jsonb);
drop view public.project_gm_training_sessions_v1;
drop table public.project_gm_training_participation,public.project_gm_training_session_blocks;
drop table public.project_gm_training_sessions,public.project_gm_football_operations_events;
drop function public.project_gm_validate_training(text,jsonb);
delete from public.project_gm_role_permissions where role_id in ('ROLE_TRAINING_READER_V1','ROLE_TRAINING_EDITOR_V1','ROLE_FOOTBALL_OPERATIONS_READER_V1','ROLE_FOOTBALL_OPERATIONS_EDITOR_V1');
delete from public.project_gm_roles where id in ('ROLE_TRAINING_READER_V1','ROLE_TRAINING_EDITOR_V1','ROLE_FOOTBALL_OPERATIONS_READER_V1','ROLE_FOOTBALL_OPERATIONS_EDITOR_V1');
delete from public.project_gm_permissions where code in ('training:read','training:write','football_operations:read','football_operations:write');
commit;
