begin;
-- ENG016 capability only: zero Player, observation, assessment or recruitment seeds.
insert into public.project_gm_permissions(code,description) values
('scouting:read','Read own club scouting'),('scouting:write','Write own club scouting'),
('recruitment:read','Read own club recruitment'),('recruitment:write','Write own club recruitment');
insert into public.project_gm_roles(id,code,name,description,is_system) values
('ROLE_SCOUTING_READER_V1','scouting_reader','Scouting reader','Read scouting',true),
('ROLE_SCOUTING_EDITOR_V1','scouting_editor','Scouting editor','Edit scouting',true),
('ROLE_RECRUITMENT_READER_V1','recruitment_reader','Recruitment reader','Read recruitment',true),
('ROLE_RECRUITMENT_EDITOR_V1','recruitment_editor','Recruitment editor','Edit recruitment',true);
insert into public.project_gm_role_permissions(role_id,permission_code) values
('ROLE_SCOUTING_READER_V1','scouting:read'),('ROLE_SCOUTING_EDITOR_V1','scouting:read'),('ROLE_SCOUTING_EDITOR_V1','scouting:write'),
('ROLE_RECRUITMENT_READER_V1','recruitment:read'),('ROLE_RECRUITMENT_EDITOR_V1','recruitment:read'),('ROLE_RECRUITMENT_EDITOR_V1','recruitment:write');

create table public.project_gm_scouting_watchlist(
 id uuid primary key default gen_random_uuid(),
 owner_club_id text not null references public.project_gm_clubs(id),
 season_id text not null references public.project_gm_seasons(id),
 player_id text not null references public.project_gm_players(id),
 revision integer not null check(revision between 1 and 1000),
 content jsonb not null check(jsonb_typeof(content)='object' and octet_length(content::text)<=40000),
 provenance jsonb not null default '[]' check(jsonb_typeof(provenance)='array'),
 history jsonb not null default '[]' check(jsonb_typeof(history)='array'),
 data_category text not null default 'InternalData' check(data_category='InternalData'),
 created_at timestamptz not null default now(), updated_at timestamptz not null default now(),
 updated_by uuid not null references auth.users(id)
 ,unique(owner_club_id,season_id,player_id)
);
create index gm16_watchlist_scope on public.project_gm_scouting_watchlist(owner_club_id,season_id,player_id);
create index gm16_watchlist_season on public.project_gm_scouting_watchlist(season_id);
create index gm16_watchlist_player on public.project_gm_scouting_watchlist(player_id);
create index gm16_watchlist_author on public.project_gm_scouting_watchlist(updated_by);
alter table public.project_gm_scouting_watchlist enable row level security;
revoke all on public.project_gm_scouting_watchlist from public,anon,authenticated;
grant select on public.project_gm_scouting_watchlist to authenticated;
create policy gm16_watchlist_read on public.project_gm_scouting_watchlist for select to authenticated using(public.project_gm_has_club_permission(owner_club_id,'scouting:read'));

create table public.project_gm_scouting_observations(
 id uuid primary key default gen_random_uuid(),
 owner_club_id text not null references public.project_gm_clubs(id),
 season_id text not null references public.project_gm_seasons(id),
 player_id text not null references public.project_gm_players(id),
 revision integer not null check(revision between 1 and 1000),
 content jsonb not null check(jsonb_typeof(content)='object' and octet_length(content::text)<=40000),
 provenance jsonb not null default '[]' check(jsonb_typeof(provenance)='array'),
 history jsonb not null default '[]' check(jsonb_typeof(history)='array'),
 data_category text not null default 'InternalData' check(data_category='InternalData'),
 created_at timestamptz not null default now(), updated_at timestamptz not null default now(),
 updated_by uuid not null references auth.users(id)
 
);
create index gm16_observation_scope on public.project_gm_scouting_observations(owner_club_id,season_id,player_id);
create index gm16_observation_season on public.project_gm_scouting_observations(season_id);
create index gm16_observation_player on public.project_gm_scouting_observations(player_id);
create index gm16_observation_author on public.project_gm_scouting_observations(updated_by);
alter table public.project_gm_scouting_observations enable row level security;
revoke all on public.project_gm_scouting_observations from public,anon,authenticated;
grant select on public.project_gm_scouting_observations to authenticated;
create policy gm16_observation_read on public.project_gm_scouting_observations for select to authenticated using(public.project_gm_has_club_permission(owner_club_id,'scouting:read'));

create table public.project_gm_scouting_reports(
 id uuid primary key default gen_random_uuid(),
 owner_club_id text not null references public.project_gm_clubs(id),
 season_id text not null references public.project_gm_seasons(id),
 player_id text not null references public.project_gm_players(id),
 revision integer not null check(revision between 1 and 1000),
 content jsonb not null check(jsonb_typeof(content)='object' and octet_length(content::text)<=40000),
 provenance jsonb not null default '[]' check(jsonb_typeof(provenance)='array'),
 history jsonb not null default '[]' check(jsonb_typeof(history)='array'),
 data_category text not null default 'InternalData' check(data_category='InternalData'),
 created_at timestamptz not null default now(), updated_at timestamptz not null default now(),
 updated_by uuid not null references auth.users(id)
 
);
create index gm16_report_scope on public.project_gm_scouting_reports(owner_club_id,season_id,player_id);
create index gm16_report_season on public.project_gm_scouting_reports(season_id);
create index gm16_report_player on public.project_gm_scouting_reports(player_id);
create index gm16_report_author on public.project_gm_scouting_reports(updated_by);
alter table public.project_gm_scouting_reports enable row level security;
revoke all on public.project_gm_scouting_reports from public,anon,authenticated;
grant select on public.project_gm_scouting_reports to authenticated;
create policy gm16_report_read on public.project_gm_scouting_reports for select to authenticated using(public.project_gm_has_club_permission(owner_club_id,'scouting:read'));

create table public.project_gm_recruitment_cases(
 id uuid primary key default gen_random_uuid(),
 owner_club_id text not null references public.project_gm_clubs(id),
 season_id text not null references public.project_gm_seasons(id),
 player_id text not null references public.project_gm_players(id),
 revision integer not null check(revision between 1 and 1000),
 content jsonb not null check(jsonb_typeof(content)='object' and octet_length(content::text)<=40000),
 provenance jsonb not null default '[]' check(jsonb_typeof(provenance)='array'),
 history jsonb not null default '[]' check(jsonb_typeof(history)='array'),
 data_category text not null default 'InternalData' check(data_category='InternalData'),
 created_at timestamptz not null default now(), updated_at timestamptz not null default now(),
 updated_by uuid not null references auth.users(id)
 ,unique(owner_club_id,season_id,player_id)
);
create index gm16_case_scope on public.project_gm_recruitment_cases(owner_club_id,season_id,player_id);
create index gm16_case_season on public.project_gm_recruitment_cases(season_id);
create index gm16_case_player on public.project_gm_recruitment_cases(player_id);
create index gm16_case_author on public.project_gm_recruitment_cases(updated_by);
alter table public.project_gm_recruitment_cases enable row level security;
revoke all on public.project_gm_recruitment_cases from public,anon,authenticated;
grant select on public.project_gm_recruitment_cases to authenticated;
create policy gm16_case_read on public.project_gm_recruitment_cases for select to authenticated using(public.project_gm_has_club_permission(owner_club_id,'recruitment:read'));

create function public.project_gm_validate_scouting(p_kind text,c jsonb) returns void language plpgsql set search_path='' as $$
declare k text;v jsonb;allowed text[];r jsonb;ids text[];seen text[]:='{}';d text;
begin
 if jsonb_typeof(c) is distinct from 'object' then raise exception 'Object required';end if;
 allowed:=case p_kind when 'watchlist' then array['priority','status','reason','targetRole','nextDate','notes']
 when 'observation' then array['type','observedAt','reference','matchId','notes','confidence']
 when 'report' then array['strengths','risks','roleFit','projection','recommendation','confidence','notes','ratings','evidence']
 when 'case' then array['priority','stage','reason','targetRole','nextAction','nextDate','decision','notes','reports'] end;
 if allowed is null then raise exception 'Kind required';end if;
 for k,v in select * from jsonb_each(c) loop
  if not k=any(allowed) then raise exception 'Unknown field';end if;
  if k not in ('ratings','evidence','reports') and (jsonb_typeof(v) not in ('string','null') or length(v#>>'{}')>4000) then raise exception 'Invalid text';end if;
 end loop;
 foreach k in array array['nextDate','observedAt'] loop
  d:=c->>k;if d is not null and (d!~'^\d{4}-\d{2}-\d{2}$' or (d::date)::text<>d) then raise exception 'Invalid date';end if;
 end loop;
 if c->>'reference' is not null and c->>'reference'!~'^https?://[^[:space:]]+$' then raise exception 'Invalid reference';end if;
 if c->>'confidence' is not null and c->>'confidence' not in ('Unknown','Low','Medium','High') then raise exception 'Invalid confidence';end if;
 if p_kind in ('watchlist','case') and (coalesce(c->>'priority','') not in ('LOW','MEDIUM','HIGH','TOP TARGET') or length(trim(coalesce(c->>'reason','')))=0) then raise exception 'Priority and reason required';end if;
 if p_kind='watchlist' and coalesce(c->>'status','') not in ('WATCHING','SCOUTING','SHORTLISTED','ON HOLD','CLOSED') then raise exception 'Invalid status';end if;
 if p_kind='observation' then
  if coalesce(c->>'type','') not in ('Live match','Video','Training/reference','Staff note','Public evidence reference') or c->>'observedAt' is null or length(trim(coalesce(c->>'notes','')))=0 or c->>'confidence' is null then raise exception 'Observation required';end if;
  if c->>'matchId' is not null and not exists(select 1 from public.project_gm_matches where id=c->>'matchId') then raise exception 'Canonical match required';end if;
 end if;
 if p_kind in ('report','case') then
  v:=c->case when p_kind='report' then 'evidence' else 'reports' end;
  if jsonb_typeof(v) is distinct from 'array' or jsonb_array_length(v)>20 then raise exception 'Bounded references required';end if;
  ids:='{}';for r in select * from jsonb_array_elements(v) loop
   if jsonb_typeof(r) is distinct from 'object' then raise exception 'Reference object required';end if;
   if exists(select 1 from jsonb_object_keys(r) key where key not in ('id','revision')) or coalesce(r->>'id','')!~'^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$' or jsonb_typeof(r->'revision') is distinct from 'number' or (r->>'revision')::numeric<>trunc((r->>'revision')::numeric) or (r->>'revision')::int<1 or (r->>'id')=any(ids) then raise exception 'Invalid or duplicate reference';end if;
   ids:=array_append(ids,r->>'id');
  end loop;
 end if;
 if p_kind='report' then
  if coalesce(c->>'recommendation','') not in ('PRIORITY TARGET','SHORTLIST','MONITOR','REJECT','INSUFFICIENT EVIDENCE') or c->>'confidence' is null or jsonb_typeof(c->'ratings') is distinct from 'array' or jsonb_array_length(c->'ratings')>40 then raise exception 'Invalid report';end if;
  if jsonb_array_length(c->'evidence')=0 and (c->>'recommendation'<>'INSUFFICIENT EVIDENCE' or length(trim(coalesce(c->>'strengths','')||coalesce(c->>'risks','')||coalesce(c->>'roleFit','')||coalesce(c->>'projection','')))>0 or jsonb_array_length(c->'ratings')>0) then raise exception 'Evidence required';end if;
  for r in select * from jsonb_array_elements(c->'ratings') loop
   if jsonb_typeof(r) is distinct from 'object' then raise exception 'Rating object required';end if;
   if exists(select 1 from jsonb_object_keys(r) key where key not in ('domain','aspect','value','evidenceIds')) then raise exception 'Unknown rating field';end if;
   k:=(r->>'domain')||':'||(r->>'aspect');
   if coalesce(r->>'domain','') not in ('Technical','Tactical','Physical','Mental/behavioral','Fit') or length(trim(coalesce(r->>'aspect','')))=0 or length(r->>'aspect')>100 or k=any(seen) or not r?'value' or jsonb_typeof(r->'value') not in ('null','number') or (r->>'value')::numeric not between 1 and 5 or (r->>'value')::numeric<>trunc((r->>'value')::numeric) then raise exception 'Invalid internal rating';end if;
   seen:=array_append(seen,k);
   if jsonb_typeof(r->'evidenceIds') is distinct from 'array' then raise exception 'Rating evidence required';end if;
   if r->>'value' is not null and jsonb_array_length(r->'evidenceIds')=0 then raise exception 'Rating evidence required';end if;
   for v in select * from jsonb_array_elements(r->'evidenceIds') loop if jsonb_typeof(v) is distinct from 'string' or not (v#>>'{}')=any(ids) then raise exception 'Dangling evidence';end if;end loop;
  end loop;
 end if;
 if p_kind='case' and (coalesce(c->>'stage','') not in ('IDENTIFIED','MONITORING','SCOUTING','SHORTLISTED','PRIORITY','CONTACT','NEGOTIATION','AGREED','REJECTED','CLOSED') or (c->>'stage' in ('AGREED','REJECTED','CLOSED') and length(trim(coalesce(c->>'decision','')))=0)) then raise exception 'Invalid stage or decision';end if;
end;$$;
create function public.project_gm_guard_scouting() returns trigger language plpgsql set search_path='' as $$
begin
 if not exists(select 1 from public.project_gm_seasons where id=new.season_id and club_id=new.owner_club_id) then raise exception 'Invalid Club Season';end if;
 perform public.project_gm_validate_scouting(tg_argv[0],new.content);
 if tg_op='UPDATE' and (new.id<>old.id or new.owner_club_id<>old.owner_club_id or new.season_id<>old.season_id or new.player_id<>old.player_id or new.created_at<>old.created_at or new.revision<>old.revision+1) then raise exception 'Immutable identity/revision';end if;
 return new;
end;$$;
create trigger gm16_watchlist_guard before insert or update on public.project_gm_scouting_watchlist for each row execute function public.project_gm_guard_scouting('watchlist');
create trigger gm16_observation_guard before insert or update on public.project_gm_scouting_observations for each row execute function public.project_gm_guard_scouting('observation');
create trigger gm16_report_guard before insert or update on public.project_gm_scouting_reports for each row execute function public.project_gm_guard_scouting('report');
create trigger gm16_case_guard before insert or update on public.project_gm_recruitment_cases for each row execute function public.project_gm_guard_scouting('case');

create function public.project_gm_save_scouting_record(p_club_id text,p_season_id text,p_command jsonb) returns jsonb language plpgsql security definer set search_path='' as $$
declare kind text:=p_command->>'kind';t text;action text;old jsonb;r jsonb;ref jsonb;linked jsonb;provenance jsonb:='[]';history jsonb:='[]';v int;rid uuid;stage text;oldstage text;stage_order text[]:=array['IDENTIFIED','MONITORING','SCOUTING','SHORTLISTED','PRIORITY','CONTACT','NEGOTIATION','AGREED'];c jsonb:=p_command->'content';pid text:=p_command->>'playerId';
begin
 t:=case kind when 'watchlist' then 'project_gm_scouting_watchlist' when 'observation' then 'project_gm_scouting_observations' when 'report' then 'project_gm_scouting_reports' when 'case' then 'project_gm_recruitment_cases' end;
 action:=case when kind='case' then 'recruitment' else 'scouting' end;
 if t is null or auth.uid() is null or not public.project_gm_has_club_permission(p_club_id,action||':read') or not public.project_gm_has_club_permission(p_club_id,action||':write') then raise exception 'Denied' using errcode='42501';end if;
 if not exists(select 1 from public.project_gm_seasons where id=p_season_id and club_id=p_club_id) or not exists(select 1 from public.project_gm_players where id=pid) then raise exception 'Invalid canonical scope';end if;
 if jsonb_typeof(p_command) is distinct from 'object' or not p_command?'expectedRevision' or not p_command?'id' or jsonb_typeof(p_command->'expectedRevision') not in ('null','number') or (p_command->>'expectedRevision')::numeric<>trunc((p_command->>'expectedRevision')::numeric) then raise exception 'Revision required';end if;
 v:=(p_command->>'expectedRevision')::int;rid:=(p_command->>'id')::uuid;
 if (v is null)<>(rid is null) or v<1 then raise exception 'Invalid revision';end if;
 perform public.project_gm_validate_scouting(kind,c);
 perform pg_advisory_xact_lock(hashtextextended(p_club_id||':'||p_season_id||':'||pid||':'||kind,0));
 if rid is not null then execute format('select to_jsonb(x) from public.%I x where id=$1 and owner_club_id=$2 and season_id=$3 and player_id=$4 for update',t) into old using rid,p_club_id,p_season_id,pid;
 elsif kind in ('watchlist','case') then execute format('select to_jsonb(x) from public.%I x where owner_club_id=$1 and season_id=$2 and player_id=$3 for update',t) into old using p_club_id,p_season_id,pid;end if;
 if (rid is not null and old is null) or (old->>'revision')::int is distinct from v then raise exception 'Stale revision' using errcode='PT409';end if;
 if kind in ('report','case') then
  for ref in select * from jsonb_array_elements(c->case when kind='report' then 'evidence' else 'reports' end) loop
   -- Evidence can only be selected by someone allowed to read scouting in this analyzing workspace.
   if not public.project_gm_has_club_permission(p_club_id,'scouting:read') then raise exception 'Evidence access denied' using errcode='42501';end if;
   if kind='report' then select to_jsonb(x) into linked from public.project_gm_scouting_observations x where id=(ref->>'id')::uuid and owner_club_id=p_club_id and season_id=p_season_id and player_id=pid for share;
   else select to_jsonb(x) into linked from public.project_gm_scouting_reports x where id=(ref->>'id')::uuid and owner_club_id=p_club_id and season_id=p_season_id and player_id=pid for share;end if;
   if linked is null then raise exception 'Evidence unavailable';end if;
   if (linked->>'revision')::int<>(ref->>'revision')::int then raise exception 'Evidence changed' using errcode='PT409';end if;
   provenance:=provenance||jsonb_build_array(linked);
  end loop;
 end if;
 if kind='case' then
  stage:=c->>'stage';oldstage:=old->'content'->>'stage';
  if old is null and stage<>'IDENTIFIED' then raise exception 'Case starts at IDENTIFIED';end if;
  if old is not null and stage<>oldstage and not (
    (oldstage not in ('AGREED','REJECTED','CLOSED') and (stage in ('REJECTED','CLOSED') or array_position(stage_order,stage)=array_position(stage_order,oldstage)+1))
    or (oldstage in ('AGREED','REJECTED') and stage='CLOSED')) then raise exception 'Invalid transition';end if;
  history:=coalesce(old->'history','[]');
  if oldstage is distinct from stage then history:=history||jsonb_build_array(jsonb_build_object('stage',stage,'revision',coalesce(v,0)+1,'at',now(),'by',auth.uid()));end if;
 end if;
 if old is null then
  execute format('insert into public.%I(owner_club_id,season_id,player_id,revision,content,provenance,history,updated_by) values($1,$2,$3,1,$4,$5,$6,auth.uid()) returning to_jsonb(%I)',t,t) into r using p_club_id,p_season_id,pid,c,provenance,history;
 else
  execute format('update public.%I set revision=revision+1,content=$1,provenance=$2,history=$3,updated_at=now(),updated_by=auth.uid() where id=$4 returning to_jsonb(%I)',t,t) into r using c,provenance,history,rid;
 end if;
 if octet_length(provenance::text)>2000000 then raise exception 'Evidence snapshot limit exceeded';end if;
 return r;
end;$$;
create function public.project_gm_scouting_context(p_club_id text,p_season_id text) returns jsonb language plpgsql security definer set search_path='' as $$
declare sr boolean:=public.project_gm_has_club_permission(p_club_id,'scouting:read');rr boolean:=public.project_gm_has_club_permission(p_club_id,'recruitment:read');players jsonb;records jsonb:='{}';t text;kind text;rows jsonb;
begin
 if auth.uid() is null or not (sr or rr) or not exists(select 1 from public.project_gm_seasons where id=p_season_id and club_id=p_club_id) then raise exception 'Denied' using errcode='42501';end if;
 -- Deliberately bounded projection. No contracts, photos, salary or club-private facts.
 select coalesce(jsonb_agg(x order by x->>'id'),'[]') into players from
 (select jsonb_build_object('id',p.id,'name',p.name,'nationality',p.nationality,'date_of_birth',p.date_of_birth,'preferred_foot',p.preferred_foot,'positions',coalesce((select jsonb_agg(jsonb_build_object('code',position_code,'status',data_status)) from public.project_gm_player_positions where player_id=p.id),'[]')) x from public.project_gm_players p order by p.id limit 100) q;
 foreach kind in array array['watchlist','observation','report','case'] loop
  t:=case kind when 'watchlist' then 'project_gm_scouting_watchlist' when 'observation' then 'project_gm_scouting_observations' when 'report' then 'project_gm_scouting_reports' else 'project_gm_recruitment_cases' end;rows:='[]';
  if (kind='case' and rr) or (kind<>'case' and sr) then execute format('select coalesce(jsonb_agg(to_jsonb(x) order by updated_at desc,id),''[]'') from public.%I x where owner_club_id=$1 and season_id=$2',t) into rows using p_club_id,p_season_id;end if;
  records:=records||jsonb_build_object(kind,rows);
 end loop;
 return jsonb_build_object('clubId',p_club_id,'seasonId',p_season_id,'players',players,'total',(select count(*) from public.project_gm_players),'records',records,'canScoutingRead',sr,'canRecruitmentRead',rr,'canScoutingWrite',sr and public.project_gm_has_club_permission(p_club_id,'scouting:write'),'canRecruitmentWrite',rr and public.project_gm_has_club_permission(p_club_id,'recruitment:write'));
end;$$;
revoke all on function public.project_gm_validate_scouting(text,jsonb),public.project_gm_guard_scouting(),public.project_gm_save_scouting_record(text,text,jsonb),public.project_gm_scouting_context(text,text) from public,anon,authenticated;
grant execute on function public.project_gm_save_scouting_record(text,text,jsonb),public.project_gm_scouting_context(text,text) to authenticated;
commit;
