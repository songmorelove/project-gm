-- LOCAL DRAFT: CLI migration-new is blocked by Windows configuration-directory access.
-- ZERO publication rows. No provider execution authorized.
begin;
-- Retain the single canonical Player identity table and every existing row.
-- Optional factual fields may be unknown for future independently reviewed Players.
alter table public.project_gm_players add constraint gm14_player_display_name check (length(btrim(name)) > 0);
alter table public.project_gm_players alter column full_name drop not null;
alter table public.project_gm_players alter column nationality drop not null;
alter table public.project_gm_players alter column preferred_foot drop not null;

create table public.project_gm_source_identity_policies (
 id text primary key references public.project_gm_source_records(id), namespace text not null unique check(length(trim(namespace))>0),
 rights text not null check(rights in ('OfficialApproved','Licensed','SyntheticLocal')),
 reference text not null check(length(trim(reference))>0)
);
create table public.project_gm_player_observations (
 id text primary key, source_id text not null references public.project_gm_source_identity_policies(id),
 source_player_id text, reference text not null check(length(trim(reference))>0), observed_at timestamptz not null,
 player_id text references public.project_gm_players(id),
 state text not null check(state in ('Verified','Unresolved','Conflicting','Unknown')),
 review_basis text check(review_basis in ('ProviderAndCorroboration','OfficialRegistration','IndependentEvidence')),
 review_reference text, observed_name text,
 check((player_id is null and state<>'Verified') or (player_id is not null and state='Verified' and review_basis is not null and review_reference is not null and length(trim(review_reference))>0)),
 unique(id,player_id), unique(id,player_id,source_id,source_player_id)
);
create table public.project_gm_player_source_identities (
 source_id text not null, source_player_id text not null check(length(trim(source_player_id))>0),
 player_id text not null, observation_id text not null,
 primary key(source_id,source_player_id),
 foreign key(observation_id,player_id,source_id,source_player_id)
 references public.project_gm_player_observations(id,player_id,source_id,source_player_id)
);
create table public.project_gm_player_alias_evidence (
 id text primary key, player_id text not null, observation_id text not null,
 name text not null check(length(trim(name))>0), locale text,
 foreign key(observation_id,player_id) references public.project_gm_player_observations(id,player_id)
);
create table public.project_gm_player_fact_evidence (
 id text primary key, player_id text, observation_id text not null references public.project_gm_player_observations(id),
 field text not null check(field in ('displayName','officialName','dob','nationality','heightCm','preferredFoot')),
 value jsonb, state text not null check(state in ('Verified','Unresolved','Conflicting','Unknown')),
 foreign key(observation_id,player_id) references public.project_gm_player_observations(id,player_id),
 check(value is not null or state='Unknown'),
 check(value is null or case when field='heightCm' then jsonb_typeof(value)='number' and (value::text)::numeric>0 and (value::text)::numeric=trunc((value::text)::numeric)
 else jsonb_typeof(value)='string' and length(trim(value #>> '{}'))>0 end),
 check(field<>'preferredFoot' or value is null or value #>> '{}' in ('Left','Right','Both'))
);
create table public.project_gm_player_membership_evidence (
 id text primary key, player_id text not null, observation_id text not null,
 edition_id text not null, club_id text not null,
 season_id text not null references public.project_gm_football_seasons(id),
 valid_from date, valid_to date, shirt_number integer check(shirt_number>0), registration text,
 state text not null check(state in ('Verified','Unresolved','Conflicting','Unknown')),
 foreign key(observation_id,player_id) references public.project_gm_player_observations(id,player_id),
 foreign key(edition_id,club_id) references public.project_gm_participant_evidence(edition_id,club_id),
 check(valid_from is null or valid_to is null or valid_to>=valid_from)
);
create table public.project_gm_player_position_evidence (
 id text primary key, player_id text not null, observation_id text not null,
 code text references public.project_gm_positions(code), source_label text, is_primary boolean,
 state text not null check(state in ('Verified','Unresolved','Conflicting','Unknown')),
 foreign key(observation_id,player_id) references public.project_gm_player_observations(id,player_id)
);
-- Validate both sides of the membership-season relationship, including later edition changes.
create function public.project_gm_validate_player_foundation() returns trigger
language plpgsql security invoker set search_path='' as $$
begin
 if exists(select 1 from public.project_gm_player_fact_evidence f join public.project_gm_player_observations o on o.id=f.observation_id where f.player_id is distinct from o.player_id) then raise exception 'Fact identity mismatch'; end if;
 if exists(select 1 from public.project_gm_player_membership_evidence m join public.project_gm_competition_edition_details e on e.edition_id=m.edition_id where e.football_season_id<>m.season_id) then raise exception 'Player membership season mismatch'; end if;
 if exists(select 1 from public.project_gm_player_fact_evidence where field='dob' and value is not null and (value #>> '{}')!~'^\d{4}-\d{2}-\d{2}$') then raise exception 'Invalid DOB'; end if;
 perform (value #>> '{}')::date from public.project_gm_player_fact_evidence where field='dob' and value is not null;
 return null;
end $$;
revoke all on function public.project_gm_validate_player_foundation() from public,anon,authenticated;
create constraint trigger gm14_membership_scope after insert or update on public.project_gm_player_membership_evidence deferrable initially immediate for each row execute function public.project_gm_validate_player_foundation();
create constraint trigger gm14_edition_scope after update on public.project_gm_competition_edition_details deferrable initially immediate for each row execute function public.project_gm_validate_player_foundation();
create constraint trigger gm14_fact_type after insert or update on public.project_gm_player_fact_evidence deferrable initially immediate for each row execute function public.project_gm_validate_player_foundation();
create constraint trigger gm14_observation_identity after update on public.project_gm_player_observations deferrable initially immediate for each row execute function public.project_gm_validate_player_foundation();

-- Public reference reading follows ENG-013's existing authorization predicate.
-- Sources/observations remain private review material; no anonymous or ordinary writes.
do $$declare t text; begin
 foreach t in array array['source_identity_policies','player_observations','player_source_identities','player_alias_evidence','player_fact_evidence','player_membership_evidence','player_position_evidence'] loop
 execute format('alter table public.project_gm_%I enable row level security',t);
 execute format('revoke all on public.project_gm_%I from public,anon,authenticated',t);
 end loop;
 foreach t in array array['player_source_identities','player_alias_evidence','player_fact_evidence','player_membership_evidence','player_position_evidence'] loop
 execute format('grant select on public.project_gm_%I to authenticated',t);
 execute format('create policy gm14_read on public.project_gm_%I for select to authenticated using ((select public.project_gm_can_read_foundation()))',t);
 execute format('create index on public.project_gm_%I(observation_id,player_id)',t);
 execute format('create index on public.project_gm_%I(player_id)',t);
 end loop;
end $$;
create index gm14_observation_source on public.project_gm_player_observations(source_id);
create index gm14_observation_player on public.project_gm_player_observations(player_id);
create index gm14_membership_participant on public.project_gm_player_membership_evidence(edition_id,club_id);
create index gm14_membership_season on public.project_gm_player_membership_evidence(season_id);
create index gm14_position_code on public.project_gm_player_position_evidence(code);

create view public.project_gm_player_fact_conflicts_v1 with(security_invoker=true) as
select player_id,field,array_agg(id order by id) claim_ids,count(distinct value) distinct_values
from public.project_gm_player_fact_evidence where value is not null and player_id is not null group by player_id,field having count(distinct value)>1;
revoke all on public.project_gm_player_fact_conflicts_v1 from public,anon;
grant select on public.project_gm_player_fact_conflicts_v1 to authenticated;
commit;
