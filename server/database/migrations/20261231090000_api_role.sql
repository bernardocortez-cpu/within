-- The role the Node server (server/) signs in with. By itself it can do nothing: for each request it becomes
-- `authenticated` and says who is asking, so row level security applies to the server as it does to the app.
-- Only adds a role: nothing that exists changes, and app versions that talk to Supabase directly keep working.
begin;

do $$ begin
  if not exists (select 1 from pg_roles where rolname = 'within_api') then create role within_api login noinherit; end if;
end $$;
grant authenticated to within_api with inherit false, set true;
alter role within_api set statement_timeout = '8s';
alter role within_api set idle_in_transaction_session_timeout = '30s';

comment on role within_api is 'Node server. Has no password until one is set by hand: npm run role-password';

commit;
