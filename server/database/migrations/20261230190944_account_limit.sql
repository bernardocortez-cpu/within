-- The space limit per account compared texts before compression, but added up compressed rows. Swapping compressible text
-- for random text of the same length went past it. Now both sides are measured as stored, one write at a time.
begin;

create or replace function public.within_account_limit()
returns trigger language plpgsql security definer set search_path = '' as $$
declare
  allowed bigint := case tg_table_name when 'within_activities' then 100000000 else 50000000 end;
  used bigint;
  before bigint;
  after bigint;
  small_edit boolean;
begin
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

  if tg_table_name = 'within_activities' then
    select coalesce(sum(pg_column_size(a.data) + pg_column_size(a.track)), 0) into used
      from public.within_activities a where a.user_id = new.user_id and a.id <> new.id;
  else
    select coalesce(sum(pg_column_size(w.data)), 0) into used
      from public.within_wellness w where w.user_id = new.user_id and w.id <> new.id;
  end if;
  -- A full account can still delete and correct things: small edits have a tenth more to spend.
  if small_edit then allowed := allowed + allowed / 10; end if;
  if used + after > allowed then
    raise exception 'Account storage limit reached' using errcode = 'P0001';
  end if;
  return new;
end $$;
revoke all on function public.within_account_limit() from public, anon, authenticated;

commit;
