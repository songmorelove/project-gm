-- Validation only: user-authorized report 35 identity pilot, 2026-09-27.
-- Caller appends ROLLBACK for rehearsal or COMMIT after verified preview.
begin;
lock table public.project_gm_players in share row exclusive mode;
create temporary table pipe03_before on commit drop as select md5(jsonb_agg(to_jsonb(p) order by id)::text) digest from public.project_gm_players p;
create temporary table pipe03_input(id text,name text,dob date,side text,shirt integer) on commit drop;
insert into pipe03_input values
('PLY_000031','EVSON PATRICIO VASCONCELOS DO NASCIMENTO','1990-12-09','home',5),
('PLY_000032','MERITAN SHABANI','1999-03-15','home',10),
('PLY_000033','TIAGO OLIVEIRA DE SOUZA','1988-02-05','home',70),
('PLY_000034','ANDRE LUIS LEITE','1986-02-19','home',77),
('PLY_000035','KENTO NAGASAKI','1990-06-05','away',7),
('PLY_000036','KAINA NUNES DA SILVA AMARANTE','1997-05-31','away',9),
('PLY_000037','TAKU ITO','1993-10-08','away',10),
('PLY_000038','VICTOR CLEMENTE DE OLIVEIRA CAPINAN','1995-10-26','away',95);
do $$ begin
 if (select count(*) from public.project_gm_players)<>30 then raise exception 'Player inventory changed; re-review'; end if;
 if exists(select 1 from public.project_gm_players p join pipe03_input i on p.id=i.id or lower(p.name)=lower(i.name) or p.date_of_birth=i.dob) then raise exception 'Identity candidate exists; review'; end if;
 if exists(select 1 from public.project_gm_source_records where id='SRC_PIPE03_MATCH35') then raise exception 'Batch already exists; read instead of replay'; end if;
end $$;
insert into public.project_gm_source_records(id,source_name,source_url,data_category,retrieved_at)
values('SRC_PIPE03_MATCH35','Thai League report 35 identity review','https://competition.tl.prod.c0d1um.io/media/tmp/2-e2556124-3032-4698-ae0e-5a055c48608f.pdf','PublicFact','2026-09-26T00:00:00Z');
insert into public.project_gm_source_identity_policies(id,namespace,rights,reference)
values('SRC_PIPE03_MATCH35','thaileague:2026-27:226:35:review','OfficialApproved','Owner approved validation pilot; official Starting List visually reviewed 2026-09-27; no redistribution license asserted');
insert into public.project_gm_players(id,name,full_name,date_of_birth,last_updated_at)
select id,name,name,dob,current_timestamp from pipe03_input;
insert into public.project_gm_player_observations(id,source_id,source_player_id,reference,observed_at,player_id,state,review_basis,review_reference,observed_name)
select 'OBS_PIPE03_'||id,'SRC_PIPE03_MATCH35',null,
 'match35:'||side||':'||shirt,'2026-09-27T00:00:00Z',id,'Verified','IndependentEvidence',
 'Starting List name+DOB visually checked; sha256 fb35e2d5d6c5375cb90cee3da3b315113ad54092cffdf20042b4516f85356e11; same full name, shirt and club in reviewed report and season roster; docs/PIPE03_IDENTITY_IMPORT.md',name
from pipe03_input;
insert into public.project_gm_player_fact_evidence(id,player_id,observation_id,field,value,state)
select 'FACT_PIPE03_NAME_'||id,id,'OBS_PIPE03_'||id,'officialName',to_jsonb(name),'Verified' from pipe03_input
union all select 'FACT_PIPE03_DOB_'||id,id,'OBS_PIPE03_'||id,'dob',to_jsonb(dob::text),'Verified' from pipe03_input;
do $$ begin
 if (select digest from pipe03_before) is distinct from (select md5(jsonb_agg(to_jsonb(p) order by id)::text) from public.project_gm_players p where id not in(select id from pipe03_input)) then raise exception 'Baseline changed'; end if;
end $$;
select jsonb_build_object('insertedPlayers',(select count(*) from public.project_gm_players where id in(select id from pipe03_input)),
 'observations',(select count(*) from public.project_gm_player_observations where source_id='SRC_PIPE03_MATCH35'),
 'facts',(select count(*) from public.project_gm_player_fact_evidence where observation_id like 'OBS_PIPE03_%'),
 'baselineUnchanged',true,'totalPlayers',(select count(*) from public.project_gm_players)) as preview;
