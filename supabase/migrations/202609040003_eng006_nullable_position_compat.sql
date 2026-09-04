-- Compatibility correction for a database where 202609040001 was applied before
-- the parity oracle exposed an intentionally unmapped NULL position code.
begin;

alter table public.project_gm_player_positions
  add column if not exists id text;

update public.project_gm_player_positions
set id = 'PPO_' || player_id || '_' || coalesce(position_code, 'UNMAPPED')
where id is null;

alter table public.project_gm_player_positions
  alter column id set not null;

alter table public.project_gm_player_positions
  drop constraint if exists project_gm_player_positions_pkey;

alter table public.project_gm_player_positions
  alter column position_code drop not null;

alter table public.project_gm_player_positions
  add constraint project_gm_player_positions_pkey primary key (id);

commit;
