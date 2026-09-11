begin;
-- Guarded removal of ENG016 capability only; never delete operational data.
do $$ begin
 if exists(select 1 from public.project_gm_scouting_watchlist) then raise exception 'Retained ENG016 data: abort rollback';end if;
 if exists(select 1 from public.project_gm_scouting_observations) then raise exception 'Retained ENG016 data: abort rollback';end if;
 if exists(select 1 from public.project_gm_scouting_reports) then raise exception 'Retained ENG016 data: abort rollback';end if;
 if exists(select 1 from public.project_gm_recruitment_cases) then raise exception 'Retained ENG016 data: abort rollback';end if;
 if exists(select 1 from public.project_gm_role_assignments where role_id in ('ROLE_SCOUTING_READER_V1','ROLE_SCOUTING_EDITOR_V1','ROLE_RECRUITMENT_READER_V1','ROLE_RECRUITMENT_EDITOR_V1')) then raise exception 'Retained ENG016 assignments';end if;
 if (select count(*) from public.project_gm_role_permissions where role_id in ('ROLE_SCOUTING_READER_V1','ROLE_SCOUTING_EDITOR_V1','ROLE_RECRUITMENT_READER_V1','ROLE_RECRUITMENT_EDITOR_V1') or permission_code in ('scouting:read','scouting:write','recruitment:read','recruitment:write'))<>6 then raise exception 'Unexpected permission dependencies';end if;
end $$;
drop function public.project_gm_scouting_context(text,text),public.project_gm_save_scouting_record(text,text,jsonb);
drop table public.project_gm_scouting_watchlist;
drop table public.project_gm_scouting_observations;
drop table public.project_gm_scouting_reports;
drop table public.project_gm_recruitment_cases;
drop function public.project_gm_guard_scouting(),public.project_gm_validate_scouting(text,jsonb);
delete from public.project_gm_role_permissions where role_id in ('ROLE_SCOUTING_READER_V1','ROLE_SCOUTING_EDITOR_V1','ROLE_RECRUITMENT_READER_V1','ROLE_RECRUITMENT_EDITOR_V1');
delete from public.project_gm_roles where id in ('ROLE_SCOUTING_READER_V1','ROLE_SCOUTING_EDITOR_V1','ROLE_RECRUITMENT_READER_V1','ROLE_RECRUITMENT_EDITOR_V1');
delete from public.project_gm_permissions where code in ('scouting:read','scouting:write','recruitment:read','recruitment:write');
commit;
