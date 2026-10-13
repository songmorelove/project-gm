-- PIPE03 boundary foundation. No seed, audience grant, adapter switch or import.
-- Caller owns the transaction; validation rehearsal always rolls back.
create table public.project_gm_edition_audiences (
  edition_id text not null references public.project_gm_competition_edition_details(edition_id),
  reader_club_id text not null references public.project_gm_clubs(id),
  active boolean not null default false,
  review_reference text not null check(length(btrim(review_reference)) > 0),
  primary key(edition_id,reader_club_id)
);
create index gm_event_audience_club on public.project_gm_edition_audiences(reader_club_id);

-- A provider event key is an explicitly reviewed key, never a row index/date.
-- Same pair may legitimately meet more than once; no pair/date uniqueness.
create table public.project_gm_competition_events (
  id text primary key check(id ~ '^EVT_[A-Z0-9_]+$'),
  edition_id text not null references public.project_gm_competition_edition_details(edition_id),
  provider_namespace text not null check(length(btrim(provider_namespace)) > 0),
  provider_event_key text not null check(length(btrim(provider_event_key)) > 0),
  home_club_id text not null,
  away_club_id text not null,
  published boolean not null default false,
  review_reference text not null check(length(btrim(review_reference)) > 0),
  evidence_sha256 text not null check(evidence_sha256 ~ '^[a-f0-9]{64}$'),
  check(home_club_id <> away_club_id),
  foreign key(edition_id,home_club_id) references public.project_gm_competition_participants(competition_season_id,club_id),
  foreign key(edition_id,away_club_id) references public.project_gm_competition_participants(competition_season_id,club_id),
  unique(provider_namespace,edition_id,provider_event_key),
  unique(id,edition_id,home_club_id,away_club_id)
);
create index gm_event_home on public.project_gm_competition_events(edition_id,home_club_id);
create index gm_event_away on public.project_gm_competition_events(edition_id,away_club_id);

-- Corrected date/result is a new revision of the same event. Unknown is NULL.
-- Only publication state may change; factual revisions cannot be overwritten.
create table public.project_gm_competition_event_revisions (
  event_id text not null references public.project_gm_competition_events(id),
  revision integer not null check(revision > 0),
  published boolean not null default false,
  local_date date,
  kickoff_at timestamptz,
  venue_name text check(venue_name is null or length(btrim(venue_name)) > 0),
  status text not null check(status in ('SCHEDULED','FINISHED','POSTPONED','CANCELLED','ABANDONED')),
  home_score integer check(home_score >= 0),
  away_score integer check(away_score >= 0),
  content_sha256 text not null check(content_sha256 ~ '^[a-f0-9]{64}$'),
  review_reference text not null check(length(btrim(review_reference)) > 0),
  created_at timestamptz not null default now(),
  primary key(event_id,revision),
  check((home_score is null) = (away_score is null)),
  check((status = 'FINISHED' and home_score is not null) or (status <> 'FINISHED' and home_score is null)),
  check(kickoff_at is null or (local_date is not null and (kickoff_at at time zone 'Asia/Bangkok')::date = local_date))
);
create unique index gm_event_current_revision on public.project_gm_competition_event_revisions(event_id) where published;
create index gm_event_revision_date on public.project_gm_competition_event_revisions(local_date desc,event_id) where published;

-- Reuse the existing report and performances; do not copy facts per workspace.
-- A report's provider key may differ from the event key. The link is reviewed.
create table public.project_gm_event_report_links (
  source_reference text not null,
  report_revision integer not null,
  event_id text not null,
  event_revision integer not null,
  review_reference text not null check(length(btrim(review_reference)) > 0),
  primary key(source_reference,report_revision),
  unique(event_id,event_revision),
  foreign key(source_reference,report_revision) references public.project_gm_public_match_revisions(source_reference,revision),
  foreign key(event_id,event_revision) references public.project_gm_competition_event_revisions(event_id,revision)
);

-- Existing private IDs and plans remain untouched. Declarative keys stop a
-- link from swapping the workspace, edition or either participating team.
alter table public.project_gm_matches add constraint gm_event_private_fixture_key
  unique(id,club_scope_id,competition_season_id,home_club_id,away_club_id);
create table public.project_gm_club_event_links (
  match_id text primary key,
  club_id text not null,
  event_id text not null,
  edition_id text not null,
  home_club_id text not null,
  away_club_id text not null,
  review_reference text not null check(length(btrim(review_reference)) > 0),
  unique(club_id,event_id),
  foreign key(match_id,club_id,edition_id,home_club_id,away_club_id)
    references public.project_gm_matches(id,club_scope_id,competition_season_id,home_club_id,away_club_id),
  foreign key(event_id,edition_id,home_club_id,away_club_id)
    references public.project_gm_competition_events(id,edition_id,home_club_id,away_club_id)
);
create index gm_event_private_event on public.project_gm_club_event_links(event_id,edition_id,home_club_id,away_club_id);

create function public.project_gm_guard_event_identity() returns trigger
language plpgsql security invoker set search_path = '' as $$
begin
  if (to_jsonb(new) - 'published') is distinct from (to_jsonb(old) - 'published') then
    raise exception 'Event identity is immutable; reviewed reconciliation required' using errcode='23514';
  end if;
  return new;
end $$;
revoke all on function public.project_gm_guard_event_identity() from public,anon,authenticated;
create trigger gm_event_identity_immutable before update on public.project_gm_competition_events
  for each row execute function public.project_gm_guard_event_identity();

create function public.project_gm_guard_event_revision() returns trigger
language plpgsql security invoker set search_path = '' as $$
begin
  if (to_jsonb(new) - 'published') is distinct from (to_jsonb(old) - 'published') then
    raise exception 'Create a new event revision for changed facts' using errcode='23514';
  end if;
  return new;
end $$;
revoke all on function public.project_gm_guard_event_revision() from public,anon,authenticated;
create trigger gm_event_revision_immutable before update on public.project_gm_competition_event_revisions
  for each row execute function public.project_gm_guard_event_revision();

alter table public.project_gm_edition_audiences enable row level security;
alter table public.project_gm_competition_events enable row level security;
alter table public.project_gm_competition_event_revisions enable row level security;
alter table public.project_gm_event_report_links enable row level security;
alter table public.project_gm_club_event_links enable row level security;
revoke all on public.project_gm_edition_audiences,public.project_gm_competition_events,
  public.project_gm_competition_event_revisions,public.project_gm_event_report_links,
  public.project_gm_club_event_links from public,anon,authenticated,service_role;
grant select on public.project_gm_edition_audiences,public.project_gm_competition_events,
  public.project_gm_competition_event_revisions,public.project_gm_event_report_links,
  public.project_gm_club_event_links to authenticated;

create policy gm_event_audience_read on public.project_gm_edition_audiences for select to authenticated
  using(active and public.project_gm_has_club_permission(reader_club_id,'fixtures:read'));
create policy gm_event_read on public.project_gm_competition_events for select to authenticated
  using(published and exists(select 1 from public.project_gm_edition_audiences a where a.edition_id=project_gm_competition_events.edition_id));
create policy gm_event_revision_read on public.project_gm_competition_event_revisions for select to authenticated
  using(published and exists(select 1 from public.project_gm_competition_events e where e.id=project_gm_competition_event_revisions.event_id));
create policy gm_event_report_link_read on public.project_gm_event_report_links for select to authenticated
  using(exists(select 1 from public.project_gm_competition_event_revisions r where r.event_id=project_gm_event_report_links.event_id and r.revision=project_gm_event_report_links.event_revision)
    and exists(select 1 from public.project_gm_public_match_revisions r where r.source_reference=project_gm_event_report_links.source_reference and r.revision=project_gm_event_report_links.report_revision));
create policy gm_event_private_link_read on public.project_gm_club_event_links for select to authenticated
  using(public.project_gm_has_club_permission(club_id,'fixtures:read'));

comment on table public.project_gm_competition_events is 'Reviewed shared event identity, not a private coaching fixture. Empty additive foundation; no provider key inferred from names/date.';
comment on table public.project_gm_club_event_links is 'Private workspace links only. Does not grant access to a different club, its plans or its reports.';
comment on table public.project_gm_event_report_links is 'Reviewed linkage only. Existing report audience RLS remains in force; no automatic broadening to edition readers.';
