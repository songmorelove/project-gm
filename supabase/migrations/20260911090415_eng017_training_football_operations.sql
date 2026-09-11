begin;
-- ENG017 capability only. No training judgement, participation or operations seeds.
insert into public.project_gm_permissions(code,description) values
('training:read','Read club training'),('training:write','Write club training'),
('football_operations:read','Read club football schedule'),('football_operations:write','Write club football schedule');
insert into public.project_gm_roles(id,code,name,description,is_system) values
('ROLE_TRAINING_READER_V1','training_reader','Training reader','Read training',true),
('ROLE_TRAINING_EDITOR_V1','training_editor','Training editor','Edit training',true),
('ROLE_FOOTBALL_OPERATIONS_READER_V1','football_operations_reader','Football operations reader','Read football schedule',true),
('ROLE_FOOTBALL_OPERATIONS_EDITOR_V1','football_operations_editor','Football operations editor','Edit football schedule',true);
insert into public.project_gm_role_permissions(role_id,permission_code) values
('ROLE_TRAINING_READER_V1','training:read'),('ROLE_TRAINING_EDITOR_V1','training:read'),('ROLE_TRAINING_EDITOR_V1','training:write'),
('ROLE_FOOTBALL_OPERATIONS_READER_V1','football_operations:read'),('ROLE_FOOTBALL_OPERATIONS_EDITOR_V1','football_operations:read'),('ROLE_FOOTBALL_OPERATIONS_EDITOR_V1','football_operations:write');

create table public.project_gm_training_sessions(
 id uuid primary key default gen_random_uuid(),owner_club_id text not null references public.project_gm_clubs(id),
 season_id text not null references public.project_gm_seasons(id),match_id text references public.project_gm_matches(id),
 scheduled_date date not null,revision integer not null check(revision between 1 and 1000000),
 content jsonb not null check(jsonb_typeof(content)='object' and octet_length(content::text)<=100000),
 reference_snapshots jsonb not null default '[]' check(jsonb_typeof(reference_snapshots)='array'),
 data_category text not null default 'InternalData' check(data_category='InternalData'),
 created_at timestamptz not null default now(),updated_at timestamptz not null default now(),updated_by uuid not null references auth.users(id),
 unique(id,owner_club_id,season_id)
);
create table public.project_gm_training_session_blocks(
 session_id uuid not null,owner_club_id text not null,season_id text not null,ordinal integer not null check(ordinal between 1 and 30),
 content jsonb not null check(jsonb_typeof(content)='object'),primary key(session_id,ordinal),
 foreign key(session_id,owner_club_id,season_id) references public.project_gm_training_sessions(id,owner_club_id,season_id) on delete cascade
);
create table public.project_gm_training_participation(
 session_id uuid not null,owner_club_id text not null,season_id text not null,player_id text not null,
 ordinal integer not null check(ordinal between 1 and 100),
 planned text not null check(planned in ('FULL','MODIFIED','RECOVERY','ABSENT','NOT_SELECTED','UNKNOWN')),
 actual text not null check(actual in ('FULL','MODIFIED','RECOVERY','ABSENT','NOT_SELECTED','UNKNOWN')),notes text not null check(length(notes)<=4000),
 primary key(session_id,player_id),unique(session_id,ordinal),
 foreign key(session_id,owner_club_id,season_id) references public.project_gm_training_sessions(id,owner_club_id,season_id) on delete cascade,
 foreign key(owner_club_id,season_id,player_id) references public.project_gm_squad_memberships(club_id,season_id,player_id)
);
create table public.project_gm_football_operations_events(
 id uuid primary key default gen_random_uuid(),owner_club_id text not null references public.project_gm_clubs(id),
 season_id text not null references public.project_gm_seasons(id),match_id text references public.project_gm_matches(id),scheduled_date date not null,
 revision integer not null check(revision between 1 and 1000000),content jsonb not null check(jsonb_typeof(content)='object' and octet_length(content::text)<=100000),
 data_category text not null default 'InternalData' check(data_category='InternalData'),
 created_at timestamptz not null default now(),updated_at timestamptz not null default now(),updated_by uuid not null references auth.users(id)
);
create index gm17_session_scope on public.project_gm_training_sessions(owner_club_id,season_id,scheduled_date);
create index gm17_session_season on public.project_gm_training_sessions(season_id);
create index gm17_session_match on public.project_gm_training_sessions(match_id);
create index gm17_session_author on public.project_gm_training_sessions(updated_by);
create index gm17_participation_member on public.project_gm_training_participation(owner_club_id,season_id,player_id);
create index gm17_ops_scope on public.project_gm_football_operations_events(owner_club_id,season_id,scheduled_date);
create index gm17_ops_season on public.project_gm_football_operations_events(season_id);
create index gm17_ops_match on public.project_gm_football_operations_events(match_id);
create index gm17_ops_author on public.project_gm_football_operations_events(updated_by);
alter table public.project_gm_training_sessions enable row level security;
alter table public.project_gm_training_session_blocks enable row level security;
alter table public.project_gm_training_participation enable row level security;
alter table public.project_gm_football_operations_events enable row level security;
revoke all on public.project_gm_training_sessions,public.project_gm_training_session_blocks,public.project_gm_training_participation,public.project_gm_football_operations_events from public,anon,authenticated;
grant select on public.project_gm_training_sessions,public.project_gm_training_session_blocks,public.project_gm_training_participation,public.project_gm_football_operations_events to authenticated;
create policy gm17_session_read on public.project_gm_training_sessions for select to authenticated using(public.project_gm_has_club_permission(owner_club_id,'training:read'));
create policy gm17_block_read on public.project_gm_training_session_blocks for select to authenticated using(public.project_gm_has_club_permission(owner_club_id,'training:read'));
create policy gm17_participation_read on public.project_gm_training_participation for select to authenticated using(public.project_gm_has_club_permission(owner_club_id,'training:read'));
create policy gm17_ops_read on public.project_gm_football_operations_events for select to authenticated using(public.project_gm_has_club_permission(owner_club_id,'football_operations:read'));

create function public.project_gm_validate_training(p_kind text,c jsonb) returns void language plpgsql set search_path='' as $$
declare k text;v jsonb;b jsonb;allowed text[];minutes integer:=0;
begin
 if p_kind not in ('session','operation') or jsonb_typeof(c) is distinct from 'object' then raise exception 'Invalid schedule' using errcode='22023';end if;
 allowed:=array['title','date','startTime','endTime','location','notes','status','matchId','type'];
 if p_kind='session' then allowed:=allowed||array['objective','intensity','references','blocks','participation'];end if;
 if not c ?& allowed then raise exception 'Missing fields' using errcode='22023';end if;
 for k,v in select * from jsonb_each(c) loop
  if not k=any(allowed) then raise exception 'Unknown field' using errcode='22023';end if;
  if k not in ('references','blocks','participation') and (jsonb_typeof(v) not in ('string','null') or length(v#>>'{}')>4000) then raise exception 'Invalid text' using errcode='22023';end if;
 end loop;
 if length(trim(coalesce(c->>'title',''))) not between 1 and 120 or c->>'date' is null or c->>'date'!~'^\d{4}-\d{2}-\d{2}$' or (c->>'date')::date::text<>c->>'date'
 or coalesce(c->>'startTime','')!~'^([01][0-9]|2[0-3]):[0-5][0-9]$'
 or (c->>'endTime' is not null and (c->>'endTime'!~'^([01][0-9]|2[0-3]):[0-5][0-9]$' or c->>'endTime'<=c->>'startTime'))
 or c->>'location' is null or c->>'notes' is null or coalesce(c->>'status','') not in ('PLANNED','CONFIRMED','COMPLETED','CANCELLED') then raise exception 'Invalid schedule fields' using errcode='22023';end if;
 if p_kind='operation' then
  if coalesce(c->>'type','') not in ('TEAM_MEETING','VIDEO_MEETING','MATCHDAY_MEETING','RECOVERY','TRAVEL','MEDIA','REST','OTHER') then raise exception 'Invalid operations type' using errcode='22023';end if;return;
 end if;
 if coalesce(c->>'type','') not in ('TRAINING','RECOVERY','MATCH_PREP','SET_PIECE','TACTICAL','TECHNICAL','PHYSICAL','VIDEO_MEETING','OTHER') or c->>'objective' is null or coalesce(c->>'intensity','') not in ('UNKNOWN','LOW','MODERATE','HIGH') then raise exception 'Invalid session' using errcode='22023';end if;
 if jsonb_typeof(c->'blocks') is distinct from 'array' or jsonb_typeof(c->'participation') is distinct from 'array' or jsonb_typeof(c->'references') is distinct from 'array' then raise exception 'Arrays required' using errcode='22023';end if;
 if jsonb_array_length(c->'blocks')>30 or jsonb_array_length(c->'participation')>100 or jsonb_array_length(c->'references')>3 then raise exception 'Bound exceeded' using errcode='22023';end if;
 for b in select * from jsonb_array_elements(c->'blocks') loop
  if jsonb_typeof(b) is distinct from 'object' or not b ?& array['title','type','durationMinutes','objective','notes','phase'] or b-array['title','type','durationMinutes','objective','notes','phase']<>'{}'::jsonb then raise exception 'Invalid block fields' using errcode='22023';end if;
  foreach k in array array['title','type','objective','notes'] loop if jsonb_typeof(b->k) is distinct from 'string' or length(b->>k)>4000 then raise exception 'Invalid block text' using errcode='22023';end if;end loop;
  if length(trim(b->>'title')) not between 1 and 120 or length(trim(b->>'type')) not between 1 and 120 or (b->>'phase' is not null and b->>'phase' not in ('BASE','IN_POSSESSION','OUT_OF_POSSESSION','POSSESSION_WON','POSSESSION_LOST')) then raise exception 'Invalid block' using errcode='22023';end if;
  if b->>'durationMinutes' is not null then
   if jsonb_typeof(b->'durationMinutes')<>'number' or b->>'durationMinutes'!~'^[0-9]+$' or (b->>'durationMinutes')::integer not between 1 and 1440 then raise exception 'Invalid duration' using errcode='22023';end if;
   minutes:=minutes+(b->>'durationMinutes')::integer;
  end if;
 end loop;
 if c->>'endTime' is not null and minutes>extract(epoch from ((c->>'endTime')::time-(c->>'startTime')::time))/60 then raise exception 'Blocks exceed duration' using errcode='22023';end if;
 for b in select * from jsonb_array_elements(c->'participation') loop
  if jsonb_typeof(b) is distinct from 'object' or not b ?& array['playerId','planned','actual','notes'] or b-array['playerId','planned','actual','notes']<>'{}'::jsonb then raise exception 'Invalid participation fields' using errcode='22023';end if;
  if jsonb_typeof(b->'notes') is distinct from 'string' or length(b->>'notes')>4000 or coalesce(b->>'planned','') not in ('FULL','MODIFIED','RECOVERY','ABSENT','NOT_SELECTED','UNKNOWN') or coalesce(b->>'actual','') not in ('FULL','MODIFIED','RECOVERY','ABSENT','NOT_SELECTED','UNKNOWN') then raise exception 'Invalid participation' using errcode='22023';end if;
 end loop;
 if exists(select 1 from jsonb_array_elements(c->'participation') item group by item->>'playerId' having count(*)>1) or exists(select 1 from jsonb_array_elements(c->'references') item group by item->>'kind' having count(*)>1) then raise exception 'Duplicate assignments' using errcode='22023';end if;
 for b in select * from jsonb_array_elements(c->'references') loop
  if jsonb_typeof(b) is distinct from 'object' or not b ?& array['kind','id','revision'] or b-array['kind','id','revision']<>'{}'::jsonb or coalesce(b->>'kind','') not in ('MASTER_TACTIC','FIXTURE_PLAN','OPPONENT_REPORT') or jsonb_typeof(b->'id') is distinct from 'string' or length(b->>'id') not between 1 and 120 or coalesce(b->>'revision','')!~'^[1-9][0-9]*$' or jsonb_typeof(b->'revision') is distinct from 'number' then raise exception 'Invalid reference' using errcode='22023';end if;
  if b->>'kind'<>'MASTER_TACTIC' and c->>'matchId' is null then raise exception 'Match required' using errcode='22023';end if;
 end loop;
end $$;

create view public.project_gm_training_sessions_v1 with(security_invoker=true) as
 select s.id,s.owner_club_id,s.season_id,s.revision,s.data_category,s.created_at,s.updated_at,s.updated_by,s.reference_snapshots,
 s.content||jsonb_build_object('blocks',coalesce((select jsonb_agg(b.content order by b.ordinal) from public.project_gm_training_session_blocks b where b.session_id=s.id),'[]'::jsonb),
 'participation',coalesce((select jsonb_agg(jsonb_build_object('playerId',p.player_id,'planned',p.planned,'actual',p.actual,'notes',p.notes) order by p.ordinal) from public.project_gm_training_participation p where p.session_id=s.id),'[]'::jsonb)) content
 from public.project_gm_training_sessions s;
revoke all on public.project_gm_training_sessions_v1 from public,anon,authenticated;
grant select on public.project_gm_training_sessions_v1 to authenticated;

create function public.project_gm_save_training_record(p_club_id text,p_season_id text,p_command jsonb) returns jsonb language plpgsql security definer set search_path='' as $$
declare kind text:=p_command->>'kind';c jsonb:=p_command->'content';rid uuid;prior integer;oldc jsonb;snap jsonb:='[]';ref jsonb;source_revision integer;source_title text;result jsonb;
begin
 if kind is null or kind not in ('session','operation') or auth.uid() is null or not public.project_gm_has_club_permission(p_club_id,case kind when 'session' then 'training:write' else 'football_operations:write' end) then raise exception 'Denied' using errcode='42501';end if;
 if jsonb_typeof(p_command) is distinct from 'object' or not p_command ?& array['kind','id','expectedRevision','content'] or p_command-array['kind','id','expectedRevision','content']<>'{}'::jsonb or octet_length(p_command::text)>100000 then raise exception 'Invalid command' using errcode='22023';end if;
 if not exists(select 1 from public.project_gm_seasons where id=p_season_id and club_id=p_club_id) then raise exception 'Invalid scope' using errcode='42501';end if;
 perform public.project_gm_validate_training(kind,c);
 if c->>'matchId' is not null and not exists(select 1 from public.project_gm_matches m join public.project_gm_competition_seasons cs on cs.id=m.competition_season_id where m.id=c->>'matchId' and m.club_scope_id=p_club_id and cs.season_id=p_season_id) then raise exception 'Invalid Match scope' using errcode='42501';end if;
 rid:=(p_command->>'id')::uuid;
 if (rid is null)<>(p_command->>'expectedRevision' is null) then raise exception 'Invalid revision' using errcode='22023';end if;
 if rid is not null then
  if coalesce(p_command->>'expectedRevision','')!~'^[1-9][0-9]*$' or jsonb_typeof(p_command->'expectedRevision') is distinct from 'number' then raise exception 'Invalid revision' using errcode='22023';end if;
  if kind='session' then select revision,content,reference_snapshots into prior,oldc,snap from public.project_gm_training_sessions where id=rid and owner_club_id=p_club_id and season_id=p_season_id for update;
  else select revision,content into prior,oldc from public.project_gm_football_operations_events where id=rid and owner_club_id=p_club_id and season_id=p_season_id for update;end if;
  if prior is null then raise exception 'Record unavailable' using errcode='42501';end if;
  if prior<>(p_command->>'expectedRevision')::integer then raise exception 'Changed since load' using errcode='PT409';end if;
 else rid:=gen_random_uuid();prior:=0;end if;
 if kind='session' then
  if exists(select 1 from jsonb_array_elements(c->'participation') p where not exists(select 1 from public.project_gm_squad_memberships m where m.club_id=p_club_id and m.season_id=p_season_id and m.player_id=p->>'playerId' and m.squad_status in ('Current squad — club confirmed','Current squad — public listing only'))) then raise exception 'Ineligible participant' using errcode='22023';end if;
  -- References are metadata snapshots, not copied Tactical Boards or source authority.
  if oldc->>'status'='COMPLETED' and (oldc->'references' is distinct from c->'references' or oldc->>'matchId' is distinct from c->>'matchId') then raise exception 'Completed session provenance is fixed' using errcode='PT409';end if;
  if oldc is null or oldc->'references' is distinct from c->'references' or oldc->>'matchId' is distinct from c->>'matchId' then
   snap:='[]';
   for ref in select * from jsonb_array_elements(c->'references') loop
    source_revision:=null;source_title:=null;
    if ref->>'kind'='MASTER_TACTIC' then
     if not public.project_gm_has_club_permission(p_club_id,'tactics:read') then raise exception 'Reference denied' using errcode='42501';end if;
     select revision,name into source_revision,source_title from public.project_gm_tactics where id=ref->>'id' and club_id=p_club_id and season_id=p_season_id for share;
    elsif ref->>'kind'='FIXTURE_PLAN' then
     if not public.project_gm_has_club_permission(p_club_id,'match_plan:read') then raise exception 'Reference denied' using errcode='42501';end if;
     select revision,name into source_revision,source_title from public.project_gm_fixture_tactical_plans where id=ref->>'id' and club_id=p_club_id and season_id=p_season_id and match_id=c->>'matchId' for share;
    else
     if not public.project_gm_has_club_permission(p_club_id,'opponent_intelligence:read') then raise exception 'Reference denied' using errcode='42501';end if;
     select revision,'Opponent Report' into source_revision,source_title from public.project_gm_opponent_reports where id::text=ref->>'id' and owner_club_id=p_club_id and season_id=p_season_id and match_id=c->>'matchId' for share;
    end if;
    if source_revision is null then raise exception 'Reference unavailable' using errcode='42501';end if;
    if source_revision<>(ref->>'revision')::integer then raise exception 'Reference revision changed' using errcode='PT409';end if;
    snap:=snap||jsonb_build_array(ref||jsonb_build_object('title',source_title,'capturedAt',now()));
   end loop;
  end if;
  if prior=0 then insert into public.project_gm_training_sessions(id,owner_club_id,season_id,match_id,scheduled_date,revision,content,reference_snapshots,updated_by) values(rid,p_club_id,p_season_id,c->>'matchId',(c->>'date')::date,1,c-array['blocks','participation'],snap,auth.uid());
  else update public.project_gm_training_sessions set revision=prior+1,content=c-array['blocks','participation'],reference_snapshots=snap,match_id=c->>'matchId',scheduled_date=(c->>'date')::date,updated_at=now(),updated_by=auth.uid() where id=rid;end if;
  delete from public.project_gm_training_session_blocks where session_id=rid;
  delete from public.project_gm_training_participation where session_id=rid;
  insert into public.project_gm_training_session_blocks select rid,p_club_id,p_season_id,n::integer,v from jsonb_array_elements(c->'blocks') with ordinality a(v,n);
  insert into public.project_gm_training_participation select rid,p_club_id,p_season_id,v->>'playerId',n::integer,v->>'planned',v->>'actual',v->>'notes' from jsonb_array_elements(c->'participation') with ordinality a(v,n);
  select to_jsonb(s) into result from public.project_gm_training_sessions_v1 s where id=rid;
 else
  if prior=0 then insert into public.project_gm_football_operations_events(id,owner_club_id,season_id,match_id,scheduled_date,revision,content,updated_by) values(rid,p_club_id,p_season_id,c->>'matchId',(c->>'date')::date,1,c,auth.uid());
  else update public.project_gm_football_operations_events set revision=prior+1,content=c,match_id=c->>'matchId',scheduled_date=(c->>'date')::date,updated_at=now(),updated_by=auth.uid() where id=rid;end if;
  select to_jsonb(s) into result from public.project_gm_football_operations_events s where id=rid;
 end if;
 return result;
end $$;

create function public.project_gm_training_context(p_club_id text,p_season_id text) returns jsonb language plpgsql security definer set search_path='' as $$
declare tr boolean:=public.project_gm_has_club_permission(p_club_id,'training:read');op boolean:=public.project_gm_has_club_permission(p_club_id,'football_operations:read');refs jsonb:='[]';
begin
 if auth.uid() is null or not(tr or op) or not exists(select 1 from public.project_gm_seasons where id=p_season_id and club_id=p_club_id) then raise exception 'Denied' using errcode='42501';end if;
 if tr and public.project_gm_has_club_permission(p_club_id,'tactics:read') then refs:=refs||coalesce((select jsonb_agg(jsonb_build_object('kind','MASTER_TACTIC','id',id,'revision',revision,'title',name,'matchId',null) order by id) from public.project_gm_tactics where club_id=p_club_id and season_id=p_season_id),'[]');end if;
 if tr and public.project_gm_has_club_permission(p_club_id,'match_plan:read') then refs:=refs||coalesce((select jsonb_agg(jsonb_build_object('kind','FIXTURE_PLAN','id',id,'revision',revision,'title',name,'matchId',match_id) order by id) from public.project_gm_fixture_tactical_plans where club_id=p_club_id and season_id=p_season_id),'[]');end if;
 if tr and public.project_gm_has_club_permission(p_club_id,'opponent_intelligence:read') then refs:=refs||coalesce((select jsonb_agg(jsonb_build_object('kind','OPPONENT_REPORT','id',id,'revision',revision,'title','Opponent Report','matchId',match_id) order by id) from public.project_gm_opponent_reports where owner_club_id=p_club_id and season_id=p_season_id),'[]');end if;
 return jsonb_build_object('clubId',p_club_id,'seasonId',p_season_id,'canWriteTraining',public.project_gm_has_club_permission(p_club_id,'training:write'),'canWriteOperations',public.project_gm_has_club_permission(p_club_id,'football_operations:write'),
 'sessions',case when tr then coalesce((select jsonb_agg(s order by s.id) from public.project_gm_training_sessions_v1 s where owner_club_id=p_club_id and season_id=p_season_id),'[]') else '[]'::jsonb end,
 'operations',case when op then coalesce((select jsonb_agg(s order by s.id) from public.project_gm_football_operations_events s where owner_club_id=p_club_id and season_id=p_season_id),'[]') else '[]'::jsonb end,
 'references',refs,
 'players',case when tr then coalesce((select jsonb_agg(jsonb_build_object('id',p.id,'name',p.name) order by p.id) from public.project_gm_squad_memberships m join public.project_gm_players p on p.id=m.player_id where m.club_id=p_club_id and m.season_id=p_season_id and m.squad_status in ('Current squad — club confirmed','Current squad — public listing only')),'[]') else '[]'::jsonb end,
 'matches',coalesce((select jsonb_agg(jsonb_build_object('id',m.id,'date',to_char(m.kickoff_at at time zone 'Asia/Bangkok','YYYY-MM-DD'),'time',to_char(m.kickoff_at at time zone 'Asia/Bangkok','HH24:MI'),'title',h.name||' vs '||a.name) order by m.kickoff_at,m.id) from public.project_gm_matches m join public.project_gm_competition_seasons cs on cs.id=m.competition_season_id join public.project_gm_clubs h on h.id=m.home_club_id join public.project_gm_clubs a on a.id=m.away_club_id where m.club_scope_id=p_club_id and cs.season_id=p_season_id),'[]'));
end $$;
revoke all on function public.project_gm_validate_training(text,jsonb) from public,anon,authenticated;
revoke all on function public.project_gm_save_training_record(text,text,jsonb),public.project_gm_training_context(text,text) from public,anon,authenticated;
grant execute on function public.project_gm_save_training_record(text,text,jsonb),public.project_gm_training_context(text,text) to authenticated;
commit;
