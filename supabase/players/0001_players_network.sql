-- Project GM players network (ระบบฝากโปรไฟล์นักเตะ), Postgres layout v1 — 20 Dec 2026.
-- NOT IN USE: the owner chose to keep everything on the existing Upstash store (application/players-network-store.server.ts).
-- Kept as the plan for when the network outgrows Redis.
-- Run once in a NEW Supabase project (SQL Editor → paste → Run). Safe to run again: everything is "if not exists".
--
-- Design:
--  * One person (people) can have a profile per sport (sport_profiles), so other sports are a config, not a rewrite.
--  * Every row carries `space` (Vercel environment: production / preview / local) so dev never mixes with live,
--    the same rule as the Upstash keys (application/membership.ts memberSpace).
--  * Row Level Security is ON with NO policies: browsers can read nothing directly. Only the site's server, with the
--    secret key kept in Vercel, reads and writes. The secret key never reaches a browser.
--  * Minors (under 18) are protected in the site code: no face photo, short name, parent approves contact requests.

create extension if not exists pgcrypto;

create table if not exists people (
  id uuid primary key default gen_random_uuid(),
  space text not null,
  member_id text not null,                 -- the site's Google sign-in member id
  kind text not null check (kind in ('player','parent','industry')),
  filled_by text not null default 'self' check (filled_by in ('self','parent')),
  display_name text not null,
  short_name text,                         -- what the public sees for a minor
  birth_date date,
  nationality text,
  region text,
  lang text not null default 'th',
  photo_path text,                         -- storage path in bucket profile-photos (adults only)
  bio text,
  contacts jsonb not null default '{}',    -- {phone:{value,show}, line:{…}, …}
  guardian jsonb,                          -- {name, relation, contact, consent}
  status text not null default 'active' check (status in ('active','hidden','banned','deleted')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (space, member_id, display_name)
);
create index if not exists people_member on people (space, member_id);

create table if not exists sports (
  id text primary key,                     -- 'football', 'futsal', later 'volleyball', 'basketball' …
  name_th text not null,
  name_en text not null,
  config jsonb not null default '{}',      -- positions, levels, pitch drawing, sport-specific fields
  enabled boolean not null default false
);
insert into sports (id, name_th, name_en, enabled) values
  ('football', 'ฟุตบอล', 'Football', true),
  ('futsal', 'ฟุตซอล', 'Futsal', false)
on conflict (id) do nothing;

create table if not exists sport_profiles (
  id uuid primary key default gen_random_uuid(),
  space text not null,
  person_id uuid not null references people(id) on delete cascade,
  sport text not null references sports(id),
  handle text not null,                    -- projectgmdata.com/p/<handle>
  level text,                              -- student, university, street, amateur, semi_pro, T3, T2, T1, abroad …
  positions text[] not null default '{}',  -- first = main position
  data jsonb not null default '{}',        -- height, weight, foot, shirt, skills, wishes … (per sport config)
  official_ref jsonb,                      -- {source:'thaileague', personId, verifiedAt} when claimed
  seeking boolean not null default false,
  seeking_until timestamptz,
  available_from date,
  status text not null default 'active' check (status in ('active','hidden','removed')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (space, handle),
  unique (person_id, sport)
);
create index if not exists sport_profiles_search on sport_profiles (space, sport, seeking, level);

create table if not exists career_entries (
  id uuid primary key default gen_random_uuid(),
  profile_id uuid not null references sport_profiles(id) on delete cascade,
  team text not null,
  level text,
  started text,                            -- 'YYYY' or 'YYYY-MM'
  ended text,
  note text,
  source text not null default 'self' check (source in ('self','official')),
  sort int not null default 0
);

create table if not exists clips (
  id uuid primary key default gen_random_uuid(),
  profile_id uuid not null references sport_profiles(id) on delete cascade,
  provider text not null check (provider in ('youtube','tiktok','facebook','official')),
  url text not null,
  title text,
  times text,                              -- "12:30, 41:10"
  pinned boolean not null default false,
  sort int not null default 0,
  created_at timestamptz not null default now()
);

create table if not exists orgs (            -- club / team / school / university / academy pages (phase 2)
  id uuid primary key default gen_random_uuid(),
  space text not null,
  sport text references sports(id),
  kind text not null,
  name text not null,
  handle text not null,
  official_ref jsonb,
  verified boolean not null default false,
  created_at timestamptz not null default now(),
  unique (space, handle)
);

create table if not exists industry_roles (  -- verification of coaches, scouts, clubs, agents (phase 2)
  id uuid primary key default gen_random_uuid(),
  person_id uuid not null references people(id) on delete cascade,
  org_id uuid references orgs(id),
  role text not null,
  title text,
  evidence text,
  status text not null default 'pending' check (status in ('pending','verified','rejected')),
  reviewed_at timestamptz,
  created_at timestamptz not null default now()
);

create table if not exists follows (
  space text not null,
  follower_id uuid not null references people(id) on delete cascade,
  target_kind text not null check (target_kind in ('profile','org')),
  target_id uuid not null,
  created_at timestamptz not null default now(),
  primary key (follower_id, target_kind, target_id)
);
create index if not exists follows_target on follows (target_kind, target_id);

create table if not exists posts (
  id uuid primary key default gen_random_uuid(),
  space text not null,
  sport text references sports(id),
  author_person uuid references people(id) on delete cascade,  -- null = posted by the site (official results)
  author_org uuid references orgs(id) on delete cascade,
  about_profile uuid references sport_profiles(id) on delete cascade,
  kind text not null check (kind in ('text','photo','clip','seeking','achievement','official_goal','trial')),
  body text,
  media jsonb not null default '[]',
  ref jsonb,                               -- e.g. official match + goal, or a trial listing
  status text not null default 'active' check (status in ('active','hidden','removed')),
  created_at timestamptz not null default now()
);
create index if not exists posts_feed on posts (space, sport, created_at desc);

create table if not exists reactions (
  post_id uuid not null references posts(id) on delete cascade,
  person_id uuid not null references people(id) on delete cascade,
  kind text not null default 'like',
  created_at timestamptz not null default now(),
  primary key (post_id, person_id)
);

create table if not exists comments (
  id uuid primary key default gen_random_uuid(),
  post_id uuid not null references posts(id) on delete cascade,
  person_id uuid not null references people(id) on delete cascade,
  body text not null,
  status text not null default 'active' check (status in ('active','hidden','removed')),
  created_at timestamptz not null default now()
);
create index if not exists comments_post on comments (post_id, created_at);

create table if not exists trials (           -- ประกาศคัดตัว / หานักเตะ (phase 2)
  id uuid primary key default gen_random_uuid(),
  space text not null,
  sport text not null references sports(id),
  org_id uuid references orgs(id) on delete cascade,
  person_id uuid references people(id) on delete cascade,
  title text not null,
  details jsonb not null default '{}',     -- date, place, positions, ages, region, fee
  status text not null default 'active' check (status in ('pending','active','closed','hidden')),
  created_at timestamptz not null default now()
);

create table if not exists trial_interest (
  trial_id uuid not null references trials(id) on delete cascade,
  profile_id uuid not null references sport_profiles(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (trial_id, profile_id)
);

create table if not exists shortlists (
  owner_person uuid not null references people(id) on delete cascade,
  profile_id uuid not null references sport_profiles(id) on delete cascade,
  note text,
  created_at timestamptz not null default now(),
  primary key (owner_person, profile_id)
);

create table if not exists endorsements (
  id uuid primary key default gen_random_uuid(),
  profile_id uuid not null references sport_profiles(id) on delete cascade,
  by_person uuid not null references people(id) on delete cascade,
  skill text,
  quote text,
  status text not null default 'active',
  created_at timestamptz not null default now(),
  unique (profile_id, by_person, skill)
);

create table if not exists profile_views (
  profile_id uuid not null references sport_profiles(id) on delete cascade,
  viewer_person uuid references people(id) on delete set null,
  viewer_kind text,                        -- 'guest', 'member', 'scout_verified', 'club_verified' …
  viewed_at timestamptz not null default now()
);
create index if not exists profile_views_profile on profile_views (profile_id, viewed_at desc);

create table if not exists contact_requests (  -- a minor's contact goes only through the parent's approval
  id uuid primary key default gen_random_uuid(),
  profile_id uuid not null references sport_profiles(id) on delete cascade,
  from_person uuid not null references people(id) on delete cascade,
  message text,
  status text not null default 'pending' check (status in ('pending','shared','declined','reported')),
  created_at timestamptz not null default now(),
  decided_at timestamptz
);

create table if not exists contact_looks (    -- who saw whose contact details (kept for safety reports)
  profile_id uuid not null references sport_profiles(id) on delete cascade,
  viewer_person uuid references people(id) on delete set null,
  seen_at timestamptz not null default now()
);

create table if not exists notifications (
  id uuid primary key default gen_random_uuid(),
  person_id uuid not null references people(id) on delete cascade,
  kind text not null,
  payload jsonb not null default '{}',
  read_at timestamptz,
  created_at timestamptz not null default now()
);
create index if not exists notifications_person on notifications (person_id, created_at desc);

create table if not exists reports (
  id uuid primary key default gen_random_uuid(),
  space text not null,
  target_kind text not null,               -- profile, post, comment, trial, person
  target_id uuid not null,
  by_person uuid references people(id) on delete set null,
  reason text not null,
  note text,
  status text not null default 'open' check (status in ('open','actioned','dismissed')),
  created_at timestamptz not null default now()
);

-- Lock every table: no direct browser access; only the server's secret key (which bypasses RLS) reads and writes.
do $$ declare t text; begin
  for t in select tablename from pg_tables where schemaname = 'public' loop
    execute format('alter table public.%I enable row level security', t);
  end loop;
end $$;

-- Photo storage: adults' profile photos and post pictures. Public to read (by link), written only by the server.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('profile-photos', 'profile-photos', true, 2097152, array['image/jpeg','image/png','image/webp'])
on conflict (id) do nothing;
