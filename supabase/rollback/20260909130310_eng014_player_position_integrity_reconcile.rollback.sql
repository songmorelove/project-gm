-- Separately approval-gated. Never discovered/executed as a forward migration.
begin;
set local lock_timeout = '5s';
set local statement_timeout = '30s';
lock table public.project_gm_player_positions in access exclusive mode;
do $$
declare
  existing_oid oid;
  expected_keys smallint[];
begin
  select oid into existing_oid from pg_catalog.pg_constraint
  where conrelid='public.project_gm_player_positions'::regclass
    and conname='project_gm_player_positions_player_id_position_code_key';
  if existing_oid is null then return; end if;
  if pg_catalog.obj_description(existing_oid,'pg_constraint') is distinct from
    'Created by 20260909130310_eng014_player_position_integrity_reconcile; guarded rollback ownership' then
    raise exception 'ENG014 rollback refused: constraint was not introduced by this correction';
  end if;
  select array[
    (select attnum from pg_catalog.pg_attribute where attrelid='public.project_gm_player_positions'::regclass and attname='player_id' and not attisdropped),
    (select attnum from pg_catalog.pg_attribute where attrelid='public.project_gm_player_positions'::regclass and attname='position_code' and not attisdropped)
  ]::smallint[] into expected_keys;
  if not exists(select 1 from pg_catalog.pg_constraint c join pg_catalog.pg_index i on i.indexrelid=c.conindid
    where c.oid=existing_oid and c.contype='u' and c.conkey=expected_keys
      and c.convalidated and not c.condeferrable and not c.condeferred
      and i.indisunique and i.indisvalid and i.indisready and not i.indnullsnotdistinct) then
    raise exception 'ENG014 rollback refused: constraint definition changed';
  end if;
  -- RESTRICT aborts on unexpected dependencies. PostgreSQL removes only its backing index.
  alter table public.project_gm_player_positions
    drop constraint project_gm_player_positions_player_id_position_code_key restrict;
end
$$;
commit;
