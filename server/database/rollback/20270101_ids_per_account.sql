-- Undoes 20270101090000_ids_per_account: the id of a record is again unique among everybody. Run it by hand, as the owner of
-- the database, and before 20261231_server.sql if that one is to be undone too. Nothing has to stop, and no record changes.
-- The limits per account stay as they are: they work with both, and before they told what they should not.
--
-- If two accounts have the same id by now, only one could keep it, so this fails ("Key (id)=... is duplicated") and changes
-- nothing. That only happens when someone sent the id of somebody else on purpose. To see them:
--   select id, kind, array_agg(user_id) from public.within_wellness group by id, kind having count(*) > 1;
-- The rightful one is the account that the id is made from (src/lib/stable-id.ts). Delete the other first.
begin;

set local lock_timeout = '5s';
alter table public.within_wellness drop constraint within_wellness_pkey, add constraint within_wellness_pkey primary key (id);
alter table public.within_activities drop constraint within_activities_pkey, add constraint within_activities_pkey primary key (id);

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

notify pgrst, 'reload schema';
delete from supabase_migrations.schema_migrations where version = '20270101090000';

commit;
