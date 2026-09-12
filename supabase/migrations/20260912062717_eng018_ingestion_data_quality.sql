begin;
-- System data operations only. Match-only policy: no canonical INSERT/UPDATE.
create table public.project_gm_ingestion_runs(
 id uuid primary key default gen_random_uuid(),
 source_id text not null references public.project_gm_source_records(id),
 source_version text not null check(length(source_version) between 1 and 120),
 dataset text not null default 'IDENTITY_MATCH_V1' check(dataset='IDENTITY_MATCH_V1'),
 policy text not null default 'ENG018_MATCH_ONLY_V1' check(policy='ENG018_MATCH_ONLY_V1'),
 trigger_type text not null check(trigger_type in ('MANUAL','REPLAY','TEST')),
 replay_of uuid references public.project_gm_ingestion_runs(id),
 input_hash text not null check(input_hash~'^[a-f0-9]{64}$'),
 canonical_hash text not null check(canonical_hash~'^[a-f0-9]{64}$'),
 input jsonb not null check(jsonb_typeof(input)='array' and jsonb_array_length(input) between 1 and 100),
 started_at timestamptz not null default clock_timestamp(), finished_at timestamptz,
 lease_until timestamptz not null default clock_timestamp()+interval '5 minutes',
 actor text not null default 'APPROVED_SYSTEM' check(actor='APPROVED_SYSTEM'),
 status text not null default 'RUNNING' check(status in ('RUNNING','SUCCEEDED','PARTIAL','FAILED')),
 error_code text check(error_code in ('SOURCE','PARSING','VALIDATION','IDENTITY','CANONICAL_CHANGED','DATABASE','AUTHORIZATION','CONFIGURATION','EXECUTION','LEASE_EXPIRED')),
 counts jsonb not null default '{"MATCHED":0,"NO_CHANGE":0,"UNRESOLVED":0,"CONFLICT":0,"REJECTED":0,"APPLIED":0}',
 check((status='RUNNING' and finished_at is null) or (status<>'RUNNING' and finished_at is not null))
);
create unique index gm18_active_input on public.project_gm_ingestion_runs(source_id,input_hash) where status='RUNNING';
create index gm18_source_recent on public.project_gm_ingestion_runs(source_id,started_at desc);
create index gm18_replay on public.project_gm_ingestion_runs(replay_of);
create table public.project_gm_ingestion_observations(
 id uuid primary key default gen_random_uuid(), source_id text not null references public.project_gm_source_records(id),
 content_hash text not null check(content_hash~'^[a-f0-9]{64}$'), content jsonb not null,
 first_run_id uuid not null references public.project_gm_ingestion_runs(id),
 category text not null default 'Unknown' check(category='Unknown'),
 unique(source_id,content_hash)
);
create index gm18_first_run on public.project_gm_ingestion_observations(first_run_id);
create table public.project_gm_ingestion_items(
 run_id uuid not null references public.project_gm_ingestion_runs(id),
 ordinal integer not null check(ordinal between 1 and 100),
 observation_id uuid not null references public.project_gm_ingestion_observations(id),
 outcome text not null check(outcome in ('MATCHED','NO_CHANGE','UNRESOLVED','CONFLICT','REJECTED')),
 canonical_id text, dq_category text check(dq_category in ('IDENTITY','REQUIRED_DATA','RELATIONSHIP','CONFLICT','DUPLICATE','FRESHNESS','PARSING')),
 severity text not null check(severity in ('INFO','WARNING','ERROR','BLOCKING')),
 reason text not null check(reason in ('EXACT_ID_AND_FACT','UNCHANGED','DUPLICATE_INPUT','UNRESOLVED_ID','INVALID_INPUT','MISSING_NAME','INVALID_RELATIONSHIP','FACT_CONFLICT','PROVIDER_CONFLICT','STALE_OBSERVATION')),
 primary key(run_id,ordinal)
);
create index gm18_observation on public.project_gm_ingestion_items(observation_id);
alter table public.project_gm_ingestion_runs enable row level security;
alter table public.project_gm_ingestion_observations enable row level security;
alter table public.project_gm_ingestion_items enable row level security;
revoke all on public.project_gm_ingestion_runs,public.project_gm_ingestion_observations,public.project_gm_ingestion_items from public,anon,authenticated,service_role;
-- Service role is a system boundary, never a Club permission. RLS has no Club policies.
grant select on public.project_gm_ingestion_runs,public.project_gm_ingestion_observations,public.project_gm_ingestion_items to service_role;

create function public.project_gm_ingestion_state_hash() returns text language sql stable security definer set search_path='' as $$
 select encode(sha256(convert_to(jsonb_build_object(
 'clubs',(select coalesce(jsonb_agg(jsonb_build_object('id',id,'name',name) order by id),'[]') from public.project_gm_clubs),
 'players',(select coalesce(jsonb_agg(jsonb_build_object('id',id,'name',name,'date',date_of_birth) order by id),'[]') from public.project_gm_players),
 'matches',(select coalesce(jsonb_agg(to_jsonb(m) order by id),'[]') from public.project_gm_matches m),
 'mappings',(select coalesce(jsonb_agg(to_jsonb(m) order by source_id,source_player_id),'[]') from public.project_gm_player_source_identities m),
 'seasons',(select coalesce(jsonb_agg(to_jsonb(s) order by id),'[]') from public.project_gm_seasons s),
 'participants',(select coalesce(jsonb_agg(to_jsonb(p) order by competition_season_id,club_id),'[]') from public.project_gm_competition_participants p)
 )::text,'UTF8')),'hex');
$$;
create function public.project_gm_start_ingestion(p_source text,p_version text,p_input jsonb,p_trigger text,p_replay uuid default null)
returns jsonb language plpgsql security definer set search_path='' as $$
declare h text; c text; r public.project_gm_ingestion_runs; item jsonb; k text; v jsonb;
begin
 if not exists(select 1 from public.project_gm_source_identity_policies where id=p_source and rights in ('OfficialApproved','Licensed','SyntheticLocal')) then raise exception 'Source approval policy required' using errcode='42501';end if;
 if p_source is null or p_version is null or p_trigger is null or p_input is null or p_trigger not in ('MANUAL','TEST','REPLAY')
 or length(p_version) not between 1 and 120 or p_version~*'(secret|password|token|https?://|api.?key|eyJ)'
 or jsonb_typeof(p_input)<>'array' or jsonb_array_length(p_input) not between 1 and 100 then raise exception 'Invalid bounded input';end if;
 for item in select value from jsonb_array_elements(p_input) loop
  if jsonb_typeof(item)<>'object' or (select count(*) from jsonb_object_keys(item))<>12 or coalesce(item->>'kind','') not in ('CLUB','PLAYER','MATCH','INVALID') then raise exception 'Invalid shape';end if;
  for k,v in select * from jsonb_each(item) loop
   if k not in ('kind','canonicalId','providerId','name','date','clubId','seasonId','editionId','homeId','awayId','observedOn','issue')
    or (v<>'null'::jsonb and (jsonb_typeof(v)<>'string' or length(v#>>'{}')>120 or v#>>'{}'~*'(sb_secret_|sbp_|eyJ[A-Za-z0-9_-]{12,}|password|access_token|refresh_token|api.?key|https?://|postgresql?://|-----BEGIN)')) then raise exception 'Unsafe input';end if;
  end loop;
  if item->>'issue' is not null and item->>'issue'<>'PARSING' then raise exception 'Invalid issue';end if;
 end loop;
 if p_replay is not null and not exists(select 1 from public.project_gm_ingestion_runs where id=p_replay and source_id=p_source and status<>'RUNNING') then raise exception 'Invalid replay lineage';end if;
 if (p_trigger='REPLAY')<>(p_replay is not null) then raise exception 'Replay reference required';end if;
 h:=encode(sha256(convert_to(jsonb_build_object('version',p_version,'policy','ENG018_MATCH_ONLY_V1','input',p_input)::text,'UTF8')),'hex');
 perform pg_advisory_xact_lock(hashtextextended(p_source||h,0));
 select * into r from public.project_gm_ingestion_runs where source_id=p_source and input_hash=h and status='RUNNING';
 if found then return jsonb_build_object('id',r.id,'status',r.status,'reused',true,'leaseExpired',r.lease_until<clock_timestamp());end if;
 c:=public.project_gm_ingestion_state_hash();
 insert into public.project_gm_ingestion_runs(source_id,source_version,trigger_type,replay_of,input_hash,canonical_hash,input)
 values(p_source,p_version,p_trigger,p_replay,h,c,p_input) returning * into r;
 return jsonb_build_object('id',r.id,'status',r.status,'reused',false);
end$$;

create function public.project_gm_finish_ingestion(p_run uuid,p_error text default null)
returns jsonb language plpgsql security definer set search_path='' as $$
declare r public.project_gm_ingestion_runs; item jsonb; i integer:=0; obs uuid; h text; mapped text; cid text; actual_name text; actual_date text;
 outcome text; cat text; sev text; reason text; previous text; summary jsonb; m public.project_gm_matches;
begin
 select * into r from public.project_gm_ingestion_runs where id=p_run for update;
 if not found then raise exception 'Unknown run';end if;
 if r.status<>'RUNNING' then return jsonb_build_object('id',r.id,'status',r.status,'counts',r.counts,'reused',true,'error',r.error_code);end if;
 if p_error is not null and p_error not in ('SOURCE','PARSING','VALIDATION','IDENTITY','DATABASE','AUTHORIZATION','CONFIGURATION','EXECUTION') then raise exception 'Invalid failure';end if;
 if r.lease_until<clock_timestamp() then p_error:='LEASE_EXPIRED';end if;
 -- Bounded consistent comparison; no canonical DML is implemented.
 lock table public.project_gm_clubs,public.project_gm_players,public.project_gm_matches,public.project_gm_player_source_identities,public.project_gm_seasons,public.project_gm_competition_participants in share mode;
 if p_error is null and r.canonical_hash<>public.project_gm_ingestion_state_hash() then p_error:='CANONICAL_CHANGED';end if;
 if p_error is not null then
  update public.project_gm_ingestion_runs set status='FAILED',error_code=p_error,finished_at=clock_timestamp() where id=p_run;
  return jsonb_build_object('id',p_run,'status','FAILED','error',p_error,'counts',r.counts);
 end if;
 for item in select value from jsonb_array_elements(r.input) loop
  i:=i+1; cid:=item->>'canonicalId';mapped:=null;actual_name:=null;actual_date:=null;
  outcome:='MATCHED';cat:=null;sev:='INFO';reason:='EXACT_ID_AND_FACT';
  h:=encode(sha256(convert_to(item::text,'UTF8')),'hex');
  insert into public.project_gm_ingestion_observations(source_id,content_hash,content,first_run_id) values(r.source_id,h,item,p_run) on conflict(source_id,content_hash) do nothing;
  select id into obs from public.project_gm_ingestion_observations where source_id=r.source_id and content_hash=h;
  if item->>'kind'='INVALID' or item->>'issue' is not null then outcome:='REJECTED';cat:='PARSING';sev:='ERROR';reason:='INVALID_INPUT';
  else
   if item->>'kind'='PLAYER' and item->>'providerId' is not null and exists(select 1 from jsonb_array_elements(r.input) candidate where candidate->>'kind'='PLAYER' and candidate->>'providerId'=item->>'providerId' and candidate->>'canonicalId' is distinct from item->>'canonicalId') then
    outcome:='CONFLICT';cat:='IDENTITY';sev:='BLOCKING';reason:='PROVIDER_CONFLICT';
   end if;
   if outcome='MATCHED' and item->>'kind'='PLAYER' and item->>'providerId' is not null then
    select player_id into mapped from public.project_gm_player_source_identities where source_id=r.source_id and source_player_id=item->>'providerId';
    if mapped is null then cid:=null;
    elsif cid is not null and mapped<>cid then outcome:='CONFLICT';cat:='CONFLICT';sev:='BLOCKING';reason:='PROVIDER_CONFLICT';
    else cid:=mapped;end if;
   end if;
   if outcome='MATCHED' then
    if item->>'kind'='CLUB' then select name into actual_name from public.project_gm_clubs where id=cid;
    elsif item->>'kind'='PLAYER' then select name,date_of_birth::text into actual_name,actual_date from public.project_gm_players where id=cid;
    elsif item->>'kind'='MATCH' then select * into m from public.project_gm_matches where id=cid; if found then actual_name:='MATCH';actual_date:=(m.kickoff_at at time zone 'UTC')::date::text;end if;
    end if;
    if actual_name is null then outcome:='UNRESOLVED';cat:='IDENTITY';sev:='BLOCKING';reason:='UNRESOLVED_ID';cid:=null;
    elsif item->>'kind'<>'MATCH' and coalesce(btrim(item->>'name'),'')='' then outcome:='REJECTED';cat:='REQUIRED_DATA';sev:='ERROR';reason:='MISSING_NAME';
    elsif (item->>'kind'<>'MATCH' and item->>'name'<>actual_name) or (item->>'date' is not null and item->>'date' is distinct from actual_date)
      or (item->>'kind'='MATCH' and ((item->>'homeId') is distinct from m.home_club_id or (item->>'awayId') is distinct from m.away_club_id))
    then outcome:='CONFLICT';cat:='CONFLICT';sev:='BLOCKING';reason:='FACT_CONFLICT';
    end if;
   end if;
   if outcome='MATCHED' and (
    (item->>'kind'='MATCH' and item->>'clubId' is not null and item->>'clubId' not in (m.home_club_id,m.away_club_id)) or
    (item->>'kind'='MATCH' and item->>'editionId' is not null and item->>'editionId'<>m.competition_season_id) or
    (item->>'clubId' is not null and not exists(select 1 from public.project_gm_clubs where id=item->>'clubId')) or
    (item->>'seasonId' is not null and not exists(select 1 from public.project_gm_seasons where id=item->>'seasonId' and (item->>'clubId' is null or club_id=item->>'clubId'))) or
    (item->>'editionId' is not null and not exists(select 1 from public.project_gm_competition_participants where competition_season_id=item->>'editionId' and club_id=item->>'clubId'))
   ) then outcome:='REJECTED';cat:='RELATIONSHIP';sev:='ERROR';reason:='INVALID_RELATIONSHIP';end if;
   if outcome='MATCHED' and item->>'observedOn' is not null then
    begin
     if to_char((item->>'observedOn')::date,'YYYY-MM-DD')<>item->>'observedOn' then raise exception 'date';end if;
     if (item->>'observedOn')::date<current_date-365 then outcome:='UNRESOLVED';cat:='FRESHNESS';sev:='WARNING';reason:='STALE_OBSERVATION';end if;
    exception when others then outcome:='REJECTED';cat:='REQUIRED_DATA';sev:='ERROR';reason:='INVALID_INPUT';end;
   end if;
  end if;
  if outcome='MATCHED' then
   if exists(select 1 from public.project_gm_ingestion_items where run_id=p_run and observation_id=obs) then outcome:='NO_CHANGE';cat:='DUPLICATE';reason:='DUPLICATE_INPUT';
   elsif exists(select 1 from public.project_gm_ingestion_items x join public.project_gm_ingestion_runs old on old.id=x.run_id where x.observation_id=obs and old.canonical_hash=r.canonical_hash and x.outcome in ('MATCHED','NO_CHANGE')) then outcome:='NO_CHANGE';reason:='UNCHANGED';end if;
  end if;
  insert into public.project_gm_ingestion_items values(p_run,i,obs,outcome,cid,cat,sev,reason);
 end loop;
 select jsonb_build_object('MATCHED',count(*) filter(where x.outcome='MATCHED'),'NO_CHANGE',count(*) filter(where x.outcome='NO_CHANGE'),'UNRESOLVED',count(*) filter(where x.outcome='UNRESOLVED'),'CONFLICT',count(*) filter(where x.outcome='CONFLICT'),'REJECTED',count(*) filter(where x.outcome='REJECTED'),'APPLIED',0) into summary from public.project_gm_ingestion_items x where run_id=p_run;
 update public.project_gm_ingestion_runs set status=case when (summary->>'UNRESOLVED')::int+(summary->>'CONFLICT')::int+(summary->>'REJECTED')::int>0 then 'PARTIAL' else 'SUCCEEDED' end,finished_at=clock_timestamp(),counts=summary where id=p_run returning * into r;
 return jsonb_build_object('id',r.id,'status',r.status,'counts',r.counts,'error',r.error_code,'reused',false);
end$$;

create function public.project_gm_expire_ingestion() returns integer language plpgsql security definer set search_path='' as $$
declare n integer;
begin
 update public.project_gm_ingestion_runs set status='FAILED',error_code='LEASE_EXPIRED',finished_at=clock_timestamp() where status='RUNNING' and lease_until<clock_timestamp();
 get diagnostics n=row_count;return n;
end$$;
create view public.project_gm_ingestion_health_v1 with(security_invoker=true) as
select r.id,r.source_id,r.source_version,r.status,r.trigger_type,r.started_at,r.finished_at,r.counts,r.error_code,r.replay_of,
 jsonb_array_length(r.input) input_count,(select count(*) from public.project_gm_ingestion_items i where i.run_id=r.id) processed_count,
 (r.status='RUNNING' and r.lease_until<clock_timestamp()) lease_expired,
 (r.status in ('FAILED','PARTIAL') or (r.status='RUNNING' and r.lease_until<clock_timestamp())) replay_needed
from public.project_gm_ingestion_runs r;
revoke all on public.project_gm_ingestion_health_v1 from public,anon,authenticated;
grant select on public.project_gm_ingestion_health_v1 to service_role;
create function public.project_gm_ingestion_health() returns jsonb language sql stable security definer set search_path='' as $$
 select jsonb_build_object('latest',(select coalesce(jsonb_agg(to_jsonb(x)),'[]') from (select * from public.project_gm_ingestion_health_v1 order by started_at desc,id limit 50) x),
 'lastSuccessful',(select id from public.project_gm_ingestion_runs where status='SUCCEEDED' order by finished_at desc,id limit 1),
 'quarantine',(select coalesce(jsonb_agg(to_jsonb(x)),'[]') from (select i.*,o.content from public.project_gm_ingestion_items i join public.project_gm_ingestion_observations o on o.id=i.observation_id where i.outcome in ('UNRESOLVED','CONFLICT','REJECTED') order by i.run_id,i.ordinal limit 100) x));
$$;
revoke all on function public.project_gm_ingestion_state_hash(),public.project_gm_start_ingestion(text,text,jsonb,text,uuid),public.project_gm_finish_ingestion(uuid,text),public.project_gm_expire_ingestion(),public.project_gm_ingestion_health() from public,anon,authenticated,service_role;
grant execute on function public.project_gm_start_ingestion(text,text,jsonb,text,uuid),public.project_gm_finish_ingestion(uuid,text),public.project_gm_expire_ingestion(),public.project_gm_ingestion_health() to service_role;
commit;
