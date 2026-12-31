-- Safe growth: limits per account, sync that only asks for what changed, workouts that an old copy cannot overwrite,
-- cycle data that is deleted on every phone, and goals that follow the account.
-- Only adds things: app versions from before this migration keep working.
begin;

-- 1. Sync by date of change ------------------------------------------------------------------------------------------
create index if not exists within_wellness_user_updated on public.within_wellness (user_id, updated_at, id);
create index if not exists within_activities_user_updated_id on public.within_activities (user_id, updated_at, id);
drop index if exists public.within_activities_user_updated;

-- 2. Time and energy goals -------------------------------------------------------------------------------------------
alter table public.within_activity_settings
  add column if not exists time_h numeric check (time_h between 0.5 and 744),
  add column if not exists energy_kcal numeric check (energy_kcal between 50 and 500000);

-- 3. Data deleted for good, on every phone ---------------------------------------------------------------------------
-- When someone deletes all their data of a kind, `at` (milliseconds, from the phone that deleted) says up to which edit.
-- Other phones read it and delete theirs; anything older that still arrives is ignored.
create table if not exists public.within_wellness_purges (
  user_id uuid not null references auth.users(id) on delete cascade,
  kind text not null check (kind in ('cycle-day', 'cycle-settings')),
  at bigint not null,
  primary key (user_id, kind)
);
alter table public.within_wellness_purges enable row level security;
revoke all on public.within_wellness_purges from public, anon, authenticated;
grant select on public.within_wellness_purges to authenticated;
drop policy if exists "Own purges only" on public.within_wellness_purges;
create policy "Own purges only" on public.within_wellness_purges for select to authenticated using ((select auth.uid()) = user_id);

create or replace function public.within_purge_wellness(p_kinds text[], p_at bigint)
returns void language plpgsql security definer set search_path = '' as $$
declare
  me uuid := auth.uid();
  -- A phone with a clock far ahead must not block what is written later.
  upto bigint := least(p_at, (extract(epoch from now()) * 1000)::bigint + 86400000);
begin
  if me is null then raise exception 'Not signed in' using errcode = '42501'; end if;
  if p_at is null or p_kinds is null then raise exception 'Nothing to delete' using errcode = '22023'; end if;
  insert into public.within_wellness_purges as p (user_id, kind, at) select me, k, upto from (select distinct unnest(p_kinds) as k) kinds
  on conflict (user_id, kind) do update set at = greatest(p.at, excluded.at);
  delete from public.within_wellness w where w.user_id = me and w.kind = any (p_kinds);
end $$;
revoke all on function public.within_purge_wellness(text[], bigint) from public, anon;
grant execute on function public.within_purge_wellness(text[], bigint) to authenticated;

create or replace function public.within_put_wellness(p_id uuid, p_kind text, p_data jsonb)
returns void language plpgsql security invoker set search_path = '' as $$
begin
  if auth.uid() is null or p_data->>'owner' is distinct from auth.uid()::text or p_data->>'id' is distinct from p_id::text
     or p_data->>'kind' is distinct from p_kind or jsonb_typeof(p_data->'updatedAt') is distinct from 'number' then
    raise exception 'Invalid wellness owner or document' using errcode = '42501';
  end if;
  if exists (select 1 from public.within_wellness_purges p where p.user_id = auth.uid() and p.kind = p_kind and p.at >= (p_data->>'updatedAt')::numeric) then
    return;
  end if;
  insert into public.within_wellness as w (id, user_id, kind, data, deleted_at)
  values (p_id, auth.uid(), p_kind, p_data, case when p_data->>'deletedAt' is null then null else to_timestamp((p_data->>'deletedAt')::double precision / 1000) end)
  on conflict (id) do update set data = excluded.data, deleted_at = excluded.deleted_at
  where w.user_id = auth.uid() and w.kind = excluded.kind and (w.data->>'updatedAt')::numeric <= (excluded.data->>'updatedAt')::numeric;
end $$;

-- 4. Workouts: the newest edit wins, whatever the order phones connect in --------------------------------------------
/*
 * Answers with a status: 'ok' (stored), 'need_track' (send again with the route: the account does not have it) or 'stale'
 * with the version that stays. A deleted workout only comes back when someone restores it (`restoredAt` later than the
 * deletion), not because another phone had an edit waiting.
 */
create or replace function public.within_put_activity(p_id uuid, p_data jsonb, p_track jsonb default null)
returns jsonb language plpgsql security invoker set search_path = '' as $$
declare
  me uuid := auth.uid();
  now_data jsonb;
  now_points integer;
  removed timestamptz := case when p_data->>'deletedAt' is null then null else to_timestamp((p_data->>'deletedAt')::double precision / 1000) end;
begin
  if me is null or p_data->>'owner' is distinct from me::text or p_data->>'id' is distinct from p_id::text
     or jsonb_typeof(p_data->'updatedAt') is distinct from 'number' then
    raise exception 'Invalid workout owner or document' using errcode = '42501';
  end if;
  select a.data, jsonb_array_length(a.track) into now_data, now_points from public.within_activities a
    where a.id = p_id and a.user_id = me for update;
  if now_data is not null and (
    (now_data->>'updatedAt')::numeric > (p_data->>'updatedAt')::numeric
    or (now_data->>'deletedAt' is not null and p_data->>'deletedAt' is null
        and coalesce((p_data->>'restoredAt')::numeric, 0) < (now_data->>'deletedAt')::numeric)
  ) then
    return jsonb_build_object('status', 'stale', 'data', now_data);
  end if;
  if p_track is null and (now_data is null or (removed is null and now_points < coalesce((p_data->>'pointCount')::numeric, 0)))
     and coalesce((p_data->>'pointCount')::numeric, 0) > 0 then
    return jsonb_build_object('status', 'need_track');
  end if;
  if now_data is null then
    insert into public.within_activities (id, user_id, data, track, deleted_at) values (p_id, me, p_data, coalesce(p_track, '[]'::jsonb), removed);
  else
    update public.within_activities a set data = p_data, track = coalesce(p_track, a.track), deleted_at = removed where a.id = p_id and a.user_id = me;
  end if;
  return jsonb_build_object('status', 'ok');
end $$;
revoke all on function public.within_put_activity(uuid, jsonb, jsonb) from public, anon;
grant execute on function public.within_put_activity(uuid, jsonb, jsonb) to authenticated;

-- 5. Limits: one account cannot fill the database --------------------------------------------------------------------
-- `not valid`: what is already stored is left alone, every new write is checked.
alter table public.within_activities drop constraint if exists within_activity_size;
alter table public.within_activities add constraint within_activity_size
  check (octet_length(data::text) <= 1000000 and octet_length(track::text) <= 30000000) not valid;

-- Bytes each account may keep, compressed as stored. To raise a limit, change it here.
create or replace function public.within_account_limit()
returns trigger language plpgsql security definer set search_path = '' as $$
declare
  used bigint;
  before bigint;
  after bigint;
begin
  -- An edit that does not make the row bigger always passes, so a full account can still delete and correct things.
  -- Looked up by id because an upsert arrives here as an insert, even when the row exists.
  if tg_table_name = 'within_activities' then
    after := octet_length(new.data::text) + octet_length(new.track::text);
    select octet_length(a.data::text) + octet_length(a.track::text) into before from public.within_activities a where a.id = new.id and a.user_id = new.user_id;
    if after <= before + 200 then return new; end if;
    select coalesce(sum(pg_column_size(a.data) + pg_column_size(a.track)), 0) into used from public.within_activities a where a.user_id = new.user_id and a.id <> new.id;
    if used + pg_column_size(new.data) + pg_column_size(new.track) > 100000000 then
      raise exception 'Account storage limit reached' using errcode = 'P0001';
    end if;
  else
    after := octet_length(new.data::text);
    select octet_length(w.data::text) into before from public.within_wellness w where w.id = new.id and w.user_id = new.user_id;
    if after <= before + 200 then return new; end if;
    select coalesce(sum(pg_column_size(w.data)), 0) into used from public.within_wellness w where w.user_id = new.user_id and w.id <> new.id;
    if used + pg_column_size(new.data) > 50000000 then
      raise exception 'Account storage limit reached' using errcode = 'P0001';
    end if;
  end if;
  return new;
end $$;
revoke all on function public.within_account_limit() from public, anon, authenticated;

create or replace trigger within_activities_limit before insert or update on public.within_activities
  for each row execute function public.within_account_limit();
create or replace trigger within_wellness_limit before insert or update on public.within_wellness
  for each row execute function public.within_account_limit();

-- Diagnostics: at most 100 batches a day and 3 MB per account. Anything above is dropped without an error.
create or replace function public.client_diagnostics_limit()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  new.created_at := now();
  if (select count(*) >= 100 from public.client_diagnostics d where d.user_id = new.user_id and d.created_at > now() - interval '1 day')
     or (select coalesce(sum(pg_column_size(d.events)), 0) + pg_column_size(new.events) > 3000000 from public.client_diagnostics d where d.user_id = new.user_id) then
    return null;
  end if;
  return new;
end $$;
revoke all on function public.client_diagnostics_limit() from public, anon, authenticated;
create or replace trigger client_diagnostics_limit before insert on public.client_diagnostics
  for each row execute function public.client_diagnostics_limit();

-- 6. Only the permissions the app uses -------------------------------------------------------------------------------
revoke truncate, references, trigger on public.within_activities, public.within_activity_settings, public.within_wellness from authenticated;
revoke delete on public.within_activities, public.within_activity_settings from authenticated;
-- New tables and functions start closed to people who are not signed in.
alter default privileges for role postgres in schema public revoke all on tables from anon;
alter default privileges for role postgres in schema public revoke all on sequences from anon;
alter default privileges for role postgres in schema public revoke execute on functions from anon;

commit;

notify pgrst, 'reload schema';
