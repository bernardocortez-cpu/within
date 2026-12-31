-- Closes what a modified client could still do with its own account. Only adds limits: older app versions keep working.
begin;

-- Helpers that policies need but the API must not offer. PostgREST only exposes `public`.
create schema if not exists within_private;
revoke all on schema within_private from public, anon;
grant usage on schema within_private to authenticated;

-- 1. New functions start closed --------------------------------------------------------------------------------------
-- Postgres lets everyone run a new function through PUBLIC, so revoking it from `anon` alone changed nothing.
-- This default belongs to the role, not to a schema: with `in schema public` it would have no effect.
alter default privileges for role postgres revoke execute on functions from public;
alter default privileges for role postgres in schema public revoke execute on functions from authenticated;
alter default privileges for role postgres in schema public revoke truncate, references, trigger on tables from authenticated;
revoke all on function public.within_activity_touch_updated_at() from public, anon, authenticated;

-- 2. Profile photos: one kind of name and a few files per person -----------------------------------------------------
-- Each file was limited to 5 MB, but not how many. Security definer because a policy cannot read its own table.
create or replace function within_private.photo_allowed(p_name text) returns boolean
language sql stable security definer set search_path = '' as $$
  select p_name ~ ('^' || auth.uid()::text || '/avatar-[0-9]{1,16}\.(jpg|png|webp)$')
    and (select count(*) < 10 from storage.objects o
      where o.bucket_id = 'horus-profile-photos' and (storage.foldername(o.name))[1] = auth.uid()::text)
$$;
revoke all on function within_private.photo_allowed(text) from public, anon;
grant execute on function within_private.photo_allowed(text) to authenticated;

drop policy if exists "Horus avatar owner can upload" on storage.objects;
create policy "Horus avatar owner can upload"
  on storage.objects for insert to authenticated
  with check (bucket_id = 'horus-profile-photos' and (select within_private.photo_allowed(name)));

-- The app never replaces a photo in place: it uploads a new one and deletes the old one.
drop policy if exists "Horus avatar owner can update" on storage.objects;

-- 3. Workouts always say whose they are ------------------------------------------------------------------------------
-- A check that gives null passes, so a workout without `owner` or `id` was accepted.
alter table public.within_activities drop constraint if exists within_activity_owner_matches;
alter table public.within_activities add constraint within_activity_owner_matches
  check (((data->>'owner')::uuid = user_id and (data->>'id')::uuid = id) is true);
alter table public.within_activities drop constraint if exists within_activity_completed;
alter table public.within_activities add constraint within_activity_completed
  check ((data->>'status' = 'completed' and data->>'sport' in ('run', 'ride', 'walk')) is true);

commit;

notify pgrst, 'reload schema';
