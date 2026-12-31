-- The id of a record only has to be new in its own account. It was unique among everybody, and the ones of the cycle and of the
-- daily health numbers come from the account and the date: whoever knew both could store a record with that id and see, by
-- the refusal, that the day was there. Or store it first, and the owner's own was refused and stayed on their phone, unsaid.
-- No record changes, and nothing is refused that was accepted before: every app version keeps working. Nothing looks for a
-- record by id alone, and the other indexes stay, because they are in order of date. Both tables stop while the new indexes
-- are made: 6 ms with 5,000 records in each on a laptop, 120 ms with 100,000. What was being stored at that instant is sent again.
-- The space limit also stops adding up the whole account for every new record of the same request. The limits are the same.
begin;

-- Gives up if something else is using a table, instead of making everybody wait behind it. It can simply run again.
set local lock_timeout = '5s';
alter table public.within_wellness drop constraint if exists within_wellness_pkey, add constraint within_wellness_pkey primary key (user_id, id);
alter table public.within_activities drop constraint if exists within_activities_pkey, add constraint within_activities_pkey primary key (user_id, id);

create or replace function public.within_put_wellness(p_id uuid, p_kind text, p_data jsonb)
returns void language plpgsql security invoker set search_path = '' as $$
begin
  if auth.uid() is null or p_data->>'owner' is distinct from auth.uid()::text or p_data->>'id' is distinct from p_id::text
     or p_data->>'kind' is distinct from p_kind or jsonb_typeof(p_data->'updatedAt') is distinct from 'number' then
    raise exception 'Invalid wellness owner or document' using errcode = '42501';
  end if;
  perform pg_advisory_xact_lock(hashtextextended(auth.uid()::text, 0));
  if exists (select 1 from public.within_wellness_purges p where p.user_id = auth.uid() and p.kind = p_kind and p.at >= (p_data->>'updatedAt')::numeric) then
    return;
  end if;
  insert into public.within_wellness as w (id, user_id, kind, data, deleted_at)
  values (p_id, auth.uid(), p_kind, p_data, case when p_data->>'deletedAt' is null then null else to_timestamp((p_data->>'deletedAt')::double precision / 1000) end)
  on conflict (user_id, id) do update set data = excluded.data, deleted_at = excluded.deleted_at
  where w.kind = excluded.kind and (w.data->>'updatedAt')::numeric <= (excluded.data->>'updatedAt')::numeric;
end $$;

-- The two limits run before row level security. A row with the name of somebody else on it was answered by how full that
-- account was, and not always by the refusal. The refusal is all it gets now. The rest of both is the same.
create or replace function public.within_account_limit()
returns trigger language plpgsql security definer set search_path = '' as $$
declare
  allowed bigint := case tg_table_name when 'within_activities' then 100000000 else 50000000 end;
  -- What the account has, once added up, is noted until the end of the transaction. Nobody else changes it meanwhile, because
  -- of the lock. It is never less than the real number, since what is deleted or refused is not taken off. When it says that
  -- there is no space left, everything is added up again.
  note text := 'within.stored_' || tg_table_name;
  noted text[];
  total bigint;
  before bigint;
  after bigint;
  small_edit boolean;
begin
  if new.user_id <> auth.uid() then return new; end if;
  -- Two phones writing at once would each miss what the other is adding.
  perform pg_advisory_xact_lock(hashtextextended(new.user_id::text, 0));
  -- Looked up by id because an upsert arrives here as an insert, even when the row exists.
  -- A new value is measured before compression. A route that did not change counts as it is stored.
  after := pg_column_size(new.data);
  if tg_table_name = 'within_activities' then
    select pg_column_size(a.data) + pg_column_size(a.track),
           after + case when a.track = new.track then pg_column_size(a.track) else pg_column_size(new.track) end,
           a.track = new.track and octet_length(new.data::text) <= octet_length(a.data::text) + 200
      into before, after, small_edit
      from public.within_activities a where a.id = new.id and a.user_id = new.user_id;
    if not found then after := pg_column_size(new.data) + pg_column_size(new.track); end if;
  else
    select pg_column_size(w.data), octet_length(new.data::text) <= octet_length(w.data::text) + 200 into before, small_edit
      from public.within_wellness w where w.id = new.id and w.user_id = new.user_id;
  end if;
  if after <= before then return new; end if;

  -- A full account can still delete and correct things: small edits have a tenth more to spend.
  if small_edit then allowed := allowed + allowed / 10; end if;
  noted := string_to_array(current_setting(note, true), ' ');
  if noted[1] = new.user_id::text then total := noted[2]::bigint - coalesce(before, 0) + after; end if;
  if total is null or total > allowed then
    if tg_table_name = 'within_activities' then
      select coalesce(sum(pg_column_size(a.data) + pg_column_size(a.track)), 0) + after into total
        from public.within_activities a where a.user_id = new.user_id and a.id <> new.id;
    else
      select coalesce(sum(pg_column_size(w.data)), 0) + after into total
        from public.within_wellness w where w.user_id = new.user_id and w.id <> new.id;
    end if;
    if total > allowed then
      raise exception 'Account storage limit reached' using errcode = 'P0001';
    end if;
  end if;
  perform set_config(note, new.user_id || ' ' || total, true);
  return new;
end $$;

create or replace function public.client_diagnostics_limit()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if new.user_id <> auth.uid() then return new; end if;
  new.created_at := now();
  if (select count(*) >= 100 from public.client_diagnostics d where d.user_id = new.user_id and d.created_at > now() - interval '1 day')
     or (select coalesce(sum(pg_column_size(d.events)), 0) + pg_column_size(new.events) > 3000000 from public.client_diagnostics d where d.user_id = new.user_id) then
    return null;
  end if;
  return new;
end $$;

-- Supabase's API reads the keys of the tables when it starts.
notify pgrst, 'reload schema';

commit;
