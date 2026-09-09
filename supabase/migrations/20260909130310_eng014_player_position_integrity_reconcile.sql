-- ENG014 closeout: additive integrity repair. No canonical data writes.
begin;
set local lock_timeout = '5s';
set local statement_timeout = '30s';
lock table public.project_gm_player_positions in access exclusive mode;

do $$
declare
  expected_keys smallint[];
  existing_oid oid;
begin
  select array[
    (select attnum from pg_catalog.pg_attribute where attrelid='public.project_gm_player_positions'::regclass and attname='player_id' and not attisdropped),
    (select attnum from pg_catalog.pg_attribute where attrelid='public.project_gm_player_positions'::regclass and attname='position_code' and not attisdropped)
  ]::smallint[] into expected_keys;
  if array_position(expected_keys,null) is not null then
    raise exception 'ENG014 integrity: expected player-position columns missing';
  end if;
  select oid into existing_oid from pg_catalog.pg_constraint
  where conrelid='public.project_gm_player_positions'::regclass
    and conname='project_gm_player_positions_player_id_position_code_key';
  if existing_oid is not null then
    if not exists(select 1 from pg_catalog.pg_constraint c join pg_catalog.pg_index i on i.indexrelid=c.conindid
      where c.oid=existing_oid and c.contype='u' and c.conkey=expected_keys
        and c.convalidated and not c.condeferrable and not c.condeferred
        and i.indisunique and i.indisvalid and i.indisready and not i.indnullsnotdistinct) then
      raise exception 'ENG014 integrity: existing constraint definition conflicts';
    end if;
    -- Do not claim ownership or alter a constraint created by an earlier migration.
    return;
  end if;
  if exists(select 1 from pg_catalog.pg_constraint
    where conrelid='public.project_gm_player_positions'::regclass and contype='u' and conkey=expected_keys) then
    raise exception 'ENG014 integrity: equivalent constraint has unexpected name; review required';
  end if;
  if exists(select 1 from public.project_gm_player_positions
    where position_code is not null group by player_id,position_code having count(*)>1) then
    raise exception 'ENG014 integrity: duplicate player-position pairs; no automatic deduplication';
  end if;
  alter table public.project_gm_player_positions
    add constraint project_gm_player_positions_player_id_position_code_key unique(player_id,position_code);
  comment on constraint project_gm_player_positions_player_id_position_code_key
    on public.project_gm_player_positions is 'Created by 20260909130310_eng014_player_position_integrity_reconcile; guarded rollback ownership';
end
$$;
commit;
