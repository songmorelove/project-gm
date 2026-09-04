begin;

create table if not exists public.project_gm_source_records (
  id text primary key,
  source_name text not null,
  source_url text not null,
  data_category text not null check (data_category in ('PublicFact', 'VerifiedFact', 'InternalData', 'Analysis', 'Unknown')),
  retrieved_at timestamptz not null,
  unique (source_name, source_url, data_category)
);

create table if not exists public.project_gm_clubs (
  id text primary key,
  name text not null unique,
  source_record_id text references public.project_gm_source_records(id)
);

create table if not exists public.project_gm_seasons (
  id text primary key,
  club_id text not null references public.project_gm_clubs(id),
  label text not null,
  cutoff_label text not null,
  cutoff_date date not null,
  competitive_matches_played integer not null check (competitive_matches_played >= 0),
  stats_source_record_id text not null references public.project_gm_source_records(id),
  unique (club_id, label)
);

create table if not exists public.project_gm_players (
  id text primary key check (id ~ '^PLY_[0-9]{6}$'),
  name text not null,
  full_name text not null,
  nationality text not null,
  second_nationality text,
  date_of_birth date,
  height_cm integer check (height_cm is null or height_cm > 0),
  preferred_foot text not null,
  photo_url text,
  last_updated_at timestamptz not null
);

create table if not exists public.project_gm_player_aliases (
  player_id text not null references public.project_gm_players(id) on delete cascade,
  alias text not null,
  ordinal integer not null check (ordinal >= 0),
  primary key (player_id, alias),
  unique (player_id, ordinal)
);

create table if not exists public.project_gm_positions (
  code text primary key,
  name text not null unique
);

create table if not exists public.project_gm_player_positions (
  id text primary key,
  player_id text not null references public.project_gm_players(id) on delete cascade,
  position_code text references public.project_gm_positions(code),
  source_position text not null,
  data_status text not null check (data_status in ('Verified', 'Public', 'Unknown')),
  is_primary boolean not null default false,
  unique (player_id, position_code)
);

create unique index if not exists project_gm_player_positions_one_primary
  on public.project_gm_player_positions(player_id)
  where is_primary;

create table if not exists public.project_gm_squad_memberships (
  id text primary key,
  club_id text not null references public.project_gm_clubs(id),
  season_id text not null references public.project_gm_seasons(id),
  player_id text not null references public.project_gm_players(id),
  sort_order integer not null check (sort_order > 0),
  shirt_number integer check (shirt_number is null or shirt_number > 0),
  shirt_number_status text not null check (shirt_number_status in ('Verified', 'Public', 'Unknown')),
  squad_status text not null,
  squad_data_status text not null check (squad_data_status in ('Verified', 'Public', 'Unknown')),
  squad_source_record_id text references public.project_gm_source_records(id),
  loan_status text not null,
  parent_club text,
  registration_status text not null,
  join_date date,
  last_updated_at timestamptz not null,
  unique (club_id, season_id, player_id),
  unique (club_id, season_id, sort_order)
);

create table if not exists public.project_gm_contracts (
  id text primary key,
  squad_membership_id text not null unique references public.project_gm_squad_memberships(id) on delete cascade,
  contract_end date,
  contract_status text not null,
  data_status text not null check (data_status in ('Verified', 'Public', 'Unknown')),
  source_record_id text references public.project_gm_source_records(id)
);

create table if not exists public.project_gm_import_runs (
  snapshot_id text primary key,
  source_commit text not null,
  content_sha256 text not null check (content_sha256 ~ '^[a-f0-9]{64}$'),
  expected_player_count integer not null check (expected_player_count > 0),
  imported_at timestamptz not null,
  import_identity text not null,
  result text not null check (result in ('applied', 'matched'))
);

alter table public.project_gm_source_records enable row level security;
alter table public.project_gm_clubs enable row level security;
alter table public.project_gm_seasons enable row level security;
alter table public.project_gm_players enable row level security;
alter table public.project_gm_player_aliases enable row level security;
alter table public.project_gm_positions enable row level security;
alter table public.project_gm_player_positions enable row level security;
alter table public.project_gm_squad_memberships enable row level security;
alter table public.project_gm_contracts enable row level security;
alter table public.project_gm_import_runs enable row level security;

create or replace view public.project_gm_squad_player_v1
with (security_invoker = true)
as
select
  membership.club_id,
  membership.season_id,
  membership.sort_order,
  player.id as player_id,
  player.name,
  player.full_name,
  coalesce(
    (select jsonb_agg(alias.alias order by alias.ordinal)
       from public.project_gm_player_aliases alias
      where alias.player_id = player.id),
    '[]'::jsonb
  ) as aliases,
  player.nationality,
  player.second_nationality,
  player.date_of_birth,
  player.photo_url,
  membership.shirt_number,
  player_position.position_code,
  player_position.source_position,
  player_position.data_status as position_status,
  player.height_cm,
  player.preferred_foot,
  membership.squad_status,
  membership.squad_data_status,
  squad_source.source_name as squad_source_name,
  squad_source.source_url as squad_source_url,
  membership.shirt_number_status,
  membership.loan_status,
  membership.parent_club,
  membership.registration_status,
  membership.join_date,
  contract.contract_end,
  contract.contract_status,
  contract.data_status as contract_data_status,
  contract_source.source_name as contract_source_name,
  contract_source.source_url as contract_source_url,
  membership.last_updated_at
from public.project_gm_squad_memberships membership
join public.project_gm_players player on player.id = membership.player_id
left join public.project_gm_player_positions player_position
  on player_position.player_id = player.id and player_position.is_primary
left join public.project_gm_contracts contract on contract.squad_membership_id = membership.id
left join public.project_gm_source_records squad_source on squad_source.id = membership.squad_source_record_id
left join public.project_gm_source_records contract_source on contract_source.id = contract.source_record_id;

create or replace view public.project_gm_squad_season_v1
with (security_invoker = true)
as
select
  season.club_id,
  season.id as season_id,
  season.label,
  season.cutoff_label,
  season.competitive_matches_played,
  source.source_name as stats_source_name,
  source.source_url as stats_source_url
from public.project_gm_seasons season
join public.project_gm_source_records source on source.id = season.stats_source_record_id;

revoke all on public.project_gm_source_records,
  public.project_gm_clubs,
  public.project_gm_seasons,
  public.project_gm_players,
  public.project_gm_player_aliases,
  public.project_gm_positions,
  public.project_gm_player_positions,
  public.project_gm_squad_memberships,
  public.project_gm_contracts,
  public.project_gm_import_runs,
  public.project_gm_squad_player_v1,
  public.project_gm_squad_season_v1
from anon, authenticated;
grant select on public.project_gm_source_records,
  public.project_gm_clubs,
  public.project_gm_seasons,
  public.project_gm_players,
  public.project_gm_player_aliases,
  public.project_gm_positions,
  public.project_gm_player_positions,
  public.project_gm_squad_memberships,
  public.project_gm_contracts,
  public.project_gm_import_runs,
  public.project_gm_squad_player_v1,
  public.project_gm_squad_season_v1
to service_role;

commit;
