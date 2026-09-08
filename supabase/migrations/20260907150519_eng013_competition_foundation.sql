-- ENG-013 LOCAL DRAFT. Gate B approval required before provider execution.
-- Additive reference metadata; public clubs never grant workspace membership.
begin;

create table public.project_gm_foundation_evidence (
  id text primary key,
  source_record_id text not null references public.project_gm_source_records(id),
  source_entity_id text,
  reference text not null check (length(trim(reference)) > 0),
  retrieved_at timestamptz not null,
  verified_at timestamptz,
  category text not null check (category in ('PublicFact','VerifiedFact')),
  verification text not null check (verification in ('Verified','Unverified','Conflict')),
  check (category <> 'VerifiedFact' or (verification = 'Verified' and verified_at is not null))
);
create index project_gm_foundation_evidence_source on public.project_gm_foundation_evidence(source_record_id);

create table public.project_gm_countries (
  id text primary key, name text not null check (length(trim(name)) > 0),
  evidence_id text not null references public.project_gm_foundation_evidence(id)
);
create table public.project_gm_football_seasons (
  id text primary key, label text not null,
  start_year integer not null, end_year integer not null check (end_year >= start_year),
  evidence_id text not null references public.project_gm_foundation_evidence(id)
);
create table public.project_gm_competition_details (
  competition_id text primary key references public.project_gm_competitions(id),
  country_id text not null references public.project_gm_countries(id),
  tier integer check (tier > 0),
  evidence_id text not null references public.project_gm_foundation_evidence(id)
);
-- A football edition is not owned by a workspace. Existing ENG-008 link stays intact.
alter table public.project_gm_competition_seasons alter column season_id drop not null;
alter table public.project_gm_competition_seasons add constraint gm13_edition_competition_key unique(id,competition_id);
create table public.project_gm_competition_edition_details (
  edition_id text primary key references public.project_gm_competition_seasons(id),
  competition_id text not null,
  football_season_id text not null references public.project_gm_football_seasons(id),
  sponsored_name text,
  expected_participants integer check (expected_participants >= 0),
  unresolved_count integer check (unresolved_count >= 0),
  evidence_id text not null references public.project_gm_foundation_evidence(id),
  check ((expected_participants is null) = (unresolved_count is null)),
  check (unresolved_count <= expected_participants),
  foreign key(edition_id,competition_id) references public.project_gm_competition_seasons(id,competition_id),
  unique(competition_id,football_season_id)
);
create table public.project_gm_club_details (
  club_id text primary key references public.project_gm_clubs(id),
  country_id text not null references public.project_gm_countries(id),
  official_name text not null check (length(trim(official_name)) > 0),
  short_name text,
  evidence_id text not null references public.project_gm_foundation_evidence(id)
);
create table public.project_gm_club_aliases (
  id text primary key, club_id text not null references public.project_gm_clubs(id),
  name text not null check (length(trim(name)) > 0),
  locale text not null check (length(trim(locale)) > 0),
  provider_namespace text, source_entity_id text,
  evidence_id text not null references public.project_gm_foundation_evidence(id),
  check ((provider_namespace is null) = (source_entity_id is null)),
  unique (club_id, locale, name), unique (provider_namespace, source_entity_id)
);
create table public.project_gm_competition_stages (
  id text primary key,
  edition_id text not null references public.project_gm_competition_edition_details(edition_id),
  parent_id text, kind text not null check (kind in ('League','Regional','Championship','Knockout','Placement')),
  sequence integer not null check (sequence >= 0),
  expected_participants integer check (expected_participants >= 0),
  evidence_id text not null references public.project_gm_foundation_evidence(id),
  unique (id,edition_id),
  foreign key(parent_id,edition_id) references public.project_gm_competition_stages(id,edition_id)
);
create table public.project_gm_competition_groups (
  id text primary key, edition_id text not null, stage_id text not null,
  name text, ordinal integer not null check (ordinal > 0),
  expected_participants integer check (expected_participants >= 0),
  evidence_id text not null references public.project_gm_foundation_evidence(id),
  foreign key(stage_id,edition_id) references public.project_gm_competition_stages(id,edition_id),
  unique(id,stage_id,edition_id), unique(stage_id,ordinal)
);
-- Verification overlay reuses the canonical ENG-008 participant identity.
create table public.project_gm_participant_evidence (
  edition_id text not null, club_id text not null,
  evidence_id text not null references public.project_gm_foundation_evidence(id),
  primary key(edition_id,club_id),
  foreign key(edition_id,club_id) references public.project_gm_competition_participants(competition_season_id,club_id),
  foreign key(edition_id) references public.project_gm_competition_edition_details(edition_id)
);
create table public.project_gm_group_memberships (
  edition_id text not null, stage_id text not null, group_id text not null, club_id text not null,
  evidence_id text not null references public.project_gm_foundation_evidence(id),
  primary key(stage_id,club_id),
  foreign key(group_id,stage_id,edition_id) references public.project_gm_competition_groups(id,stage_id,edition_id),
  foreign key(edition_id,club_id) references public.project_gm_participant_evidence(edition_id,club_id)
);

-- These catalogues have no ordinary-user write grants. Edition uniqueness is declarative.
create function public.project_gm_guard_foundation_structure() returns trigger
language plpgsql set search_path = '' as $$
begin
  if exists (
    select 1 from public.project_gm_competition_stages s
    join public.project_gm_competition_stages p on p.id = s.parent_id
    where p.edition_id <> s.edition_id or p.sequence >= s.sequence
  ) then raise exception 'Invalid stage progression'; end if;
  return null;
end $$;
create constraint trigger project_gm_stage_integrity after insert or update on public.project_gm_competition_stages
deferrable initially immediate for each row execute function public.project_gm_guard_foundation_structure();
revoke all on function public.project_gm_guard_foundation_structure() from public, anon, authenticated;

-- Explicit accounting: official observations = resolved mappings + unresolved.
-- Deferred so a future evidence-backed resolution can add a mapping and decrement
-- unresolved_count atomically. Does not read the historical ENG-008 list as coverage.
create function public.project_gm_guard_foundation_coverage() returns trigger
language plpgsql set search_path = '' as $$
declare edition text;
begin
  edition := case when tg_op = 'DELETE' then old.edition_id else new.edition_id end;
  perform 1 from public.project_gm_competition_edition_details where edition_id = edition for update;
  if exists (
    select 1 from public.project_gm_competition_edition_details d
    where d.edition_id = edition and d.expected_participants is not null
      and d.expected_participants <> d.unresolved_count +
        (select count(*) from public.project_gm_participant_evidence p where p.edition_id = d.edition_id)
  ) then raise exception 'Participant accounting mismatch'; end if;
  if tg_op = 'UPDATE' and old.edition_id <> new.edition_id then
    raise exception 'Edition identity is immutable';
  end if;
  return null;
end $$;
create constraint trigger gm13_edition_coverage after insert or update on public.project_gm_competition_edition_details
deferrable initially deferred for each row execute function public.project_gm_guard_foundation_coverage();
create constraint trigger gm13_participant_coverage after insert or update or delete on public.project_gm_participant_evidence
deferrable initially deferred for each row execute function public.project_gm_guard_foundation_coverage();
revoke all on function public.project_gm_guard_foundation_coverage() from public, anon, authenticated;

create function public.project_gm_can_read_foundation() returns boolean
language sql stable security invoker set search_path = '' as $$
  select exists (
    select 1 from public.project_gm_club_memberships m
    where m.auth_user_id = (select auth.uid()) and m.status = 'active'
      and public.project_gm_has_club_permission(m.club_id,'fixtures:read')
  );
$$;
revoke all on function public.project_gm_can_read_foundation() from public, anon;
grant execute on function public.project_gm_can_read_foundation() to authenticated;

-- Index every referencing evidence FK and scope lookup; no delete cascades added.
do $$ declare t text; begin
  foreach t in array array['countries','football_seasons','competition_details','competition_edition_details',
    'club_details','club_aliases','competition_stages','competition_groups','participant_evidence','group_memberships'] loop
    execute format('create index %I on public.%I(evidence_id)', 'gm13_'||t||'_evidence', 'project_gm_'||t);
  end loop;
  foreach t in array array['foundation_evidence','countries','football_seasons','competition_details','competition_edition_details',
    'club_details','club_aliases','competition_stages','competition_groups','participant_evidence','group_memberships'] loop
    execute format('alter table public.%I enable row level security','project_gm_'||t);
    execute format('revoke all on public.%I from public, anon, authenticated','project_gm_'||t);
    execute format('grant select on public.%I to authenticated','project_gm_'||t);
    execute format('create policy %I on public.%I for select to authenticated using ((select public.project_gm_can_read_foundation()))', 'gm13_'||t||'_read','project_gm_'||t);
  end loop;
end $$;
create index gm13_competition_country on public.project_gm_competition_details(country_id);
create index gm13_edition_season on public.project_gm_competition_edition_details(football_season_id);
create index gm13_club_country on public.project_gm_club_details(country_id);
create index gm13_stage_edition on public.project_gm_competition_stages(edition_id);
create index gm13_stage_parent on public.project_gm_competition_stages(parent_id,edition_id);
create index gm13_group_fk on public.project_gm_group_memberships(group_id,stage_id,edition_id);
create index gm13_member_participant on public.project_gm_group_memberships(edition_id,club_id);
create index gm13_participant_club on public.project_gm_participant_evidence(club_id);

-- Only catalogued reference entities become visible across football competitions.
-- No Squad, workspace, membership, tactic or plan policy is changed.
create policy gm13_clubs_reference_read on public.project_gm_clubs for select to authenticated
using ((select public.project_gm_can_read_foundation()) and exists(select 1 from public.project_gm_club_details d where d.club_id = project_gm_clubs.id));
create policy gm13_competitions_reference_read on public.project_gm_competitions for select to authenticated
using ((select public.project_gm_can_read_foundation()) and exists(select 1 from public.project_gm_competition_details d where d.competition_id = project_gm_competitions.id));
create policy gm13_editions_reference_read on public.project_gm_competition_seasons for select to authenticated
using ((select public.project_gm_can_read_foundation()) and exists(select 1 from public.project_gm_competition_edition_details d where d.edition_id = project_gm_competition_seasons.id));
create policy gm13_participants_reference_read on public.project_gm_competition_participants for select to authenticated
using ((select public.project_gm_can_read_foundation()) and exists(select 1 from public.project_gm_participant_evidence d where d.edition_id = project_gm_competition_participants.competition_season_id and d.club_id = project_gm_competition_participants.club_id));
create policy gm13_sources_reference_read on public.project_gm_source_records for select to authenticated
using ((select public.project_gm_can_read_foundation()) and exists(select 1 from public.project_gm_foundation_evidence d where d.source_record_id = project_gm_source_records.id));

create view public.project_gm_competition_foundation_v1 with (security_invoker = true) as
select d.edition_id,d.competition_id,c.name as competition_name,cd.country_id,cd.tier,
  d.football_season_id,d.sponsored_name,d.expected_participants,
  s.label,s.start_year,s.end_year,d.evidence_id,
  d.expected_participants as official_participant_count,
  (select count(*)::integer from public.project_gm_participant_evidence p where p.edition_id = d.edition_id) as canonical_resolved_count,
  d.unresolved_count,
  case when d.expected_participants is null then 'Unknown' when d.unresolved_count = 0 then 'Complete' else 'Partial' end as reconciliation_status
from public.project_gm_competition_edition_details d
join public.project_gm_competitions c on c.id = d.competition_id
join public.project_gm_competition_details cd on cd.competition_id = d.competition_id
join public.project_gm_football_seasons s on s.id = d.football_season_id;
revoke all on public.project_gm_competition_foundation_v1 from public,anon;
grant select on public.project_gm_competition_foundation_v1 to authenticated;
-- ZERO seeds. Canonical reconciliation is separately gated; no workspace/Auth writes.
commit;
