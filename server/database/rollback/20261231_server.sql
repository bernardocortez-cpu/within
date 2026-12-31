-- Undoes 20261231090000_api_role and 20261231093000_one_write_at_a_time: the database is again as it was before the Node
-- server. No table changes, so no record is touched. Stop the server first. Run it by hand, as the owner of the database.
-- Phones carry on without an update: the app goes back to Supabase's own API when the server is not there.
begin;

-- This one writes functions that need the keys from before 20270101090000: with the new ones, no record could be stored.
do $$ begin
  if exists (select 1 from supabase_migrations.schema_migrations where version = '20270101090000') then
    raise exception 'Run rollback/20270101_ids_per_account.sql first';
  end if;
end $$;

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

drop function if exists public.within_put_wellness_many(text[]);

do $$ begin
  if exists (select 1 from pg_roles where rolname = 'within_api') then
    revoke authenticated from within_api;
    drop role within_api;
  end if;
end $$;
delete from supabase_migrations.schema_migrations where version in ('20261231090000', '20261231093000');

commit;
