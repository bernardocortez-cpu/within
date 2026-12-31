-- The whole database of the app, for a new Supabase project. It replaces the older migrations one by one (they are in the
-- git history). The production project already has all of this: there it is only marked as applied, never run.
begin;

-- Row level security turns itself on for every new table in public.
create or replace function public.rls_auto_enable() returns event_trigger
language plpgsql security definer set search_path = 'pg_catalog' as $$
declare cmd record;
begin
  for cmd in select * from pg_event_trigger_ddl_commands()
    where command_tag in ('CREATE TABLE', 'CREATE TABLE AS', 'SELECT INTO') and object_type in ('table', 'partitioned table') and schema_name = 'public'
  loop
    begin
      execute format('alter table if exists %s enable row level security', cmd.object_identity);
    exception when others then
      raise log 'rls_auto_enable: failed to enable RLS on %', cmd.object_identity;
    end;
  end loop;
end $$;
revoke all on function public.rls_auto_enable() from public, anon, authenticated;
drop event trigger if exists ensure_rls;
create event trigger ensure_rls on ddl_command_end when tag in ('CREATE TABLE', 'CREATE TABLE AS', 'SELECT INTO')
  execute function public.rls_auto_enable();

create or replace function public.within_activity_touch_updated_at() returns trigger
language plpgsql set search_path = '' as $$begin new.updated_at = now(); return new; end;$$;

-- Runs, rides and walks. `data` is the workout as the app writes it; `track` is the GPS route.
create table if not exists public.within_activities (
  id uuid primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  data jsonb not null,
  track jsonb not null default '[]'::jsonb,
  deleted_at timestamptz,
  updated_at timestamptz not null default now(),
  constraint within_activity_owner_matches check ((data->>'owner')::uuid = user_id and (data->>'id')::uuid = id),
  constraint within_activity_completed check (data->>'status' = 'completed' and data->>'sport' in ('run', 'ride', 'walk')),
  constraint within_activity_track_array check (jsonb_typeof(track) = 'array' and jsonb_array_length(track) <= 100000)
);
create index if not exists within_activities_user_updated on public.within_activities (user_id, updated_at);

create table if not exists public.within_activity_settings (
  user_id uuid primary key references auth.users(id) on delete cascade,
  goal numeric check (goal between 1 and 10000),
  weight numeric check (weight between 20 and 400),
  updated_at timestamptz not null default now()
);

-- Everything else (food, water, weight, strength, daily health numbers, cycle): one document per row.
create table if not exists public.within_wellness (
  id uuid primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  kind text not null,
  data jsonb not null,
  deleted_at timestamptz,
  updated_at timestamptz not null default now(),
  constraint within_wellness_kind_check check (kind in ('strength-session', 'routine', 'exercise', 'food', 'meal', 'nutrition-settings', 'water', 'weight', 'body-day', 'cycle-day', 'cycle-settings')),
  constraint within_wellness_owner check (((data->>'owner')::uuid = user_id and (data->>'id')::uuid = id and data->>'kind' = kind and data->>'version' = '1') is true),
  constraint within_wellness_size check (octet_length(data::text) <= 1000000)
);
create index if not exists within_wellness_user_kind on public.within_wellness (user_id, kind, updated_at);

alter table public.within_activities enable row level security;
alter table public.within_activity_settings enable row level security;
alter table public.within_wellness enable row level security;
revoke all on public.within_activities, public.within_activity_settings, public.within_wellness from public, anon, authenticated;
grant select, insert, update on public.within_activities, public.within_activity_settings to authenticated;
grant select, insert, update, delete on public.within_wellness to authenticated;

drop policy if exists "Own activities only" on public.within_activities;
create policy "Own activities only" on public.within_activities for all to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
drop policy if exists "Own activity settings only" on public.within_activity_settings;
create policy "Own activity settings only" on public.within_activity_settings for all to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
drop policy if exists "Own wellness only" on public.within_wellness;
create policy "Own wellness only" on public.within_wellness for all to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);

create or replace trigger within_activities_updated before update on public.within_activities
  for each row execute function public.within_activity_touch_updated_at();
create or replace trigger within_activity_settings_updated before update on public.within_activity_settings
  for each row execute function public.within_activity_touch_updated_at();
create or replace trigger within_wellness_updated before update on public.within_wellness
  for each row execute function public.within_activity_touch_updated_at();

-- Apply edits atomically: an offline older copy cannot overwrite a newer edit.
create or replace function public.within_put_wellness(p_id uuid, p_kind text, p_data jsonb)
returns void
language plpgsql
set search_path to 'public'
as $function$
begin
  if auth.uid() is null or p_data->>'owner' is distinct from auth.uid()::text or p_data->>'id' is distinct from p_id::text or p_data->>'kind' is distinct from p_kind or jsonb_typeof(p_data->'updatedAt') is distinct from 'number' then
    raise exception 'Invalid wellness owner or document' using errcode='42501';
  end if;
  insert into public.within_wellness(id,user_id,kind,data,deleted_at)
  values(p_id,auth.uid(),p_kind,p_data,case when p_data->>'deletedAt' is null then null else to_timestamp((p_data->>'deletedAt')::double precision/1000) end)
  on conflict(id) do update set data=excluded.data, deleted_at=excluded.deleted_at
  where within_wellness.user_id=auth.uid() and within_wellness.kind=excluded.kind
    and (within_wellness.data->>'updatedAt')::bigint <= (excluded.data->>'updatedAt')::bigint;
end
$function$;
revoke all on function public.within_put_wellness(uuid, text, jsonb) from public, anon;
grant execute on function public.within_put_wellness(uuid, text, jsonb) to authenticated;

-- Technical diagnostics sent by the app (event names, numbers, short error codes; never content).
-- People can only add rows for themselves; nobody can read them through the API. The team reads them
-- with the service role / dashboard.
create table if not exists public.client_diagnostics (
  id bigint generated always as identity primary key,
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  created_at timestamptz not null default now(),
  platform text not null check (platform in ('ios', 'android')),
  app_version text check (char_length(app_version) <= 20),
  app_build text check (char_length(app_build) <= 20),
  os_version text check (char_length(os_version) <= 40),
  phone_model text check (char_length(phone_model) <= 40),
  events jsonb not null check (
    jsonb_typeof(events) = 'array'
    and jsonb_array_length(events) between 1 and 300
    and pg_column_size(events) <= 80000
  )
);

create index if not exists client_diagnostics_created_idx on public.client_diagnostics (created_at desc);
create index if not exists client_diagnostics_user_idx on public.client_diagnostics (user_id, created_at desc);

alter table public.client_diagnostics enable row level security;

drop policy if exists "diagnostics insert own" on public.client_diagnostics;
create policy "diagnostics insert own"
  on public.client_diagnostics for insert to authenticated
  with check (user_id = (select auth.uid()));

revoke all on public.client_diagnostics from anon, authenticated;
grant insert on public.client_diagnostics to authenticated;

-- Diagnostics are kept for 30 days only. A daily job deletes older batches.
-- pg_cron is available on every Supabase plan; the job runs at 03:17 UTC.
create extension if not exists pg_cron;

select cron.unschedule(jobid) from cron.job where jobname = 'client_diagnostics_retention';
select cron.schedule(
  'client_diagnostics_retention',
  '17 3 * * *',
  $$delete from public.client_diagnostics where created_at < now() - interval '30 days'$$
);

-- Profile photos: private, one folder per person.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'horus-profile-photos',
  'horus-profile-photos',
  false,
  5242880,
  array['image/jpeg', 'image/png', 'image/webp']::text[]
)
on conflict (id) do update set
  public = false,
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "Horus avatar owner can read" on storage.objects;
create policy "Horus avatar owner can read"
  on storage.objects for select to authenticated
  using (
    bucket_id = 'horus-profile-photos'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );

drop policy if exists "Horus avatar owner can upload" on storage.objects;
create policy "Horus avatar owner can upload"
  on storage.objects for insert to authenticated
  with check (
    bucket_id = 'horus-profile-photos'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );

drop policy if exists "Horus avatar owner can update" on storage.objects;
create policy "Horus avatar owner can update"
  on storage.objects for update to authenticated
  using (
    bucket_id = 'horus-profile-photos'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  )
  with check (
    bucket_id = 'horus-profile-photos'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );

drop policy if exists "Horus avatar owner can delete" on storage.objects;
create policy "Horus avatar owner can delete"
  on storage.objects for delete to authenticated
  using (
    bucket_id = 'horus-profile-photos'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );

-- Cycle sharing with a partner.
--
-- The one who has the cycle invites; the partner can never ask. Nobody reads or writes these tables directly: RLS is on
-- with no policy and no grant, and everything goes through the security definer functions below. The partner never gets
-- access to within_wellness: within_share_view() builds its answer field by field, so a new field in the records is not
-- shared until it is written here. Notes are never read.
create table if not exists public.within_cycle_invites (
  owner uuid primary key references auth.users(id) on delete cascade,
  code_hash text not null unique,
  share_fertile boolean not null default false,
  share_symptoms boolean not null default false,
  share_pill boolean not null default false,
  share_sex boolean not null default false,
  expires_at timestamptz not null
);

-- One partner at a time (owner is the key) and one shared cycle per partner.
create table if not exists public.within_cycle_shares (
  owner uuid primary key references auth.users(id) on delete cascade,
  partner uuid not null unique references auth.users(id) on delete cascade,
  share_fertile boolean not null default false,
  share_symptoms boolean not null default false,
  share_pill boolean not null default false,
  share_sex boolean not null default false,
  created_at timestamptz not null default now(),
  constraint within_cycle_shares_not_self check (owner <> partner)
);

-- Wrong codes per account, so that guessing is slow.
create table if not exists public.within_cycle_code_attempts (
  user_id uuid primary key references auth.users(id) on delete cascade,
  failures integer not null default 0,
  window_start timestamptz not null default now()
);

alter table public.within_cycle_invites enable row level security;
alter table public.within_cycle_shares enable row level security;
alter table public.within_cycle_code_attempts enable row level security;
revoke all on public.within_cycle_invites, public.within_cycle_shares, public.within_cycle_code_attempts from public, anon, authenticated;

create or replace function public.within_share_hash(p_code text)
returns text language sql immutable set search_path = '' as $$
  select encode(sha256(convert_to(regexp_replace(upper(coalesce(p_code, '')), '[^A-Z0-9]', '', 'g'), 'UTF8')), 'hex')
$$;

create or replace function public.within_share_cycle_on(p_owner uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.within_wellness w where w.user_id = p_owner and w.kind = 'cycle-settings'
    and w.deleted_at is null and w.data->'data'->>'enabled' = 'true')
$$;

-- How the other person is shown: their name, or their email. Both sides see it, to know who is on the other end.
create or replace function public.within_share_name(p_user uuid)
returns text language sql stable security definer set search_path = '' as $$
  select coalesce(nullif(btrim(u.raw_user_meta_data->>'full_name'), ''), nullif(btrim(u.raw_user_meta_data->>'name'), ''), u.email)
  from auth.users u where u.id = p_user
$$;

/* Returns a new single-use code, valid for 24 hours. A new one replaces the one before. Only its hash is kept. */
create or replace function public.within_share_invite(p_fertile boolean, p_symptoms boolean, p_pill boolean, p_sex boolean)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  me uuid := auth.uid();
  alphabet constant text := 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  bytes bytea := uuid_send(gen_random_uuid());
  code text := '';
  i integer;
  until_at timestamptz := now() + interval '24 hours';
begin
  if me is null then raise exception 'Not signed in' using errcode = '42501'; end if;
  if not public.within_share_cycle_on(me) then return jsonb_build_object('status', 'cycle_off'); end if;
  if exists (select 1 from public.within_cycle_shares s where s.owner = me) then return jsonb_build_object('status', 'already_shared'); end if;
  -- Ten characters (50 random bits). Bytes 6 and 8 of a random UUID are partly fixed, so they are skipped.
  foreach i in array array[0, 1, 2, 3, 4, 5, 9, 10, 11, 12] loop
    code := code || substr(alphabet, (get_byte(bytes, i) % 32) + 1, 1);
  end loop;
  insert into public.within_cycle_invites as v (owner, code_hash, share_fertile, share_symptoms, share_pill, share_sex, expires_at)
  values (me, public.within_share_hash(code), coalesce(p_fertile, false), coalesce(p_symptoms, false), coalesce(p_pill, false), coalesce(p_sex, false), until_at)
  on conflict (owner) do update set code_hash = excluded.code_hash, share_fertile = excluded.share_fertile, share_symptoms = excluded.share_symptoms,
    share_pill = excluded.share_pill, share_sex = excluded.share_sex, expires_at = excluded.expires_at;
  return jsonb_build_object('status', 'ok', 'code', code, 'expiresAt', until_at);
end $$;

/* Accepts a code. Answers with a status instead of raising, so that a wrong attempt stays counted. */
create or replace function public.within_share_accept(p_code text)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  me uuid := auth.uid();
  tries public.within_cycle_code_attempts;
  invite public.within_cycle_invites;
begin
  if me is null then raise exception 'Not signed in' using errcode = '42501'; end if;
  insert into public.within_cycle_code_attempts (user_id) values (me) on conflict (user_id) do nothing;
  -- The lock makes attempts from the same account wait for each other.
  select * into tries from public.within_cycle_code_attempts a where a.user_id = me for update;
  if tries.window_start < now() - interval '1 hour' then
    update public.within_cycle_code_attempts set failures = 0, window_start = now() where user_id = me;
    tries.failures := 0;
  end if;
  if tries.failures >= 5 then return jsonb_build_object('status', 'too_many'); end if;
  if exists (select 1 from public.within_cycle_shares s where s.partner = me) then return jsonb_build_object('status', 'already_partner'); end if;

  select * into invite from public.within_cycle_invites v where v.code_hash = public.within_share_hash(p_code) and v.expires_at > now() for update;
  if invite.owner = me then return jsonb_build_object('status', 'own_code'); end if;
  if invite.owner is null or not public.within_share_cycle_on(invite.owner)
     or exists (select 1 from public.within_cycle_shares s where s.owner = invite.owner) then
    update public.within_cycle_code_attempts set failures = failures + 1 where user_id = me;
    return jsonb_build_object('status', 'invalid');
  end if;

  delete from public.within_cycle_invites where owner = invite.owner;
  insert into public.within_cycle_shares (owner, partner, share_fertile, share_symptoms, share_pill, share_sex)
  values (invite.owner, me, invite.share_fertile, invite.share_symptoms, invite.share_pill, invite.share_sex);
  delete from public.within_cycle_code_attempts where user_id = me;
  return jsonb_build_object('status', 'ok');
end $$;

/* What the signed in person is sharing, and whether they follow someone. */
create or replace function public.within_share_status()
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare
  me uuid := auth.uid();
  s public.within_cycle_shares;
  v public.within_cycle_invites;
  mine jsonb := null;
  theirs jsonb := null;
begin
  if me is null then raise exception 'Not signed in' using errcode = '42501'; end if;
  select * into s from public.within_cycle_shares x where x.owner = me;
  if s.owner is not null then
    mine := jsonb_build_object('state', 'active', 'name', public.within_share_name(s.partner), 'since', s.created_at,
      'fertile', s.share_fertile, 'symptoms', s.share_symptoms, 'pill', s.share_pill, 'sex', s.share_sex);
  else
    select * into v from public.within_cycle_invites x where x.owner = me and x.expires_at > now();
    if v.owner is not null then
      mine := jsonb_build_object('state', 'invited', 'expiresAt', v.expires_at,
        'fertile', v.share_fertile, 'symptoms', v.share_symptoms, 'pill', v.share_pill, 'sex', v.share_sex);
    end if;
  end if;
  select * into s from public.within_cycle_shares x where x.partner = me;
  if s.owner is not null then theirs := jsonb_build_object('name', public.within_share_name(s.owner), 'since', s.created_at); end if;
  return jsonb_build_object('asOwner', mine, 'asPartner', theirs);
end $$;

/* The owner changes what is shared, before or after the code is accepted. */
create or replace function public.within_share_scopes(p_fertile boolean, p_symptoms boolean, p_pill boolean, p_sex boolean)
returns void language plpgsql security definer set search_path = '' as $$
declare me uuid := auth.uid();
begin
  if me is null then raise exception 'Not signed in' using errcode = '42501'; end if;
  update public.within_cycle_shares set share_fertile = coalesce(p_fertile, false), share_symptoms = coalesce(p_symptoms, false),
    share_pill = coalesce(p_pill, false), share_sex = coalesce(p_sex, false) where owner = me;
  update public.within_cycle_invites set share_fertile = coalesce(p_fertile, false), share_symptoms = coalesce(p_symptoms, false),
    share_pill = coalesce(p_pill, false), share_sex = coalesce(p_sex, false) where owner = me;
end $$;

/* Either side ends it, at once. 'owner' also cancels a code not used yet. */
create or replace function public.within_share_end(p_role text)
returns void language plpgsql security definer set search_path = '' as $$
declare me uuid := auth.uid();
begin
  if me is null then raise exception 'Not signed in' using errcode = '42501'; end if;
  if p_role = 'owner' then
    delete from public.within_cycle_invites where owner = me;
    delete from public.within_cycle_shares where owner = me;
  elsif p_role = 'partner' then
    delete from public.within_cycle_shares where partner = me;
  else
    raise exception 'Unknown role' using errcode = '22023';
  end if;
end $$;

/*
 * The only way a partner reads anything. Null when there is no share. Period dates go back 400 days (enough to estimate
 * phases) without their intensity; everything else goes back 35 days and only when the owner turned it on.
 */
create or replace function public.within_share_view()
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare
  me uuid := auth.uid();
  s public.within_cycle_shares;
  settings jsonb;
  days jsonb;
begin
  if me is null then raise exception 'Not signed in' using errcode = '42501'; end if;
  select * into s from public.within_cycle_shares x where x.partner = me;
  if s.owner is null or not public.within_share_cycle_on(s.owner) then return null; end if;
  select w.data->'data' into settings from public.within_wellness w
    where w.user_id = s.owner and w.kind = 'cycle-settings' and w.deleted_at is null limit 1;

  select coalesce(jsonb_agg(entry order by entry->>'date'), '[]'::jsonb) into days from (
    select jsonb_strip_nulls(jsonb_build_object(
      'date', d->>'date',
      'bleeding', case when d->>'flow' in ('light', 'medium', 'heavy', 'unspecified') then true end,
      'ovulationTest', case when s.share_fertile and recent and d->>'ovulationTest' = 'positive' then 'positive' end,
      'symptoms', case when s.share_symptoms and recent and jsonb_typeof(d->'symptoms') = 'array' and d->'symptoms' <> '[]'::jsonb then d->'symptoms' end,
      'moods', case when s.share_symptoms and recent and jsonb_typeof(d->'moods') = 'array' and d->'moods' <> '[]'::jsonb then d->'moods' end,
      'pill', case when s.share_pill and recent then d->>'pill' end,
      'sex', case when s.share_sex and recent then d->>'sex' end,
      'acts', case when s.share_sex and recent and jsonb_typeof(d->'acts') = 'array' and d->'acts' <> '[]'::jsonb then d->'acts' end,
      'drive', case when s.share_sex and recent then d->>'drive' end
    )) as entry
    from (
      select w.data->'data' as d, w.data->'data'->>'date' >= to_char(current_date - 35, 'YYYY-MM-DD') as recent
      from public.within_wellness w
      where w.user_id = s.owner and w.kind = 'cycle-day' and w.deleted_at is null
        and w.data->'data'->>'date' >= to_char(current_date - 400, 'YYYY-MM-DD')
    ) rows
  ) entries
  -- A day with nothing to show is left out, so that it does not even say that something was written.
  where entry - 'date' <> '{}'::jsonb;

  return jsonb_build_object(
    'name', public.within_share_name(s.owner),
    'fertile', s.share_fertile, 'symptoms', s.share_symptoms, 'pill', s.share_pill, 'sex', s.share_sex,
    'cycleDays', settings->'cycleDays', 'periodDays', settings->'periodDays',
    'days', days);
end $$;

-- Turning the cycle off or deleting its data ends the sharing. Deleting an account does it through the foreign keys.
create or replace function public.within_share_follow_settings()
returns trigger language plpgsql security definer set search_path = '' as $$
declare row_now public.within_wellness := case when tg_op = 'DELETE' then old else new end;
begin
  if row_now.kind = 'cycle-settings' and (tg_op = 'DELETE' or row_now.deleted_at is not null or row_now.data->'data'->>'enabled' is distinct from 'true') then
    delete from public.within_cycle_invites where owner = row_now.user_id;
    delete from public.within_cycle_shares where owner = row_now.user_id;
  end if;
  return null;
end $$;

drop trigger if exists within_cycle_share_follow on public.within_wellness;
create trigger within_cycle_share_follow after insert or update or delete on public.within_wellness
  for each row execute function public.within_share_follow_settings();

-- Functions are executable by everyone unless said otherwise.
revoke all on function public.within_share_hash(text), public.within_share_cycle_on(uuid), public.within_share_name(uuid),
  public.within_share_follow_settings() from public, anon, authenticated;
revoke all on function public.within_share_invite(boolean, boolean, boolean, boolean), public.within_share_accept(text),
  public.within_share_status(), public.within_share_scopes(boolean, boolean, boolean, boolean), public.within_share_end(text),
  public.within_share_view() from public, anon;
grant execute on function public.within_share_invite(boolean, boolean, boolean, boolean), public.within_share_accept(text),
  public.within_share_status(), public.within_share_scopes(boolean, boolean, boolean, boolean), public.within_share_end(text),
  public.within_share_view() to authenticated;

commit;

notify pgrst, 'reload schema';
