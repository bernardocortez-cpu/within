// Runs every migration in order in a real Postgres (PGlite), with the parts of Supabase they need, and tries to get past
// the limits as a signed in person with a modified client.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { PGlite } from '@electric-sql/pglite';

const folder = new URL('../server/database/migrations/', import.meta.url);
const migrations = readdirSync(folder).filter(name => name.endsWith('.sql')).sort().map(name => readFileSync(new URL(name, folder), 'utf8'));
const A = '00000000-0000-4000-8000-00000000000a', B = '00000000-0000-4000-8000-00000000000b';

// What Supabase gives a new project: roles, auth, storage, open default privileges and a stand-in for pg_cron.
const SUPABASE = `
  create role anon; create role authenticated; create role service_role;
  create schema auth; create schema storage; create schema cron;
  create table auth.users (id uuid primary key, email text, raw_user_meta_data jsonb);
  create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('test.uid', true), '')::uuid $$;
  create table storage.buckets (id text primary key, name text, public boolean, file_size_limit bigint, allowed_mime_types text[]);
  create table storage.objects (id uuid primary key default gen_random_uuid(), bucket_id text, name text, unique (bucket_id, name));
  alter table storage.objects enable row level security;
  create function storage.foldername(name text) returns text[] language sql immutable as $$ select (string_to_array(name, '/'))[1:array_length(string_to_array(name, '/'), 1) - 1] $$;
  create table cron.job (jobid bigint generated always as identity, jobname text, command text);
  create function cron.schedule(text, text, text) returns bigint language sql as $$ insert into cron.job (jobname, command) values ($1, $3) returning jobid $$;
  create function cron.unschedule(bigint) returns boolean language sql as $$ delete from cron.job where jobid = $1 returning true $$;
  grant usage on schema auth, storage, public to anon, authenticated;
  grant select, insert, update, delete on storage.objects to anon, authenticated;
  alter default privileges in schema public grant all on tables to anon, authenticated;
  alter default privileges in schema public grant execute on functions to anon, authenticated;
  insert into auth.users values ('${A}', 'a@example.com', '{}'), ('${B}', 'b@example.com', '{}');`;

const run = (name, work) => test(name, async () => {
  const db = new PGlite();
  try {
    await db.exec(SUPABASE);
    for (const sql of migrations) await db.exec(sql.replace('create extension if not exists pg_cron;', ''));
    const as = async (user, sql, params = []) => {
      await db.exec(`set test.uid = '${user ?? ''}'; set role ${user ? 'authenticated' : 'anon'};`);
      try { return (await db.query(sql, params)).rows; } finally { await db.exec('reset role;'); }
    };
    await work({ db, as });
  } finally { await db.close(); }
});
const upload = (as, user, name, bucket = 'horus-profile-photos') => as(user, 'insert into storage.objects (bucket_id, name) values ($1, $2)', [bucket, name]);

run('every migration applies to an empty project, and twice', async ({ db }) => {
  for (const sql of migrations) await db.exec(sql.replace('create extension if not exists pg_cron;', ''));
});
run('photos go in your own folder, with the name the app gives, and only a few', async ({ as }) => {
  for (const name of [`${B}/avatar-1.jpg`, `${A}/other.jpg`, `${A}/avatar-1.svg`, `${A}/avatar-1.jpg/x`, `${A}/avatar-.jpg`, `x/${A}/avatar-1.jpg`, `${A}/avatar-1.jpg\n`]) {
    await assert.rejects(upload(as, A, name), /row-level security/, name);
  }
  await assert.rejects(upload(as, A, `${A}/avatar-1.jpg`, 'another-bucket'), /row-level security/);
  await assert.rejects(upload(as, null, `${A}/avatar-1.jpg`), /row-level security|permission denied/);
  for (let i = 0; i < 10; i++) await upload(as, A, `${A}/avatar-${i}.jpg`);
  await assert.rejects(upload(as, A, `${A}/avatar-10.jpg`), /row-level security/);
  await upload(as, B, `${B}/avatar-1.webp`);
  assert.equal((await as(B, 'select name from storage.objects')).length, 1, 'nobody sees the photos of someone else');
  await as(B, 'delete from storage.objects');
  assert.equal((await as(A, 'select name from storage.objects')).length, 10);
  await as(A, 'delete from storage.objects where name = $1', [`${A}/avatar-0.jpg`]);
  await upload(as, A, `${A}/avatar-10.jpg`);
});
run('a session that outlives its account cannot leave a photo behind', async ({ db, as }) => {
  await db.query('delete from auth.users where id = $1', [A]);
  await assert.rejects(upload(as, A, `${A}/avatar-1.jpg`), /row-level security/);
  await upload(as, B, `${B}/avatar-1.jpg`);
});
run('a function or table added later is closed until someone opens it', async ({ db, as }) => {
  await db.exec("create function public.later() returns int language sql as 'select 1'; create table public.later_table (id int);");
  await assert.rejects(as(A, 'select public.later()'), /permission denied/);
  await assert.rejects(as(null, 'select public.later()'), /permission denied/);
  await assert.rejects(as(null, 'select * from public.later_table'), /permission denied/);
  await assert.rejects(as(A, 'truncate public.later_table'), /permission denied/);
  assert.equal((await db.query("select relrowsecurity r from pg_class where relname = 'later_table'")).rows[0].r, true);
});
run('only the functions the app calls are open, and none to people who are not signed in', async ({ db }) => {
  const { rows } = await db.query(`select p.proname, has_function_privilege('anon', p.oid, 'execute') as anon, has_function_privilege('authenticated', p.oid, 'execute') as signed
    from pg_proc p where p.pronamespace = 'public'::regnamespace order by 1`);
  assert.deepEqual(rows.filter(row => row.anon).map(row => row.proname), []);
  assert.deepEqual(rows.filter(row => row.signed).map(row => row.proname), ['within_purge_wellness', 'within_put_activity', 'within_put_wellness', 'within_put_wellness_many',
    'within_share_accept', 'within_share_end', 'within_share_invite', 'within_share_scopes', 'within_share_status', 'within_share_view']);
  const open = await db.query("select relname from pg_class where relnamespace = 'public'::regnamespace and relkind = 'r' and not relrowsecurity");
  assert.deepEqual(open.rows, []);
});
run('a workout must say whose it is', async ({ as }) => {
  const id = '00000000-0000-4000-8000-0000000000f1';
  const insert = data => as(A, 'insert into public.within_activities (id, user_id, data) values ($1, $2, $3)', [id, A, data]);
  await assert.rejects(insert({ status: 'completed', sport: 'run' }), /check constraint/);
  await assert.rejects(insert({ id, owner: A, sport: 'run' }), /check constraint/);
  await assert.rejects(insert({ id, owner: B, status: 'completed', sport: 'run' }), /check constraint/);
  await insert({ id, owner: A, status: 'completed', sport: 'run' });
});
