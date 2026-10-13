begin;
create table public.project_gm_coaching_documents (
 id uuid primary key,
 club_id text not null references public.project_gm_clubs(id),
 season_id text not null references public.project_gm_seasons(id),
 kind text not null check(kind in ('planner','board')),
 payload jsonb not null check(jsonb_typeof(payload)='object' and octet_length(payload::text)<=200000),
 revision integer not null default 1 check(revision>0),
 data_category text not null default 'InternalData' check(data_category='InternalData'),
 created_by uuid not null default auth.uid(),
 updated_by uuid not null default auth.uid(),
 created_at timestamptz not null default now(),
 updated_at timestamptz not null default now()
);
create index coaching_documents_scope_idx on public.project_gm_coaching_documents(club_id,season_id,kind,updated_at desc);
create index coaching_documents_season_idx on public.project_gm_coaching_documents(season_id);
alter table public.project_gm_coaching_documents enable row level security;
revoke all on public.project_gm_coaching_documents from public,anon,authenticated;
grant select on public.project_gm_coaching_documents to authenticated;
grant insert(id,club_id,season_id,kind,payload) on public.project_gm_coaching_documents to authenticated;
grant update(payload) on public.project_gm_coaching_documents to authenticated;
create policy coaching_documents_read on public.project_gm_coaching_documents for select to authenticated
 using(public.project_gm_has_club_permission(club_id,case kind when 'planner' then 'squad_depth:read' else 'tactics:read' end));
create policy coaching_documents_insert on public.project_gm_coaching_documents for insert to authenticated
 with check(public.project_gm_has_club_permission(club_id,case kind when 'planner' then 'squad_depth:write' else 'tactics:write' end));
create policy coaching_documents_update on public.project_gm_coaching_documents for update to authenticated
 using(public.project_gm_has_club_permission(club_id,case kind when 'planner' then 'squad_depth:write' else 'tactics:write' end))
 with check(public.project_gm_has_club_permission(club_id,case kind when 'planner' then 'squad_depth:write' else 'tactics:write' end));
create function public.project_gm_validate_coaching_document() returns trigger
 language plpgsql security invoker set search_path='' as $$
declare slot record; item jsonb; pid text; ids text[]; total integer;
begin
 if auth.uid() is null then raise exception 'Authentication required' using errcode='42501'; end if;
 if jsonb_typeof(new.payload->'name') is distinct from 'string' or length(btrim(new.payload->>'name')) not between 1 and 120 then
  raise exception 'Invalid document name' using errcode='22023';
 end if;
 if new.kind='planner' then
  if jsonb_typeof(new.payload->'slots') is distinct from 'object' or not exists(select 1 from public.project_gm_tactic_slot_templates where formation=new.payload->>'formation') then
   raise exception 'Invalid planner' using errcode='22023';
  end if;
  for slot in select * from jsonb_each(new.payload->'slots') loop
   if not exists(select 1 from public.project_gm_tactic_slot_templates where formation=new.payload->>'formation' and slot_id=slot.key) or jsonb_typeof(slot.value)<>'array' then
    raise exception 'Invalid slot' using errcode='22023';
   end if;
   select array_agg(value) into ids from jsonb_array_elements_text(slot.value);
   if cardinality(ids)>100 or (select count(distinct x) from unnest(ids) x)<>coalesce(cardinality(ids),0) then raise exception 'Duplicate player' using errcode='22023'; end if;
   foreach pid in array coalesce(ids,'{}'::text[]) loop
    if pid is null or not exists(select 1 from public.project_gm_squad_memberships where player_id=pid and club_id=new.club_id and season_id=new.season_id and squad_status in ('Current squad — club confirmed','Current squad — public listing only')) then raise exception 'Player outside current squad' using errcode='22023'; end if;
   end loop;
  end loop;
 else
  if jsonb_typeof(new.payload->'items') is distinct from 'array' then raise exception 'Invalid board' using errcode='22023'; end if;
  total=jsonb_array_length(new.payload->'items');
  if total>200 or (select count(distinct value->>'id') from jsonb_array_elements(new.payload->'items'))<>total then raise exception 'Invalid board objects' using errcode='22023'; end if;
  for item in select value from jsonb_array_elements(new.payload->'items') loop
   if jsonb_typeof(item->'id') is distinct from 'string' or length(item->>'id') not between 1 and 80 or
      jsonb_typeof(item->'kind') is distinct from 'string' or item->>'kind' not in ('player','opponent','ball','arrow','pass','zone','text') or
      jsonb_typeof(item->'label') is distinct from 'string' or length(item->>'label')>160 or
      jsonb_typeof(item->'x') is distinct from 'number' or jsonb_typeof(item->'y') is distinct from 'number' then raise exception 'Invalid board object' using errcode='22023'; end if;
   if (item->>'x')::numeric not between 0 and 1000 or (item->>'y')::numeric not between 0 and 640 then raise exception 'Invalid coordinates' using errcode='22023'; end if;
   if item ? 'x2' or item ? 'y2' then
    if jsonb_typeof(item->'x2') is distinct from 'number' or jsonb_typeof(item->'y2') is distinct from 'number' then raise exception 'Invalid endpoints' using errcode='22023'; end if;
    if (item->>'x2')::numeric not between 0 and 1000 or (item->>'y2')::numeric not between 0 and 640 then raise exception 'Invalid endpoints' using errcode='22023'; end if;
   end if;
  end loop;
 end if;
 if tg_op='UPDATE' then new.revision=old.revision+1; end if;
 new.updated_by=auth.uid();new.updated_at=clock_timestamp();
 return new;
end $$;
revoke all on function public.project_gm_validate_coaching_document() from public,anon,authenticated;
create trigger validate_coaching_document before insert or update on public.project_gm_coaching_documents for each row execute function public.project_gm_validate_coaching_document();
commit;
