create table public.project_gm_public_match_revisions (
 source_reference text not null,
 revision integer not null check(revision>0),
 reader_club_id text not null references public.project_gm_clubs(id),
 published boolean not null default false,
 report_hash text not null check(report_hash ~ '^[a-f0-9]{64}$'),
 report jsonb not null check(jsonb_typeof(report)='object'),
 review_reference text not null check(length(review_reference)>0),
 created_at timestamptz not null default now(),
 primary key(source_reference,revision),
 unique(source_reference,report_hash)
);
create unique index public_match_current on public.project_gm_public_match_revisions(source_reference) where published;
create index public_match_reader on public.project_gm_public_match_revisions(reader_club_id);
create table public.project_gm_public_match_performances (
 source_reference text not null,
 revision integer not null,
 player_id text not null references public.project_gm_players(id),
 performance jsonb not null check(jsonb_typeof(performance)='object'),
 primary key(source_reference,revision,player_id),
 foreign key(source_reference,revision) references public.project_gm_public_match_revisions(source_reference,revision)
);
create index public_performance_player on public.project_gm_public_match_performances(player_id);
alter table public.project_gm_public_match_revisions enable row level security;
alter table public.project_gm_public_match_performances enable row level security;
revoke all on public.project_gm_public_match_revisions,public.project_gm_public_match_performances from public,anon,authenticated;
grant select on public.project_gm_public_match_revisions,public.project_gm_public_match_performances to authenticated;
create policy reviewed_match_read on public.project_gm_public_match_revisions for select to authenticated using(published and public.project_gm_has_club_permission(reader_club_id,'fixtures:read'));
create policy reviewed_performance_read on public.project_gm_public_match_performances for select to authenticated using(exists(select 1 from public.project_gm_public_match_revisions r where r.source_reference=project_gm_public_match_performances.source_reference and r.revision=project_gm_public_match_performances.revision));
comment on table public.project_gm_public_match_revisions is 'Reviewed public-fact report revisions. reader_club_id is audience, not a participating team or private ownership. Validation pilot; no client writes.';
