-- Disposable ENG-005 validation objects only. Not the Project GM canonical schema.
create table public.eng005_validation_runs (
  id uuid primary key default gen_random_uuid(),
  owner_user_id uuid not null references auth.users(id) on delete cascade,
  run_key text not null unique,
  state text not null check (state in ('pending', 'running', 'succeeded', 'retrying', 'failed_terminal')),
  attempt_count integer not null default 0 check (attempt_count >= 0),
  terminal_failure boolean not null default false,
  detail text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.eng005_validation_runs enable row level security;
revoke all on public.eng005_validation_runs from anon;
grant select, insert, update on public.eng005_validation_runs to authenticated;
grant select, insert, update on public.eng005_validation_runs to service_role;

create policy "eng005_owner_select" on public.eng005_validation_runs
for select to authenticated using ((select auth.uid()) = owner_user_id);

create policy "eng005_owner_insert" on public.eng005_validation_runs
for insert to authenticated with check ((select auth.uid()) = owner_user_id);

create policy "eng005_owner_update" on public.eng005_validation_runs
for update to authenticated
using ((select auth.uid()) = owner_user_id)
with check ((select auth.uid()) = owner_user_id);

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('eng005-private', 'eng005-private', false, 1048576, array['text/plain'])
on conflict (id) do nothing;

create policy "eng005_storage_owner_select" on storage.objects
for select to authenticated using (
  bucket_id = 'eng005-private'
  and (storage.foldername(name))[1] = (select auth.uid())::text
);

create policy "eng005_storage_owner_insert" on storage.objects
for insert to authenticated with check (
  bucket_id = 'eng005-private'
  and (storage.foldername(name))[1] = (select auth.uid())::text
);

create policy "eng005_storage_owner_update" on storage.objects
for update to authenticated
using (
  bucket_id = 'eng005-private'
  and (storage.foldername(name))[1] = (select auth.uid())::text
)
with check (
  bucket_id = 'eng005-private'
  and (storage.foldername(name))[1] = (select auth.uid())::text
);

create policy "eng005_storage_owner_delete" on storage.objects
for delete to authenticated using (
  bucket_id = 'eng005-private'
  and (storage.foldername(name))[1] = (select auth.uid())::text
);
