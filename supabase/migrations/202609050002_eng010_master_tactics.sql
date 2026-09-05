begin;
insert into public.project_gm_permissions(code,description) values
('tactics:read','Read club Master Tactics InternalData'),
('tactics:write','Create and edit club Master Tactics InternalData') on conflict do nothing;
insert into public.project_gm_roles(id,code,name,description,is_system) values
('ROLE_TACTICS_READER_V1','tactics_reader','Tactics reader','Read-only Master Tactics',true),
('ROLE_TACTICS_EDITOR_V1','tactics_editor','Tactics editor','Master Tactics authoring',true) on conflict do nothing;
insert into public.project_gm_role_permissions(role_id,permission_code) values
('ROLE_TACTICS_READER_V1','squad:read'),('ROLE_TACTICS_READER_V1','tactics:read'),
('ROLE_TACTICS_EDITOR_V1','squad:read'),('ROLE_TACTICS_EDITOR_V1','tactics:read'),
('ROLE_TACTICS_EDITOR_V1','tactics:write') on conflict do nothing;

-- Neutral UI geometry, never a seeded club tactic.
create table public.project_gm_tactic_slot_templates(
 formation text not null, slot_id text not null, role text not null,
 x numeric not null check(x between 0 and 100), y numeric not null check(y between 0 and 100),
 sort_order integer not null, primary key(formation,slot_id)
);
insert into public.project_gm_tactic_slot_templates values
('4-3-3','gk','GK',50,90,1),
('4-3-3','lb','LB',16,72,2),
('4-3-3','lcb','CB',38,76,3),
('4-3-3','rcb','CB',62,76,4),
('4-3-3','rb','RB',84,72,5),
('4-3-3','lcm','CM',28,51,6),
('4-3-3','dm','DM',50,59,7),
('4-3-3','rcm','CM',72,51,8),
('4-3-3','lw','LW',18,24,9),
('4-3-3','st','ST',50,17,10),
('4-3-3','rw','RW',82,24,11),
('4-2-3-1','gk','GK',50,90,1),
('4-2-3-1','lb','LB',16,72,2),
('4-2-3-1','lcb','CB',38,76,3),
('4-2-3-1','rcb','CB',62,76,4),
('4-2-3-1','rb','RB',84,72,5),
('4-2-3-1','ldm','DM',38,57,6),
('4-2-3-1','rdm','DM',62,57,7),
('4-2-3-1','lam','AM',22,35,8),
('4-2-3-1','am','AM',50,39,9),
('4-2-3-1','ram','AM',78,35,10),
('4-2-3-1','st','ST',50,16,11),
('4-4-2','gk','GK',50,90,1),
('4-4-2','lb','LB',16,72,2),
('4-4-2','lcb','CB',38,76,3),
('4-4-2','rcb','CB',62,76,4),
('4-4-2','rb','RB',84,72,5),
('4-4-2','lm','LM',16,47,6),
('4-4-2','lcm','CM',39,52,7),
('4-4-2','rcm','CM',61,52,8),
('4-4-2','rm','RM',84,47,9),
('4-4-2','lst','ST',38,20,10),
('4-4-2','rst','ST',62,20,11),
('3-4-3','gk','GK',50,90,1),
('3-4-3','lcb','CB',25,74,2),
('3-4-3','cb','CB',50,78,3),
('3-4-3','rcb','CB',75,74,4),
('3-4-3','lm','LM',13,49,5),
('3-4-3','lcm','CM',39,54,6),
('3-4-3','rcm','CM',61,54,7),
('3-4-3','rm','RM',87,49,8),
('3-4-3','lw','LW',20,23,9),
('3-4-3','st','ST',50,16,10),
('3-4-3','rw','RW',80,23,11),
('3-5-2','gk','GK',50,90,1),
('3-5-2','lcb','CB',25,74,2),
('3-5-2','cb','CB',50,78,3),
('3-5-2','rcb','CB',75,74,4),
('3-5-2','lwb','LWB',12,50,5),
('3-5-2','lcm','CM',35,54,6),
('3-5-2','dm','DM',50,62,7),
('3-5-2','rcm','CM',65,54,8),
('3-5-2','rwb','RWB',88,50,9),
('3-5-2','lst','ST',38,20,10),
('3-5-2','rst','ST',62,20,11),
('4-1-4-1','gk','GK',50,90,1),
('4-1-4-1','lb','LB',16,72,2),
('4-1-4-1','lcb','CB',38,76,3),
('4-1-4-1','rcb','CB',62,76,4),
('4-1-4-1','rb','RB',84,72,5),
('4-1-4-1','dm','DM',50,61,6),
('4-1-4-1','lm','LM',15,42,7),
('4-1-4-1','lcm','CM',39,48,8),
('4-1-4-1','rcm','CM',61,48,9),
('4-1-4-1','rm','RM',85,42,10),
('4-1-4-1','st','ST',50,17,11);

create table public.project_gm_tactics(
 id text primary key default ('TAC_' || gen_random_uuid()::text),
 club_id text not null references public.project_gm_clubs(id),
 season_id text not null references public.project_gm_seasons(id),
 name text not null check(length(btrim(name)) between 1 and 120),
 is_active boolean not null default true, is_default boolean not null default false,
 revision integer not null default 1 check(revision > 0),
 data_category text not null default 'InternalData' check(data_category='InternalData'),
 created_by uuid not null references public.project_gm_users(auth_user_id),
 updated_by uuid not null references public.project_gm_users(auth_user_id),
 created_at timestamptz not null default now(), updated_at timestamptz not null default now(),
 check(not is_default or is_active), unique(id,club_id,season_id)
);
create unique index project_gm_tactics_one_default on public.project_gm_tactics(club_id,season_id) where is_default;
create table public.project_gm_tactic_roster(
 tactic_id text not null references public.project_gm_tactics(id) on delete cascade,
 player_id text not null references public.project_gm_players(id),
 selection text not null check(selection in ('XI','BENCH')),
 sort_order integer not null check(sort_order>0),
 primary key(tactic_id,player_id), unique(tactic_id,selection,sort_order)
);
create table public.project_gm_tactical_boards(
 id text primary key, club_id text not null references public.project_gm_clubs(id),
 season_id text not null references public.project_gm_seasons(id),
 coordinate_system text not null default 'PERCENT_TOP_LEFT' check(coordinate_system='PERCENT_TOP_LEFT'),
 formation text not null,
 data_category text not null default 'InternalData' check(data_category='InternalData'),
 unique(id,club_id,season_id), unique(id,formation)
);
create table public.project_gm_tactic_phases(
 tactic_id text not null, club_id text not null, season_id text not null,
 phase_code text not null check(phase_code in ('BASE','IN_POSSESSION','OUT_OF_POSSESSION','POSSESSION_WON','POSSESSION_LOST')),
 board_id text not null unique,
 primary key(tactic_id,phase_code),
 foreign key(tactic_id,club_id,season_id) references public.project_gm_tactics(id,club_id,season_id) on delete cascade,
 foreign key(board_id,club_id,season_id) references public.project_gm_tactical_boards(id,club_id,season_id)
);
create table public.project_gm_tactical_board_frames(
 board_id text not null references public.project_gm_tactical_boards(id) on delete cascade,
 frame_index integer not null check(frame_index=0),
 primary key(board_id,frame_index)
);
create table public.project_gm_tactical_board_objects(
 board_id text not null, frame_index integer not null, formation text not null,
 slot_id text not null, object_type text not null default 'PLAYER_MARKER' check(object_type='PLAYER_MARKER'),
 player_id text references public.project_gm_players(id),
 primary key(board_id,frame_index,slot_id),
 unique(board_id,frame_index,player_id),
 foreign key(board_id,frame_index) references public.project_gm_tactical_board_frames(board_id,frame_index) on delete cascade,
 foreign key(board_id,formation) references public.project_gm_tactical_boards(id,formation) on delete cascade,
 foreign key(formation,slot_id) references public.project_gm_tactic_slot_templates(formation,slot_id)
);
alter table public.project_gm_tactic_slot_templates enable row level security;
create policy project_gm_tactic_slot_templates_read on public.project_gm_tactic_slot_templates for select to authenticated using (true);
revoke all on public.project_gm_tactic_slot_templates from public,anon,authenticated;
grant select on public.project_gm_tactic_slot_templates to authenticated;
alter table public.project_gm_tactics enable row level security;
create policy project_gm_tactics_read on public.project_gm_tactics for select to authenticated using (public.project_gm_has_club_permission(club_id,'tactics:read'));
revoke all on public.project_gm_tactics from public,anon,authenticated;
grant select on public.project_gm_tactics to authenticated;
alter table public.project_gm_tactic_roster enable row level security;
create policy project_gm_tactic_roster_read on public.project_gm_tactic_roster for select to authenticated using (exists(select 1 from public.project_gm_tactics t where t.id=tactic_id and public.project_gm_has_club_permission(t.club_id,'tactics:read')));
revoke all on public.project_gm_tactic_roster from public,anon,authenticated;
grant select on public.project_gm_tactic_roster to authenticated;
alter table public.project_gm_tactical_boards enable row level security;
create policy project_gm_tactical_boards_read on public.project_gm_tactical_boards for select to authenticated using (public.project_gm_has_club_permission(club_id,'tactics:read'));
revoke all on public.project_gm_tactical_boards from public,anon,authenticated;
grant select on public.project_gm_tactical_boards to authenticated;
alter table public.project_gm_tactic_phases enable row level security;
create policy project_gm_tactic_phases_read on public.project_gm_tactic_phases for select to authenticated using (public.project_gm_has_club_permission(club_id,'tactics:read'));
revoke all on public.project_gm_tactic_phases from public,anon,authenticated;
grant select on public.project_gm_tactic_phases to authenticated;
alter table public.project_gm_tactical_board_frames enable row level security;
create policy project_gm_tactical_board_frames_read on public.project_gm_tactical_board_frames for select to authenticated using (exists(select 1 from public.project_gm_tactical_boards b where b.id=board_id and public.project_gm_has_club_permission(b.club_id,'tactics:read')));
revoke all on public.project_gm_tactical_board_frames from public,anon,authenticated;
grant select on public.project_gm_tactical_board_frames to authenticated;
alter table public.project_gm_tactical_board_objects enable row level security;
create policy project_gm_tactical_board_objects_read on public.project_gm_tactical_board_objects for select to authenticated using (exists(select 1 from public.project_gm_tactical_boards b where b.id=board_id and public.project_gm_has_club_permission(b.club_id,'tactics:read')));
revoke all on public.project_gm_tactical_board_objects from public,anon,authenticated;
grant select on public.project_gm_tactical_board_objects to authenticated;

create or replace function public.project_gm_save_master_tactic(p_club_id text,p_season_id text,p_command jsonb)
returns text language plpgsql security definer set search_path='' as $fn$
declare
 tid text; existing_revision integer; t jsonb; phase_name text; phase_code text; shape text;
 places jsonb; bid text; xi text[]; bench text[]; assigned text[]; selected_count integer;
 active_value boolean; default_value boolean; board_ids text[];
begin
 if auth.uid() is null or not public.project_gm_has_club_permission(p_club_id,'tactics:write')
   or not public.project_gm_has_club_permission(p_club_id,'tactics:read')
   or not public.project_gm_has_club_permission(p_club_id,'squad:read')
 then raise exception 'Tactics access denied.' using errcode='42501'; end if;
 if not exists(select 1 from public.project_gm_seasons where id=p_season_id and club_id=p_club_id) then raise exception 'Invalid scope.'; end if;
 if p_command is null or octet_length(p_command::text)>32768
   or jsonb_typeof(p_command->'isActive') is distinct from 'boolean'
   or jsonb_typeof(p_command->'isDefault') is distinct from 'boolean'
 then raise exception 'Invalid tactic command.'; end if;
 t:=p_command->'tactic';
 if t is null or t->>'version' is distinct from '1' or jsonb_typeof(t->'name') is distinct from 'string'
   or length(btrim(t->>'name')) not between 1 and 120
   or jsonb_typeof(t->'xiPlayerIds') is distinct from 'array'
   or jsonb_typeof(t->'benchPlayerIds') is distinct from 'array'
   or jsonb_typeof(t->'phaseFormations') is distinct from 'object'
   or jsonb_typeof(t->'placements') is distinct from 'object'
 then raise exception 'Invalid tactic.'; end if;
 active_value:=(p_command->>'isActive')::boolean; default_value:=(p_command->>'isDefault')::boolean;
 if default_value and not active_value then raise exception 'Default tactic must be active.'; end if;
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
 -- Serialize changes to the default selection within one club-season.
 perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(p_club_id||':'||p_season_id||':tactics',0));
 tid:=p_command->>'id';
 if tid is null then
   if p_command->>'expectedRevision' is not null then raise exception 'New tactic has a revision.'; end if;
   tid:='TAC_'||gen_random_uuid()::text;
 else
   select revision into existing_revision from public.project_gm_tactics where id=tid and club_id=p_club_id and season_id=p_season_id for update;
   if existing_revision is null then raise exception 'Tactic access denied.' using errcode='42501'; end if;
   if existing_revision is distinct from (p_command->>'expectedRevision')::integer then raise exception 'Tactic revision conflict.' using errcode='23505'; end if;
 end if;
 if default_value then
   update public.project_gm_tactics set is_default=false,revision=revision+1,updated_by=auth.uid(),updated_at=now()
   where club_id=p_club_id and season_id=p_season_id and is_default and id<>tid;
 end if;
 insert into public.project_gm_tactics(id,club_id,season_id,name,is_active,is_default,created_by,updated_by)
 values(tid,p_club_id,p_season_id,btrim(t->>'name'),active_value,default_value,auth.uid(),auth.uid())
 on conflict(id) do update set name=excluded.name,is_active=excluded.is_active,is_default=excluded.is_default,
 revision=public.project_gm_tactics.revision+1,updated_by=auth.uid(),updated_at=now();
 select array_agg(board_id) into board_ids from public.project_gm_tactic_phases where tactic_id=tid;
 delete from public.project_gm_tactic_phases where tactic_id=tid;
 delete from public.project_gm_tactical_boards where id=any(coalesce(board_ids,'{}'));
 delete from public.project_gm_tactic_roster where tactic_id=tid;
 insert into public.project_gm_tactic_roster select tid,v,'XI',i::integer from unnest(xi) with ordinality a(v,i);
 insert into public.project_gm_tactic_roster select tid,v,'BENCH',i::integer from unnest(bench) with ordinality a(v,i);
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
   insert into public.project_gm_tactical_boards(id,club_id,season_id,formation) values(bid,p_club_id,p_season_id,shape);
   insert into public.project_gm_tactic_phases values(tid,p_club_id,p_season_id,phase_code,bid);
   insert into public.project_gm_tactical_board_frames values(bid,0);
   insert into public.project_gm_tactical_board_objects(board_id,frame_index,formation,slot_id,player_id)
   select bid,0,shape,slot_id,places->>slot_id from public.project_gm_tactic_slot_templates where formation=shape;
 end loop;
 return tid;
end;
$fn$;
revoke all on function public.project_gm_save_master_tactic(text,text,jsonb) from public,anon,authenticated;
grant execute on function public.project_gm_save_master_tactic(text,text,jsonb) to authenticated;

create view public.project_gm_master_tactics_v1 with(security_invoker=true) as
select t.id,t.club_id,t.season_id,t.created_at,
jsonb_build_object(
 'version',1,'id',t.id,'clubId',t.club_id,'seasonId',t.season_id,'name',t.name,
 'isActive',t.is_active,'isDefault',t.is_default,'revision',t.revision,'dataCategory',t.data_category,
 'createdBy',t.created_by,'updatedBy',t.updated_by,'createdAt',t.created_at,'lastEdited',t.updated_at,
 'baseFormation',(select b.formation from public.project_gm_tactic_phases p join public.project_gm_tactical_boards b on b.id=p.board_id where p.tactic_id=t.id and p.phase_code='BASE'),
 'xiPlayerIds',coalesce((select jsonb_agg(r.player_id order by r.sort_order) from public.project_gm_tactic_roster r where r.tactic_id=t.id and r.selection='XI'),'[]'::jsonb),
 'benchPlayerIds',coalesce((select jsonb_agg(r.player_id order by r.sort_order) from public.project_gm_tactic_roster r where r.tactic_id=t.id and r.selection='BENCH'),'[]'::jsonb),
 'phaseFormations',(select jsonb_object_agg(p.phase_key,p.formation) from (
   select case p.phase_code when 'BASE' then 'formation' else replace(lower(p.phase_code),'_','-') end phase_key,b.formation
   from public.project_gm_tactic_phases p join public.project_gm_tactical_boards b on b.id=p.board_id where p.tactic_id=t.id
 ) p),
 'placements',(select jsonb_object_agg(p.phase_key,p.placements) from (
   select case p.phase_code when 'BASE' then 'formation' else replace(lower(p.phase_code),'_','-') end phase_key,
   (select jsonb_object_agg(o.slot_id,o.player_id) from public.project_gm_tactical_board_objects o where o.board_id=p.board_id) placements
   from public.project_gm_tactic_phases p where p.tactic_id=t.id
 ) p),
 'boards',(select jsonb_object_agg(p.phase_key,p.board) from (
   select case p.phase_code when 'BASE' then 'formation' else replace(lower(p.phase_code),'_','-') end phase_key,
   jsonb_build_object('id',b.id,'coordinateSystem',b.coordinate_system,'frames',(
     select jsonb_agg(jsonb_build_object('id',b.id||':0','index',f.frame_index,'objects',(
       select jsonb_agg(jsonb_build_object('id',o.slot_id,'slotId',o.slot_id,'type',o.object_type,'playerId',o.player_id,'role',s.role,'x',s.x,'y',s.y) order by s.sort_order)
       from public.project_gm_tactical_board_objects o join public.project_gm_tactic_slot_templates s on s.formation=o.formation and s.slot_id=o.slot_id
       where o.board_id=b.id and o.frame_index=f.frame_index
     ))) from public.project_gm_tactical_board_frames f where f.board_id=b.id
   )) board from public.project_gm_tactic_phases p join public.project_gm_tactical_boards b on b.id=p.board_id where p.tactic_id=t.id
 ) p)
) payload
from public.project_gm_tactics t;
revoke all on public.project_gm_master_tactics_v1 from public,anon,authenticated;
grant select on public.project_gm_master_tactics_v1 to authenticated;
commit;
