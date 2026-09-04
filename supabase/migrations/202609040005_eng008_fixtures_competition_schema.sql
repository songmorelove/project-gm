begin;

create table if not exists public.project_gm_competitions (
  id text primary key check (id ~ '^CMP_[A-Z0-9_]+$'),
  name text not null,
  source_record_id text not null references public.project_gm_source_records(id),
  unique (name)
);

create table if not exists public.project_gm_competition_seasons (
  id text primary key check (id ~ '^CPS_[A-Z0-9_]+$'),
  competition_id text not null references public.project_gm_competitions(id),
  season_id text not null references public.project_gm_seasons(id),
  source_record_id text not null references public.project_gm_source_records(id),
  unique (competition_id, season_id)
);

create table if not exists public.project_gm_competition_participants (
  competition_season_id text not null references public.project_gm_competition_seasons(id) on delete cascade,
  club_id text not null references public.project_gm_clubs(id),
  ordinal integer not null check (ordinal > 0),
  data_status text not null check (data_status in ('Verified', 'Public', 'Unknown')),
  source_record_id text not null references public.project_gm_source_records(id),
  primary key (competition_season_id, club_id),
  unique (competition_season_id, ordinal)
);

create table if not exists public.project_gm_matches (
  id text primary key check (id ~ '^MCH_[A-Z0-9_]+$'),
  legacy_fixture_id text not null unique,
  competition_season_id text not null references public.project_gm_competition_seasons(id),
  club_scope_id text not null references public.project_gm_clubs(id),
  home_club_id text not null references public.project_gm_clubs(id),
  away_club_id text not null references public.project_gm_clubs(id),
  matchday integer not null check (matchday > 0),
  kickoff_at timestamptz not null,
  venue_name text,
  status text not null check (status in ('SCHEDULED', 'FINISHED', 'POSTPONED', 'CANCELLED')),
  home_score integer check (home_score is null or home_score >= 0),
  away_score integer check (away_score is null or away_score >= 0),
  source_record_id text not null references public.project_gm_source_records(id),
  source_status text not null check (source_status in ('Verified', 'Public', 'Unknown')),
  source_verified_date date not null,
  updated_at timestamptz not null,
  check (home_club_id <> away_club_id),
  check (club_scope_id = home_club_id or club_scope_id = away_club_id),
  check (
    (status = 'FINISHED' and home_score is not null and away_score is not null)
    or (status <> 'FINISHED' and home_score is null and away_score is null)
  ),
  unique (competition_season_id, home_club_id, away_club_id, kickoff_at)
);

create table if not exists public.project_gm_fixture_import_runs (
  snapshot_id text primary key,
  source_commit text not null,
  content_sha256 text not null check (content_sha256 ~ '^[a-f0-9]{64}$'),
  expected_match_count integer not null check (expected_match_count > 0),
  imported_at timestamptz not null,
  import_identity text not null,
  result text not null check (result in ('applied', 'matched'))
);

alter table public.project_gm_competitions enable row level security;
alter table public.project_gm_competition_seasons enable row level security;
alter table public.project_gm_competition_participants enable row level security;
alter table public.project_gm_matches enable row level security;
alter table public.project_gm_fixture_import_runs enable row level security;

insert into public.project_gm_permissions (code, description)
values ('fixtures:read', 'Read the authorized club Fixtures, Calendar, and Competition context.')
on conflict (code) do update set description = excluded.description;

insert into public.project_gm_role_permissions (role_id, permission_code)
values ('ROLE_SQUAD_READER_V1', 'fixtures:read')
on conflict (role_id, permission_code) do nothing;

drop policy if exists project_gm_matches_fixture_read on public.project_gm_matches;
create policy project_gm_matches_fixture_read
on public.project_gm_matches for select to authenticated
using (public.project_gm_has_club_permission(club_scope_id, 'fixtures:read'));

drop policy if exists project_gm_competitions_fixture_read on public.project_gm_competitions;
create policy project_gm_competitions_fixture_read
on public.project_gm_competitions for select to authenticated
using (
  exists (
    select 1
    from public.project_gm_competition_seasons competition_season
    join public.project_gm_matches fixture_match
      on fixture_match.competition_season_id = competition_season.id
    where competition_season.competition_id = project_gm_competitions.id
      and public.project_gm_has_club_permission(fixture_match.club_scope_id, 'fixtures:read')
  )
);

drop policy if exists project_gm_competition_seasons_fixture_read on public.project_gm_competition_seasons;
create policy project_gm_competition_seasons_fixture_read
on public.project_gm_competition_seasons for select to authenticated
using (
  exists (
    select 1
    from public.project_gm_matches fixture_match
    where fixture_match.competition_season_id = project_gm_competition_seasons.id
      and public.project_gm_has_club_permission(fixture_match.club_scope_id, 'fixtures:read')
  )
);

drop policy if exists project_gm_competition_participants_fixture_read on public.project_gm_competition_participants;
create policy project_gm_competition_participants_fixture_read
on public.project_gm_competition_participants for select to authenticated
using (
  exists (
    select 1
    from public.project_gm_matches fixture_match
    where fixture_match.competition_season_id = project_gm_competition_participants.competition_season_id
      and public.project_gm_has_club_permission(fixture_match.club_scope_id, 'fixtures:read')
  )
);

drop policy if exists project_gm_clubs_fixture_context_read on public.project_gm_clubs;
create policy project_gm_clubs_fixture_context_read
on public.project_gm_clubs for select to authenticated
using (
  exists (
    select 1
    from public.project_gm_matches fixture_match
    where (fixture_match.home_club_id = project_gm_clubs.id or fixture_match.away_club_id = project_gm_clubs.id)
      and public.project_gm_has_club_permission(fixture_match.club_scope_id, 'fixtures:read')
  )
);

drop policy if exists project_gm_seasons_fixture_read on public.project_gm_seasons;
create policy project_gm_seasons_fixture_read
on public.project_gm_seasons for select to authenticated
using (public.project_gm_has_club_permission(club_id, 'fixtures:read'));

drop policy if exists project_gm_source_records_fixture_read on public.project_gm_source_records;
create policy project_gm_source_records_fixture_read
on public.project_gm_source_records for select to authenticated
using (
  exists (
    select 1
    from public.project_gm_matches fixture_match
    where fixture_match.source_record_id = project_gm_source_records.id
      and public.project_gm_has_club_permission(fixture_match.club_scope_id, 'fixtures:read')
  )
  or exists (
    select 1
    from public.project_gm_competitions competition
    join public.project_gm_competition_seasons competition_season
      on competition_season.competition_id = competition.id
    join public.project_gm_matches fixture_match
      on fixture_match.competition_season_id = competition_season.id
    where competition.source_record_id = project_gm_source_records.id
      and public.project_gm_has_club_permission(fixture_match.club_scope_id, 'fixtures:read')
  )
);

create or replace view public.project_gm_fixture_v1
with (security_invoker = true)
as
select
  fixture_match.club_scope_id as club_id,
  competition_season.season_id,
  competition.id as competition_id,
  competition_season.id as competition_season_id,
  fixture_match.matchday as sort_order,
  fixture_match.id as match_id,
  fixture_match.legacy_fixture_id as fixture_id,
  fixture_match.matchday,
  to_char(fixture_match.kickoff_at at time zone 'Asia/Bangkok', 'YYYY-MM-DD') as match_date,
  to_char(fixture_match.kickoff_at at time zone 'Asia/Bangkok', 'HH24:MI') as kickoff_time,
  case when fixture_match.home_club_id = fixture_match.club_scope_id then away_club.name else home_club.name end as opponent_name,
  case when fixture_match.home_club_id = fixture_match.club_scope_id then 'H' else 'A' end as home_away,
  fixture_match.venue_name,
  competition.name as competition_name,
  fixture_match.status as match_status,
  home_club.name as home_club_name,
  away_club.name as away_club_name,
  fixture_match.home_score,
  fixture_match.away_score,
  source.source_name,
  source.source_url,
  fixture_match.source_verified_date
from public.project_gm_matches fixture_match
join public.project_gm_competition_seasons competition_season
  on competition_season.id = fixture_match.competition_season_id
join public.project_gm_competitions competition
  on competition.id = competition_season.competition_id
join public.project_gm_clubs home_club on home_club.id = fixture_match.home_club_id
join public.project_gm_clubs away_club on away_club.id = fixture_match.away_club_id
join public.project_gm_source_records source on source.id = fixture_match.source_record_id;

create or replace view public.project_gm_competition_context_v1
with (security_invoker = true)
as
select
  scope.club_scope_id as club_id,
  competition_season.season_id,
  competition.id as competition_id,
  competition.name as competition_name,
  competition_season.id as competition_season_id,
  season.label as season_label,
  participant_list.club_names
from public.project_gm_competition_seasons competition_season
join public.project_gm_competitions competition
  on competition.id = competition_season.competition_id
join public.project_gm_seasons season on season.id = competition_season.season_id
join (
  select distinct competition_season_id, club_scope_id
  from public.project_gm_matches
) scope on scope.competition_season_id = competition_season.id
cross join lateral (
  select jsonb_agg(club.name order by participant.ordinal) as club_names
  from public.project_gm_competition_participants participant
  join public.project_gm_clubs club on club.id = participant.club_id
  where participant.competition_season_id = competition_season.id
) participant_list;

revoke all on public.project_gm_competitions,
  public.project_gm_competition_seasons,
  public.project_gm_competition_participants,
  public.project_gm_matches,
  public.project_gm_fixture_import_runs,
  public.project_gm_fixture_v1,
  public.project_gm_competition_context_v1
from anon, authenticated;

grant select on public.project_gm_competitions,
  public.project_gm_competition_seasons,
  public.project_gm_competition_participants,
  public.project_gm_matches,
  public.project_gm_fixture_v1,
  public.project_gm_competition_context_v1
to authenticated;

grant select, insert, update, delete on public.project_gm_competitions,
  public.project_gm_competition_seasons,
  public.project_gm_competition_participants,
  public.project_gm_matches,
  public.project_gm_fixture_import_runs
to service_role;

grant select on public.project_gm_fixture_v1,
  public.project_gm_competition_context_v1
to service_role;

commit;
