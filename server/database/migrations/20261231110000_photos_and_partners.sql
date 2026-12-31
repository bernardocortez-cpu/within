-- Photos past the limit or after the account, three ways round the rules of sharing, and names left in the log of Auth.
-- No table of the app changes: older app versions keep working.
begin;

-- 1. Photos ----------------------------------------------------------------------------------------------------------
-- The policy counts when an upload is allowed, not when it is stored: many at once, or links to upload made beforehand (good
-- for two hours, also after the account is deleted), went past the ten files. Storage writes the row at the end of every
-- upload, with a role that skips the policies, so it is counted there.
create or replace function within_private.photo_limit() returns trigger
language plpgsql security definer set search_path = '' as $$
declare person text := (storage.foldername(new.name))[1];
begin
  perform pg_advisory_xact_lock(hashtextextended(person, 1));
  -- `for key share` waits for an account that is being deleted, and then does not find it.
  perform 1 from auth.users u where u.id = case when person ~ '^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$' then person::uuid end for key share;
  if not found or (select count(*) >= 10 from storage.objects o
      where o.bucket_id = new.bucket_id and (storage.foldername(o.name))[1] = person and o.name <> new.name) then
    -- As the policy says it.
    raise exception 'new row violates row-level security policy for table "objects"' using errcode = '42501';
  end if;
  return new;
end $$;
revoke all on function within_private.photo_limit() from public, anon, authenticated;
create or replace trigger within_photo_limit before insert on storage.objects
  for each row when (new.bucket_id = 'horus-profile-photos') execute function within_private.photo_limit();

-- 2. Sharing the cycle -----------------------------------------------------------------------------------------------
-- A name comes from the other person, who could make it 1 MB long, asked for again every minute.
create or replace function public.within_share_name(p_user uuid)
returns text language sql stable security definer set search_path = '' as $$
  select left(coalesce(nullif(btrim(u.raw_user_meta_data->>'full_name'), ''), nullif(btrim(u.raw_user_meta_data->>'name'), ''), u.email), 200)
  from auth.users u where u.id = p_user
$$;

-- The invite first: it waits for a partner who is entering the code at that moment, and the share made from it is then there
-- to be changed too. The other way round, what the owner had just turned off was shared.
create or replace function public.within_share_scopes(p_fertile boolean, p_symptoms boolean, p_pill boolean, p_sex boolean)
returns void language plpgsql security definer set search_path = '' as $$
declare me uuid := auth.uid();
begin
  if me is null then raise exception 'Not signed in' using errcode = '42501'; end if;
  update public.within_cycle_invites set share_fertile = coalesce(p_fertile, false), share_symptoms = coalesce(p_symptoms, false),
    share_pill = coalesce(p_pill, false), share_sex = coalesce(p_sex, false) where owner = me;
  update public.within_cycle_shares set share_fertile = coalesce(p_fertile, false), share_symptoms = coalesce(p_symptoms, false),
    share_pill = coalesce(p_pill, false), share_sex = coalesce(p_sex, false) where owner = me;
end $$;

-- A right code no longer forgets the wrong ones before it: with a second account to give right ones, guessing had no limit.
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
  return jsonb_build_object('status', 'ok');
end $$;

-- 3. The log of Auth -------------------------------------------------------------------------------------------------
-- Supabase Auth writes the email and the name of whoever signs in, or is deleted, and never deletes them.
select cron.unschedule(jobid) from cron.job where jobname = 'auth_log_retention';
select cron.schedule('auth_log_retention', '27 3 * * *', $$delete from auth.audit_log_entries where created_at < now() - interval '7 days'$$);

commit;
