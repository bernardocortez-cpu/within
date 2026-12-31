-- Each account writes one thing at a time, also when two phones send at the same moment. Without this:
--   - a record sent while its kind was being deleted for good could stay, because neither saw the other yet;
--   - the same new workout sent twice at once was refused the second time instead of being compared.
-- And a deletion for good is dated by the database when the phone's clock is ahead (it was up to a day later), and always
-- after the one before. Otherwise what other phones wrote next was silently lost, and they did not notice the second one.
-- The lock is the one the space limit already takes, now taken before anything is read. The rest of the functions is the
-- same, and so are their permissions.
begin;

create or replace function public.within_purge_wellness(p_kinds text[], p_at bigint)
returns void language plpgsql security definer set search_path = '' as $$
declare
  me uuid := auth.uid();
  -- A phone with a clock ahead must not block what is written later.
  upto bigint := least(p_at, (extract(epoch from now()) * 1000)::bigint);
begin
  if me is null then raise exception 'Not signed in' using errcode = '42501'; end if;
  if p_at is null or p_kinds is null then raise exception 'Nothing to delete' using errcode = '22023'; end if;
  perform pg_advisory_xact_lock(hashtextextended(me::text, 0));
  insert into public.within_wellness_purges as p (user_id, kind, at) select me, k, upto from (select distinct unnest(p_kinds) as k) kinds
  on conflict (user_id, kind) do update set at = greatest(p.at + 1, excluded.at);
  delete from public.within_wellness w where w.user_id = me and w.kind = any (p_kinds);
end $$;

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
  on conflict (id) do update set data = excluded.data, deleted_at = excluded.deleted_at
  where w.user_id = auth.uid() and w.kind = excluded.kind and (w.data->>'updatedAt')::numeric <= (excluded.data->>'updatedAt')::numeric;
end $$;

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
  perform pg_advisory_xact_lock(hashtextextended(me::text, 0));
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

/*
 * Several records in one call, for the server: one trip to the database instead of several for each record. Each record is
 * stored on its own, so one that is refused does not undo the others. They come as text because a record that is not valid
 * JSON for Postgres must also be refused alone. The answers are in the order of the records:
 *   {"status":"ok"}, {"status":"stale","data":the newer version that stays} or {"status":"rejected","code":"23514"}
 */
create or replace function public.within_put_wellness_many(p_documents text[])
returns jsonb language plpgsql security invoker set search_path = '' as $$
declare
  me uuid := auth.uid();
  document jsonb;
  newer jsonb;
  answers jsonb := '[]'::jsonb;
  item text;
begin
  if me is null then raise exception 'Not signed in' using errcode = '42501'; end if;
  if coalesce(array_length(p_documents, 1), 0) not between 1 and 50 then raise exception 'Between 1 and 50 records' using errcode = '22023'; end if;
  perform pg_advisory_xact_lock(hashtextextended(me::text, 0));
  foreach item in array p_documents loop
    begin
      document := item::jsonb;
      perform public.within_put_wellness((document->>'id')::uuid, document->>'kind', document);
      newer := null;
      select w.data into newer from public.within_wellness w
        where w.id = (document->>'id')::uuid and w.user_id = me and (w.data->>'updatedAt')::numeric > (document->>'updatedAt')::numeric;
      answers := answers || case when newer is null then '{"status":"ok"}'::jsonb else jsonb_build_object('status', 'stale', 'data', newer) end;
    exception when others then
      -- Only what is about this one record. Anything else, such as taking too long, stops the whole call.
      if sqlstate !~ '^2[23]' and sqlstate not in ('P0001', '42501') then raise; end if;
      answers := answers || jsonb_build_object('status', 'rejected', 'code', sqlstate);
    end;
  end loop;
  return answers;
end $$;
revoke all on function public.within_put_wellness_many(text[]) from public, anon;
grant execute on function public.within_put_wellness_many(text[]) to authenticated;

commit;
