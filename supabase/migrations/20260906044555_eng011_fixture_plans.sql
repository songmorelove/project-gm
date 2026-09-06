begin;
-- ENG-011: catalogue only, no subjective club preparation seed.
insert into public.project_gm_permissions(code,description) values
('match_plan:read','Read internal fixture preparation'),('match_plan:write','Write internal fixture preparation') on conflict do nothing;
insert into public.project_gm_roles(id,code,name,description,is_system) values
('ROLE_MATCH_PREP_READER_V1','match_prep_reader','Match Prep reader','Read match preparation',true),
('ROLE_MATCH_PREP_EDITOR_V1','match_prep_editor','Match Prep editor','Write fixture plans, not Master Tactics',true) on conflict do nothing;
insert into public.project_gm_role_permissions(role_id,permission_code)
select role_id,permission_code from (values('ROLE_MATCH_PREP_READER_V1'),('ROLE_MATCH_PREP_EDITOR_V1')) r(role_id)
cross join (values('squad:read'),('fixtures:read'),('tactics:read'),('match_plan:read')) p(permission_code) on conflict do nothing;
insert into public.project_gm_role_permissions values('ROLE_MATCH_PREP_EDITOR_V1','match_plan:write') on conflict do nothing;

create table public.project_gm_fixture_tactical_plans(
 id text primary key default ('FPL_'||gen_random_uuid()::text),
 match_id text not null references public.project_gm_matches(id),
 club_id text not null references public.project_gm_clubs(id),
 season_id text not null references public.project_gm_seasons(id),
 name text not null check(length(btrim(name)) between 1 and 120),
 source_master_tactic_id text,source_master_tactic_revision integer check(source_master_tactic_revision>0),
 revision integer not null default 1 check(revision>0),
 data_category text not null default 'InternalData' check(data_category='InternalData'),
 created_by uuid not null references public.project_gm_users(auth_user_id),
 updated_by uuid not null references public.project_gm_users(auth_user_id),
 created_at timestamptz not null default now(),updated_at timestamptz not null default now(),
 unique(club_id,match_id),unique(id,club_id,season_id),
 check((source_master_tactic_id is null)=(source_master_tactic_revision is null)),
 foreign key(source_master_tactic_id,club_id,season_id) references public.project_gm_tactics(id,club_id,season_id)
);
create index project_gm_fixture_plan_match_idx on public.project_gm_fixture_tactical_plans(match_id);
create index project_gm_fixture_plan_source_idx on public.project_gm_fixture_tactical_plans(source_master_tactic_id);
create table public.project_gm_fixture_plan_roster(
 plan_id text not null references public.project_gm_fixture_tactical_plans(id) on delete cascade,
 player_id text not null references public.project_gm_players(id),
 roster_kind text not null check(roster_kind in ('TACTICAL','PLANNED')),
 selection text not null check(selection in ('XI','BENCH')),
 sort_order integer not null check(sort_order>0),
 club_id text not null,season_id text not null,
 primary key(plan_id,roster_kind,player_id),unique(plan_id,roster_kind,selection,sort_order),
 foreign key(plan_id,club_id,season_id) references public.project_gm_fixture_tactical_plans(id,club_id,season_id) on delete cascade,
 foreign key(club_id,season_id,player_id) references public.project_gm_squad_memberships(club_id,season_id,player_id)
);
create index project_gm_fixture_plan_roster_player_idx on public.project_gm_fixture_plan_roster(player_id);
-- Explicit ownership: fixture boards reference their plan in the same club/season.
-- Master boards retain NULL ownership and their existing phase relationship.
alter table public.project_gm_tactical_boards add column fixture_plan_id text;
alter table public.project_gm_tactical_boards add constraint eng011_board_plan_fk
 foreign key(fixture_plan_id,club_id,season_id) references public.project_gm_fixture_tactical_plans(id,club_id,season_id) on delete cascade;
alter table public.project_gm_tactical_boards add constraint eng011_board_plan_unique unique(id,fixture_plan_id,club_id,season_id);
create index eng011_board_plan_idx on public.project_gm_tactical_boards(fixture_plan_id);
create table public.project_gm_fixture_plan_phases(
 plan_id text not null,club_id text not null,season_id text not null,
 phase_code text not null check(phase_code in ('BASE','IN_POSSESSION','OUT_OF_POSSESSION','POSSESSION_WON','POSSESSION_LOST')),
 board_id text not null unique,primary key(plan_id,phase_code),
 foreign key(plan_id,club_id,season_id) references public.project_gm_fixture_tactical_plans(id,club_id,season_id) on delete cascade,
 foreign key(board_id,plan_id,club_id,season_id) references public.project_gm_tactical_boards(id,fixture_plan_id,club_id,season_id) on delete cascade
);
-- Protect both directions of board ownership, including administrative mistakes.
create function public.project_gm_eng011_board_owner_guard() returns trigger language plpgsql set search_path='' as $fn$
begin
 if TG_TABLE_NAME='project_gm_tactic_phases' then
   perform 1 from public.project_gm_tactical_boards where id=new.board_id and fixture_plan_id is null for update;
   if not found then raise exception 'Master phase cannot own fixture board.'; end if;
 else
   if new.fixture_plan_id is not null and exists(select 1 from public.project_gm_tactic_phases where board_id=new.id) then raise exception 'Master board cannot become fixture-owned.'; end if;
 end if;
 return new;
end;$fn$;
revoke all on function public.project_gm_eng011_board_owner_guard() from public,anon,authenticated;
create trigger eng011_master_phase_owner before insert or update on public.project_gm_tactic_phases for each row execute function public.project_gm_eng011_board_owner_guard();
create trigger eng011_board_owner before update on public.project_gm_tactical_boards for each row execute function public.project_gm_eng011_board_owner_guard();

create function public.project_gm_eng011_match_scope_guard() returns trigger language plpgsql set search_path='' as $fn$
begin
 if not exists(select 1 from public.project_gm_matches m join public.project_gm_competition_seasons cs on cs.id=m.competition_season_id
 where m.id=new.match_id and m.club_scope_id=new.club_id and cs.season_id=new.season_id) then raise exception 'Invalid club Match season.'; end if;
 return new;
end;$fn$;
revoke all on function public.project_gm_eng011_match_scope_guard() from public,anon,authenticated;
create trigger eng011_match_scope before insert or update on public.project_gm_fixture_tactical_plans for each row execute function public.project_gm_eng011_match_scope_guard();

alter table public.project_gm_fixture_tactical_plans enable row level security;
alter table public.project_gm_fixture_plan_roster enable row level security;
alter table public.project_gm_fixture_plan_phases enable row level security;
create policy project_gm_fixture_plans_read on public.project_gm_fixture_tactical_plans for select to authenticated using(public.project_gm_has_club_permission(club_id,'match_plan:read'));
create policy project_gm_fixture_roster_read on public.project_gm_fixture_plan_roster for select to authenticated using(exists(select 1 from public.project_gm_fixture_tactical_plans p where p.id=plan_id));
create policy project_gm_fixture_phases_read on public.project_gm_fixture_plan_phases for select to authenticated using(public.project_gm_has_club_permission(club_id,'match_plan:read'));
revoke all on public.project_gm_fixture_tactical_plans,public.project_gm_fixture_plan_roster,public.project_gm_fixture_plan_phases from public,anon,authenticated;
grant select on public.project_gm_fixture_tactical_plans,public.project_gm_fixture_plan_roster,public.project_gm_fixture_plan_phases to authenticated;
-- Master-only tactics:read must not reveal fixture-board InternalData.
drop policy project_gm_tactical_boards_read on public.project_gm_tactical_boards;
create policy project_gm_tactical_boards_read on public.project_gm_tactical_boards for select to authenticated using(
 case when fixture_plan_id is null then public.project_gm_has_club_permission(club_id,'tactics:read')
 else public.project_gm_has_club_permission(club_id,'match_plan:read') end);
drop policy project_gm_tactical_board_frames_read on public.project_gm_tactical_board_frames;
create policy project_gm_tactical_board_frames_read on public.project_gm_tactical_board_frames for select to authenticated using(exists(select 1 from public.project_gm_tactical_boards b where b.id=board_id));
drop policy project_gm_tactical_board_objects_read on public.project_gm_tactical_board_objects;
create policy project_gm_tactical_board_objects_read on public.project_gm_tactical_board_objects for select to authenticated using(exists(select 1 from public.project_gm_tactical_boards b where b.id=board_id));
create or replace function public.project_gm_save_fixture_plan(p_club_id text,p_season_id text,p_match_id text,p_command jsonb)
returns text language plpgsql security definer set search_path='' as $fn$
declare
 tid text; existing_revision integer; t jsonb; phase_name text; phase_code text; shape text;
 places jsonb; bid text; xi text[]; bench text[]; assigned text[]; selected_count integer;
 board_ids text[]; planned_xi text[]; planned_bench text[]; source_id text; source_revision integer; source_payload jsonb; previous_source text; previous_source_revision integer;
begin
 if auth.uid() is null or not public.project_gm_has_club_permission(p_club_id,'match_plan:write')
   or not public.project_gm_has_club_permission(p_club_id,'match_plan:read')
   or not public.project_gm_has_club_permission(p_club_id,'squad:read')
 then raise exception 'Tactics access denied.' using errcode='42501'; end if;
 if not exists(select 1 from public.project_gm_seasons where id=p_season_id and club_id=p_club_id) then raise exception 'Invalid scope.'; end if;
 if not public.project_gm_has_club_permission(p_club_id,'fixtures:read') then raise exception 'Access denied.' using errcode='42501'; end if;
 if not exists(select 1 from public.project_gm_matches m join public.project_gm_competition_seasons s on s.id=m.competition_season_id where m.id=p_match_id and m.club_scope_id=p_club_id and s.season_id=p_season_id) then raise exception 'Invalid Match scope.' using errcode='42501'; end if;
 if p_command is null or octet_length(p_command::text)>32768 then raise exception 'Invalid plan command.'; end if;
 t:=p_command->'tactic';
 if t is null or t->>'version' is distinct from '1' or jsonb_typeof(t->'name') is distinct from 'string'
   or length(btrim(t->>'name')) not between 1 and 120
   or jsonb_typeof(t->'xiPlayerIds') is distinct from 'array'
   or jsonb_typeof(t->'benchPlayerIds') is distinct from 'array'
   or jsonb_typeof(t->'phaseFormations') is distinct from 'object'
   or jsonb_typeof(t->'placements') is distinct from 'object'
 then raise exception 'Invalid tactic.'; end if;
 select coalesce(array_agg(value),'{}') into xi from jsonb_array_elements_text(t->'xiPlayerIds');
 select coalesce(array_agg(value),'{}') into bench from jsonb_array_elements_text(t->'benchPlayerIds');
 if cardinality(xi)>11 or cardinality(bench)>30 or
 (select count(distinct v) from unnest(xi||bench) v) <> cardinality(xi||bench) then raise exception 'Duplicate or excessive players.'; end if;
 if exists(select 1 from unnest(xi||bench) v where not exists(
 select 1 from public.project_gm_squad_memberships m where m.player_id=v and m.club_id=p_club_id and m.season_id=p_season_id
 and m.squad_status in ('Current squad — club confirmed','Current squad — public listing only'))) then raise exception 'Inactive or out-of-scope Squad player.'; end if;
 if (select count(*) from jsonb_object_keys(t->'phaseFormations')) <> 5 or
    (select count(*) from jsonb_object_keys(t->'placements')) <> 5 or
    t->>'baseFormation' is distinct from t->'phaseFormations'->>'formation' then raise exception 'Invalid phases.'; end if;
 if jsonb_typeof(p_command->'plannedXi') is distinct from 'array' or jsonb_typeof(p_command->'plannedBench') is distinct from 'array' then raise exception 'Invalid planned squad.'; end if;
 select coalesce(array_agg(value),'{}') into planned_xi from jsonb_array_elements_text(p_command->'plannedXi');
 select coalesce(array_agg(value),'{}') into planned_bench from jsonb_array_elements_text(p_command->'plannedBench');
 if cardinality(planned_xi)>11 or (select count(distinct v) from unnest(planned_xi||planned_bench) v)<>cardinality(planned_xi||planned_bench) then raise exception 'Invalid planned squad.'; end if;
 if exists(select 1 from unnest(planned_xi||planned_bench) v where not exists(select 1 from public.project_gm_squad_memberships m where m.player_id=v and m.club_id=p_club_id and m.season_id=p_season_id and m.squad_status in ('Current squad — club confirmed','Current squad — public listing only'))) then raise exception 'Invalid planned member.'; end if;
 source_id:=p_command->>'sourceMasterTacticId'; source_revision:=(p_command->>'sourceMasterTacticRevision')::integer;
 if (source_id is null) <> (source_revision is null) then raise exception 'Invalid source.'; end if;
 -- One plan per club+Match, including concurrent first saves.
 perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(p_club_id||':'||p_match_id||':fixture-plan',0));
 tid:=p_command->>'id';
 if tid is null then
   if p_command->>'expectedRevision' is not null then raise exception 'New tactic has a revision.'; end if;
   if source_id is not null then
     if not public.project_gm_has_club_permission(p_club_id,'tactics:read') then raise exception 'Source denied.' using errcode='42501'; end if;
     perform 1 from public.project_gm_tactics where id=source_id and club_id=p_club_id and season_id=p_season_id and revision=source_revision for share;
     if not found then raise exception 'Source revision conflict.' using errcode='23505'; end if;
     select payload into source_payload from public.project_gm_master_tactics_v1 where id=source_id;
     if source_payload is null or exists(select 1 from unnest(array['baseFormation','phaseFormations','placements','xiPlayerIds','benchPlayerIds']) k where t->k is distinct from source_payload->k) then raise exception 'Source snapshot differs.'; end if;
   end if;
   tid:='FPL_'||gen_random_uuid()::text;
 else
   select revision,source_master_tactic_id,source_master_tactic_revision into existing_revision,previous_source,previous_source_revision from public.project_gm_fixture_tactical_plans where id=tid and club_id=p_club_id and season_id=p_season_id and match_id=p_match_id for update;
   if source_id is distinct from previous_source or source_revision is distinct from previous_source_revision then raise exception 'Source lineage is immutable.'; end if;
   if existing_revision is null then raise exception 'Tactic access denied.' using errcode='42501'; end if;
   if existing_revision is distinct from (p_command->>'expectedRevision')::integer then raise exception 'Tactic revision conflict.' using errcode='23505'; end if;
 end if;
 insert into public.project_gm_fixture_tactical_plans(id,club_id,season_id,match_id,name,source_master_tactic_id,source_master_tactic_revision,created_by,updated_by)
 values(tid,p_club_id,p_season_id,p_match_id,btrim(t->>'name'),source_id,source_revision,auth.uid(),auth.uid())
 on conflict(id) do update set name=excluded.name,revision=public.project_gm_fixture_tactical_plans.revision+1,updated_by=auth.uid(),updated_at=now();
 select array_agg(board_id) into board_ids from public.project_gm_fixture_plan_phases where plan_id=tid;
 delete from public.project_gm_fixture_plan_phases where plan_id=tid;
 delete from public.project_gm_tactical_boards where id=any(coalesce(board_ids,'{}'));
 delete from public.project_gm_fixture_plan_roster where plan_id=tid;
 insert into public.project_gm_fixture_plan_roster select tid,v,'TACTICAL','XI',i::integer,p_club_id,p_season_id from unnest(xi) with ordinality a(v,i);
 insert into public.project_gm_fixture_plan_roster select tid,v,'TACTICAL','BENCH',i::integer,p_club_id,p_season_id from unnest(bench) with ordinality a(v,i);
 insert into public.project_gm_fixture_plan_roster select tid,v,'PLANNED','XI',i::integer,p_club_id,p_season_id from unnest(planned_xi) with ordinality a(v,i);
 insert into public.project_gm_fixture_plan_roster select tid,v,'PLANNED','BENCH',i::integer,p_club_id,p_season_id from unnest(planned_bench) with ordinality a(v,i);
 for phase_name,phase_code in select * from (values ('formation','BASE'),('in-possession','IN_POSSESSION'),('out-of-possession','OUT_OF_POSSESSION'),('possession-won','POSSESSION_WON'),('possession-lost','POSSESSION_LOST')) p(n,c)
 loop
   shape:=t->'phaseFormations'->>phase_name; places:=t->'placements'->phase_name;
   if jsonb_typeof(places) is distinct from 'object' then raise exception 'Invalid phase assignments.'; end if;
   select count(*) into selected_count from public.project_gm_tactic_slot_templates where formation=shape;
   if selected_count<>11 or (select count(*) from jsonb_object_keys(places))<>11 or exists(
     select 1 from public.project_gm_tactic_slot_templates where formation=shape and not places ? slot_id
   ) then raise exception 'Invalid formation slots.'; end if;
   select coalesce(array_agg(value),'{}') into assigned from jsonb_each_text(places) where value is not null;
   if cardinality(assigned)<>cardinality(xi) or (select count(distinct v) from unnest(assigned) v)<>cardinality(assigned)
      or not assigned <@ xi then raise exception 'Invalid or duplicate phase assignment.'; end if;
   bid:='BRD_'||tid||'_'||phase_code;
   insert into public.project_gm_tactical_boards(id,club_id,season_id,formation,fixture_plan_id) values(bid,p_club_id,p_season_id,shape,tid);
   insert into public.project_gm_fixture_plan_phases values(tid,p_club_id,p_season_id,phase_code,bid);
   insert into public.project_gm_tactical_board_frames values(bid,0);
   insert into public.project_gm_tactical_board_objects(board_id,frame_index,formation,slot_id,player_id)
   select bid,0,shape,slot_id,places->>slot_id from public.project_gm_tactic_slot_templates where formation=shape;
 end loop;
 return tid;
end;
$fn$;
revoke all on function public.project_gm_save_fixture_plan(text,text,text,jsonb) from public,anon,authenticated;
grant execute on function public.project_gm_save_fixture_plan(text,text,text,jsonb) to authenticated;

create view public.project_gm_fixture_plans_v1 with(security_invoker=true) as
select t.id,t.club_id,t.season_id,t.match_id,t.created_at,
jsonb_build_object(
 'id',t.id,'matchId',t.match_id,'clubId',t.club_id,'seasonId',t.season_id,'revision',t.revision,'dataCategory',t.data_category,
 'sourceMasterTacticId',t.source_master_tactic_id,'sourceMasterTacticRevision',t.source_master_tactic_revision,
 'createdBy',t.created_by,'updatedBy',t.updated_by,'createdAt',t.created_at,'updatedAt',t.updated_at,
 'plannedXi',coalesce((select jsonb_agg(r.player_id order by r.sort_order) from public.project_gm_fixture_plan_roster r where r.plan_id=t.id and r.roster_kind='PLANNED' and r.selection='XI'),'[]'::jsonb),
 'plannedBench',coalesce((select jsonb_agg(r.player_id order by r.sort_order) from public.project_gm_fixture_plan_roster r where r.plan_id=t.id and r.roster_kind='PLANNED' and r.selection='BENCH'),'[]'::jsonb),
 'tactic',jsonb_build_object(
 'version',1,'id',t.id,'clubId',t.club_id,'seasonId',t.season_id,'name',t.name,
 'revision',t.revision,'dataCategory',t.data_category,
 'createdBy',t.created_by,'updatedBy',t.updated_by,'createdAt',t.created_at,'lastEdited',t.updated_at,
 'baseFormation',(select b.formation from public.project_gm_fixture_plan_phases p join public.project_gm_tactical_boards b on b.id=p.board_id where p.plan_id=t.id and p.phase_code='BASE'),
 'xiPlayerIds',coalesce((select jsonb_agg(r.player_id order by r.sort_order) from public.project_gm_fixture_plan_roster r where r.plan_id=t.id and r.roster_kind='TACTICAL' and r.selection='XI'),'[]'::jsonb),
 'benchPlayerIds',coalesce((select jsonb_agg(r.player_id order by r.sort_order) from public.project_gm_fixture_plan_roster r where r.plan_id=t.id and r.roster_kind='TACTICAL' and r.selection='BENCH'),'[]'::jsonb),
 'phaseFormations',(select jsonb_object_agg(p.phase_key,p.formation) from (
   select case p.phase_code when 'BASE' then 'formation' else replace(lower(p.phase_code),'_','-') end phase_key,b.formation
   from public.project_gm_fixture_plan_phases p join public.project_gm_tactical_boards b on b.id=p.board_id where p.plan_id=t.id
 ) p),
 'placements',(select jsonb_object_agg(p.phase_key,p.placements) from (
   select case p.phase_code when 'BASE' then 'formation' else replace(lower(p.phase_code),'_','-') end phase_key,
   (select jsonb_object_agg(o.slot_id,o.player_id) from public.project_gm_tactical_board_objects o where o.board_id=p.board_id) placements
   from public.project_gm_fixture_plan_phases p where p.plan_id=t.id
 ) p),
 'boards',(select jsonb_object_agg(p.phase_key,p.board) from (
   select case p.phase_code when 'BASE' then 'formation' else replace(lower(p.phase_code),'_','-') end phase_key,
   jsonb_build_object('id',b.id,'coordinateSystem',b.coordinate_system,'frames',(
     select jsonb_agg(jsonb_build_object('id',b.id||':0','index',f.frame_index,'objects',(
       select jsonb_agg(jsonb_build_object('id',o.slot_id,'slotId',o.slot_id,'type',o.object_type,'playerId',o.player_id,'role',s.role,'x',s.x,'y',s.y) order by s.sort_order)
       from public.project_gm_tactical_board_objects o join public.project_gm_tactic_slot_templates s on s.formation=o.formation and s.slot_id=o.slot_id
       where o.board_id=b.id and o.frame_index=f.frame_index
     ))) from public.project_gm_tactical_board_frames f where f.board_id=b.id
   )) board from public.project_gm_fixture_plan_phases p join public.project_gm_tactical_boards b on b.id=p.board_id where p.plan_id=t.id
 ) p)
)) payload
from public.project_gm_fixture_tactical_plans t;
revoke all on public.project_gm_fixture_plans_v1 from public,anon,authenticated;
grant select on public.project_gm_fixture_plans_v1 to authenticated;

commit;
