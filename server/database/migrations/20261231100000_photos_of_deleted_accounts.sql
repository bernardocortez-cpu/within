-- A session goes on for up to an hour after its account is deleted. Records already need the account to exist; a photo did
-- not, and one sent in that hour stayed for ever, without an owner.
begin;

create or replace function within_private.photo_allowed(p_name text) returns boolean
language sql stable security definer set search_path = '' as $$
  select p_name ~ ('^' || auth.uid()::text || '/avatar-[0-9]{1,16}\.(jpg|png|webp)$')
    and exists (select 1 from auth.users u where u.id = auth.uid())
    and (select count(*) < 10 from storage.objects o
      where o.bucket_id = 'horus-profile-photos' and (storage.foldername(o.name))[1] = auth.uid()::text)
$$;

commit;
