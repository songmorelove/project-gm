begin;
do $$begin
 if exists(select 1 from public.project_gm_ingestion_runs) or exists(select 1 from public.project_gm_ingestion_observations) or exists(select 1 from public.project_gm_ingestion_items) then raise exception 'Retained ENG018 audit data; explicit exact-ID cleanup required';end if;
end$$;
drop function public.project_gm_ingestion_health();
drop view public.project_gm_ingestion_health_v1;
drop function public.project_gm_expire_ingestion();
drop function public.project_gm_finish_ingestion(uuid,text);
drop function public.project_gm_start_ingestion(text,text,jsonb,text,uuid);
drop function public.project_gm_ingestion_state_hash();
drop table public.project_gm_ingestion_items;
drop table public.project_gm_ingestion_observations;
drop table public.project_gm_ingestion_runs;
commit;
