begin;
-- ENG015 capability only. No opponent judgement, memberships or football facts seeded.
insert into public.project_gm_permissions(code,description) values
('opponent_intelligence:read','Read own club opponent intelligence'),('opponent_intelligence:write','Write own club opponent intelligence');
insert into public.project_gm_roles(id,code,name,description,is_system) values
('ROLE_OPPONENT_READER_V1','opponent_reader','Opponent reader','Read internal opponent intelligence',true),
('ROLE_OPPONENT_EDITOR_V1','opponent_editor','Opponent editor','Edit internal opponent intelligence',true);
insert into public.project_gm_role_permissions(role_id,permission_code) values
('ROLE_OPPONENT_READER_V1','opponent_intelligence:read'),('ROLE_OPPONENT_EDITOR_V1','opponent_intelligence:read'),('ROLE_OPPONENT_EDITOR_V1','opponent_intelligence:write');

create table public.project_gm_opponent_knowledge (
 id uuid primary key default gen_random_uuid(), owner_club_id text not null references public.project_gm_clubs(id),
 opponent_club_id text not null references public.project_gm_clubs(id), revision integer not null check(revision>0),
 content jsonb not null, updated_at timestamptz not null default now(), updated_by uuid not null references public.project_gm_users(auth_user_id),
 data_category text not null default 'InternalData' check(data_category='InternalData'),
 unique(owner_club_id,opponent_club_id),unique(id,owner_club_id,opponent_club_id),check(owner_club_id<>opponent_club_id)
);
create index gm15_knowledge_opponent on public.project_gm_opponent_knowledge(opponent_club_id);
create table public.project_gm_opponent_reports (
 id uuid primary key default gen_random_uuid(),owner_club_id text not null references public.project_gm_clubs(id),
 opponent_club_id text not null references public.project_gm_clubs(id),season_id text not null references public.project_gm_seasons(id),
 match_id text not null references public.project_gm_matches(id),revision integer not null check(revision>0),content jsonb not null,
 source_knowledge_id uuid,source_knowledge_revision integer,source_snapshot jsonb,
 updated_at timestamptz not null default now(),updated_by uuid not null references public.project_gm_users(auth_user_id),
 data_category text not null default 'InternalData' check(data_category='InternalData'),unique(owner_club_id,match_id),
 foreign key(source_knowledge_id,owner_club_id,opponent_club_id) references public.project_gm_opponent_knowledge(id,owner_club_id,opponent_club_id),
 check(owner_club_id<>opponent_club_id),
 check((source_knowledge_id is null and source_knowledge_revision is null and source_snapshot is null) or (source_knowledge_id is not null and source_knowledge_revision>0 and source_snapshot is not null))
);
create index gm15_report_opponent on public.project_gm_opponent_reports(opponent_club_id);
create index gm15_report_match on public.project_gm_opponent_reports(match_id);
create index gm15_report_season on public.project_gm_opponent_reports(season_id);
create index gm15_report_source on public.project_gm_opponent_reports(source_knowledge_id);
alter table public.project_gm_opponent_knowledge enable row level security;
alter table public.project_gm_opponent_reports enable row level security;
revoke all on public.project_gm_opponent_knowledge,public.project_gm_opponent_reports from public,anon,authenticated;
grant select on public.project_gm_opponent_knowledge,public.project_gm_opponent_reports to authenticated;
create policy gm15_knowledge_read on public.project_gm_opponent_knowledge for select to authenticated using(public.project_gm_has_club_permission(owner_club_id,'opponent_intelligence:read'));
create policy gm15_report_read on public.project_gm_opponent_reports for select to authenticated using(public.project_gm_has_club_permission(owner_club_id,'opponent_intelligence:read'));

create function public.project_gm_validate_opponent_content(c jsonb, opponent text) returns void language plpgsql set search_path='' as $$
declare e jsonb;a jsonb;refs text[];seen text[]:='{}';n text;
begin
 if c is null or jsonb_typeof(c)<>'object' or jsonb_typeof(c->'evidence') is distinct from 'array' or jsonb_typeof(c->'conclusions') is distinct from 'array' or octet_length(c::text)>100000 then raise exception 'Invalid content'; end if;
 if jsonb_array_length(c->'evidence')>100 or jsonb_array_length(c->'conclusions')>100 then raise exception 'Content limit';end if;
 for e in select value from jsonb_array_elements(c->'evidence') loop
  if exists(select 1 from unnest(array['id','source','observedAt','subjectType','subjectId','kind','classification','verification','confidence','note']) f where jsonb_typeof(e->f) is distinct from 'string') then raise exception 'Evidence fields must be strings';end if;
  if jsonb_typeof(e)<>'object' or coalesce(e->>'id','')!~'^[A-Za-z0-9_-]{1,100}$' or e->>'id'=any(seen)
   or coalesce(length(btrim(e->>'source')),0) not between 1 and 240 or coalesce(length(btrim(e->>'note')),0) not between 1 and 4000
   or coalesce(e->>'observedAt','')!~'^\d{4}-\d{2}-\d{2}$'
   or coalesce(e->>'subjectType','') not in ('Club','Player','Match')
   or coalesce(e->>'kind','') not in ('CanonicalReference','ManualObservation','ExternalReference','VideoReference','StructuredPerformance')
   or coalesce(e->>'classification','') not in ('FACT','INTERNAL STAFF ASSESSMENT','UNKNOWN')
   or coalesce(e->>'verification','') not in ('Verified','Unverified','Unknown')
   or coalesce(e->>'confidence','') not in ('High','Medium','Low','Unknown') then raise exception 'Invalid evidence';end if;
  perform (e->>'observedAt')::date;
  if not e ? 'reference' or (e->'reference'<>'null'::jsonb and (jsonb_typeof(e->'reference')<>'string' or e->>'reference'!~'^https?://' or length(e->>'reference')>2000)) then raise exception 'Invalid reference';end if;
  if e->>'classification'='FACT' and (e->>'kind'<>'CanonicalReference' or e->>'verification'<>'Verified') then raise exception 'Unverified fact';end if;
  if e->>'subjectType'='Club' and e->>'subjectId' is distinct from opponent then raise exception 'Wrong Club subject';end if;
  if e->>'subjectType'='Player' and not exists(select 1 from public.project_gm_squad_memberships m where m.player_id=e->>'subjectId' and m.club_id=opponent) then raise exception 'Unknown opponent Player';end if;
  if e->>'subjectType'='Match' and not exists(select 1 from public.project_gm_matches m where m.id=e->>'subjectId' and opponent in(m.home_club_id,m.away_club_id)) then raise exception 'Wrong Match subject';end if;
  seen:=array_append(seen,e->>'id');
 end loop;
 refs:=seen;seen:='{}';
 for a in select value from jsonb_array_elements(c->'conclusions') loop
  if exists(select 1 from unnest(array['id','section','category','classification','text']) f where jsonb_typeof(a->f) is distinct from 'string') then raise exception 'Analysis fields must be strings';end if;
  if coalesce(a->>'id','')!~'^[A-Za-z0-9_-]{1,100}$' or a->>'id'=any(seen) or coalesce(length(btrim(a->>'text')),0) not between 1 and 4000
   or coalesce(a->>'classification','') not in ('ANALYSIS','INTERNAL STAFF ASSESSMENT')
   or coalesce(a->>'section','') not in ('Strengths','Weaknesses','Key Players','Tactical / Match Notes','How We Can Hurt Them','What We Must Protect Against')
   or coalesce(a->>'category','') not in ('build-up','progression','chance-creation','crossing','cutbacks','through-balls','direct-play','transitions','set-pieces','press','block-height','transition-defence','wide-defending','box-defending','set-piece-defence','turnovers','space-behind','weak-side','aerial','cross-defending','cutback-defending','second-balls','pressure-resistance','key-threat','creator','finisher','progression-outlet','defensive-target','recent-form','other')
   or jsonb_typeof(a->'evidenceIds') is distinct from 'array' then raise exception 'Invalid analysis';end if;
  if jsonb_array_length(a->'evidenceIds')=0 then raise exception 'Evidence required';end if;
  for n in select jsonb_array_elements_text(a->'evidenceIds') loop if not n=any(refs) then raise exception 'Missing evidence';end if;end loop;
  if (select count(*)<>count(distinct value) from jsonb_array_elements_text(a->'evidenceIds')) then raise exception 'Duplicate evidence link';end if;
  if a->>'section'='Key Players' then
   if coalesce(a->>'keyRole','') not in ('Key Threat','Creator','Finisher','Progression Outlet','Defensive Target','Other') or not exists(select 1 from public.project_gm_squad_memberships m where m.player_id=a->>'playerId' and m.club_id=opponent) then raise exception 'Invalid key Player';end if;
  elsif a->'playerId' is distinct from 'null'::jsonb or a->'keyRole' is distinct from 'null'::jsonb then raise exception 'Unexpected Player';end if;
  seen:=array_append(seen,a->>'id');
 end loop;
end;$$;

create function public.project_gm_guard_opponent_document() returns trigger language plpgsql set search_path='' as $$
begin
 perform public.project_gm_validate_opponent_content(new.content,new.opponent_club_id);
 if tg_op='UPDATE' and (new.owner_club_id<>old.owner_club_id or new.opponent_club_id<>old.opponent_club_id or new.id<>old.id or new.revision<>old.revision+1) then raise exception 'Immutable scope or revision';end if;
 if tg_table_name='project_gm_opponent_reports' then
  if not exists(select 1 from public.project_gm_matches m join public.project_gm_competition_seasons s on s.id=m.competition_season_id where m.id=new.match_id and m.club_scope_id=new.owner_club_id and s.season_id=new.season_id and new.opponent_club_id in(m.home_club_id,m.away_club_id)) then raise exception 'Invalid fixture scope';end if;
  if tg_op='UPDATE' and (new.match_id<>old.match_id or new.season_id<>old.season_id or new.source_knowledge_id is distinct from old.source_knowledge_id or new.source_knowledge_revision is distinct from old.source_knowledge_revision or new.source_snapshot is distinct from old.source_snapshot) then raise exception 'Immutable report provenance';end if;
 end if;
 return new;
end;$$;
create trigger gm15_knowledge_guard before insert or update on public.project_gm_opponent_knowledge for each row execute function public.project_gm_guard_opponent_document();
create trigger gm15_report_guard before insert or update on public.project_gm_opponent_reports for each row execute function public.project_gm_guard_opponent_document();

create function public.project_gm_save_opponent_document(p_club_id text,p_season_id text,p_opponent_id text,p_match_id text,p_command jsonb) returns jsonb language plpgsql security definer set search_path='' as $$
declare k public.project_gm_opponent_knowledge;r public.project_gm_opponent_reports;v integer;sv integer;result jsonb;
begin
 if auth.uid() is null or not public.project_gm_has_club_permission(p_club_id,'opponent_intelligence:read') or not public.project_gm_has_club_permission(p_club_id,'opponent_intelligence:write') then raise exception 'Denied' using errcode='42501';end if;
 if not exists(select 1 from public.project_gm_seasons where id=p_season_id and club_id=p_club_id) or p_opponent_id=p_club_id or not exists(select 1 from public.project_gm_clubs where id=p_opponent_id) then raise exception 'Invalid context';end if;
 if not p_command ? 'expectedRevision' or not p_command ? 'snapshotKnowledgeRevision' or jsonb_typeof(p_command->'expectedRevision') not in ('null','number') or jsonb_typeof(p_command->'snapshotKnowledgeRevision') not in ('null','number') then raise exception 'Revision required';end if;
 v:=(p_command->>'expectedRevision')::integer;sv:=(p_command->>'snapshotKnowledgeRevision')::integer;
 if v<1 or sv<1 then raise exception 'Invalid revision';end if;
 perform pg_advisory_xact_lock(hashtextextended(p_club_id||':'||p_opponent_id||':'||coalesce(p_match_id,''),0));
 if p_match_id is null then
  if sv is not null then raise exception 'Invalid snapshot';end if;
  select * into k from public.project_gm_opponent_knowledge where owner_club_id=p_club_id and opponent_club_id=p_opponent_id for update;
  if k.revision is distinct from v then raise exception 'Stale revision' using errcode='40001';end if;
  if k.id is null then insert into public.project_gm_opponent_knowledge(owner_club_id,opponent_club_id,revision,content,updated_by) values(p_club_id,p_opponent_id,1,p_command->'content',auth.uid()) returning * into k;
  else update public.project_gm_opponent_knowledge set content=p_command->'content',revision=revision+1,updated_at=now(),updated_by=auth.uid() where id=k.id returning * into k;end if;
  result:=to_jsonb(k);
 else
  select * into r from public.project_gm_opponent_reports where owner_club_id=p_club_id and match_id=p_match_id for update;
  if r.revision is distinct from v or (r.id is not null and (sv is not null or r.season_id<>p_season_id or r.opponent_club_id<>p_opponent_id)) then raise exception 'Stale revision or immutable snapshot' using errcode='40001';end if;
  if r.id is null then
   if sv is not null then select * into k from public.project_gm_opponent_knowledge where owner_club_id=p_club_id and opponent_club_id=p_opponent_id for share;if k.revision is distinct from sv then raise exception 'Source changed' using errcode='40001';end if;end if;
   insert into public.project_gm_opponent_reports(owner_club_id,opponent_club_id,season_id,match_id,revision,content,source_knowledge_id,source_knowledge_revision,source_snapshot,updated_by) values(p_club_id,p_opponent_id,p_season_id,p_match_id,1,p_command->'content',k.id,k.revision,k.content,auth.uid()) returning * into r;
  else update public.project_gm_opponent_reports set content=p_command->'content',revision=revision+1,updated_at=now(),updated_by=auth.uid() where id=r.id and opponent_club_id=p_opponent_id returning * into r;if r.id is null then raise exception 'Wrong opponent';end if;end if;
  result:=to_jsonb(r);
 end if;
 return result;
end;$$;
revoke all on function public.project_gm_validate_opponent_content(jsonb,text),public.project_gm_guard_opponent_document(),public.project_gm_save_opponent_document(text,text,text,text,jsonb) from public,anon,authenticated;
grant execute on function public.project_gm_save_opponent_document(text,text,text,text,jsonb) to authenticated;
create function public.project_gm_opponent_context(p_club_id text,p_season_id text,p_opponent_id text,p_match_id text) returns jsonb language plpgsql stable security definer set search_path='' as $$
declare opponent text:=p_opponent_id;name text;matches jsonb;players jsonb;
begin
 if auth.uid() is null or not public.project_gm_has_club_permission(p_club_id,'opponent_intelligence:read') then raise exception 'Denied' using errcode='42501';end if;
 if not exists(select 1 from public.project_gm_seasons where id=p_season_id and club_id=p_club_id) then raise exception 'Invalid scope';end if;
 if p_match_id is not null then
  select case when m.home_club_id=p_club_id then m.away_club_id else m.home_club_id end into opponent from public.project_gm_matches m join public.project_gm_competition_seasons s on s.id=m.competition_season_id where m.id=p_match_id and m.club_scope_id=p_club_id and s.season_id=p_season_id;
  if opponent is null or (p_opponent_id is not null and p_opponent_id<>opponent) then raise exception 'Match unavailable';end if;
 end if;
 select c.name into name from public.project_gm_clubs c where c.id=opponent and c.id<>p_club_id;
 if name is null then raise exception 'Opponent unavailable';end if;
 select coalesce(jsonb_agg(x order by x.kickoff_at desc),'[]'::jsonb) into matches from
 (select m.id,m.kickoff_at,m.status,m.home_score,m.away_score from public.project_gm_matches m where m.club_scope_id=p_club_id and opponent in(m.home_club_id,m.away_club_id) order by m.kickoff_at desc limit 10) x;
 select coalesce(jsonb_agg(x order by x.id,x.season_id),'[]'::jsonb) into players from
 (select p.id,p.name,m.season_id,m.squad_data_status as verification,m.squad_source_record_id as source_id from public.project_gm_squad_memberships m join public.project_gm_players p on p.id=m.player_id where m.club_id=opponent and m.squad_data_status in ('Public','Verified') and m.squad_source_record_id is not null limit 200) x;
 return jsonb_build_object('opponentId',opponent,'opponentName',name,'matches',matches,'players',players,'coverage','Only recorded matches within the analyzing club scope; not a complete form sample. Listed squad memberships are source snapshots, not complete current registrations.');
end;$$;
revoke all on function public.project_gm_opponent_context(text,text,text,text) from public,anon,authenticated;
grant execute on function public.project_gm_opponent_context(text,text,text,text) to authenticated;
commit;
