// Runs the real migrations in a real Postgres (PGlite) and tries to break the rules added for growth.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { PGlite } from '@electric-sql/pglite';

const read = name => readFileSync(new URL(`../server/database/migrations/${name}`, import.meta.url), 'utf8');
const baseline = read('20261229000100_baseline.sql'), scale = read('20261229132412_scale.sql'), limit = read('20261230190944_account_limit.sql'), turns = read('20261231093000_one_write_at_a_time.sql'), keys = read('20270101090000_ids_per_account.sql');
const tables = baseline.slice(baseline.indexOf('create or replace function public.within_activity_touch_updated_at'), baseline.indexOf('-- Diagnostics are kept for 30 days'));
const A = '00000000-0000-4000-8000-000000000001', B = '00000000-0000-4000-8000-000000000002', ID = '00000000-0000-4000-8000-0000000000f1';

async function setup() {
  const db = new PGlite();
  await db.exec(`create role anon; create role authenticated; create schema auth; create table auth.users (id uuid primary key);
    create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('test.uid', true), '')::uuid $$;
    grant usage on schema auth to authenticated; grant execute on function auth.uid() to authenticated; grant usage on schema public to anon, authenticated;
    insert into auth.users values ('${A}'), ('${B}');`);
  await db.exec(tables);
  await db.exec(scale);
  await db.exec(limit);
  // They write the functions of these tests again.
  await db.exec(turns);
  await db.exec(keys);
  const as = async (user, sql, params = []) => {
    await db.exec(`set test.uid = '${user ?? ''}'; set role ${user ? 'authenticated' : 'anon'};`);
    try { return (await db.query(sql, params)).rows; } finally { await db.exec('reset role;'); }
  };
  const activity = (owner, updatedAt, more = {}) => ({ id: ID, owner, status: 'completed', sport: 'run', pointCount: 0, deletedAt: null, updatedAt, ...more });
  const put = async (user, data, track = null) => (await as(user, 'select public.within_put_activity($1,$2,$3) r', [data.id, data, track && JSON.stringify(track)]))[0].r;
  const water = (owner, id, updatedAt, kind = 'water') => as(owner, 'select public.within_put_wellness($1,$2,$3)', [id, kind, { id, owner, kind, version: 1, updatedAt, deletedAt: null, data: {} }]);
  return { db, as, put, activity, water };
}
const run = (name, work) => test(name, async () => {
  const context = await setup();
  try { await work(context); } finally { await context.db.close(); }
});

run('the newest edit of a workout stays, and a deleted one only returns when restored', async ({ put, activity }) => {
  assert.equal((await put(A, activity(A, 100))).status, 'ok');
  assert.deepEqual(await put(A, activity(A, 50, { title: 'old' })), { status: 'stale', data: activity(A, 100) });
  assert.equal((await put(A, activity(A, 200, { deletedAt: 200 }))).status, 'ok');
  assert.equal((await put(A, activity(A, 300))).status, 'stale');
  assert.equal((await put(A, activity(A, 300, { restoredAt: 199 }))).status, 'stale');
  assert.equal((await put(A, activity(A, 300.5, { restoredAt: 201 }))).status, 'ok', 'dates with decimals too');
});
run('the route is asked for once and an edit without it never erases it', async ({ db, put, activity }) => {
  const track = [{ a: 1 }, { a: 2 }];
  assert.equal((await put(A, activity(A, 1, { pointCount: 2 }))).status, 'need_track');
  assert.equal((await put(A, activity(A, 1, { pointCount: 2 }), track)).status, 'ok');
  assert.equal((await put(A, activity(A, 2, { pointCount: 2, title: 'x' }))).status, 'ok');
  assert.deepEqual((await db.query('select track, data->>\'title\' t from public.within_activities')).rows, [{ track, t: 'x' }]);
  assert.equal((await put(A, activity(A, 3, { pointCount: 3 }))).status, 'need_track', 'it has points that the account does not');
  assert.equal((await put(A, activity(A, 4, { pointCount: 3, deletedAt: 4 }))).status, 'ok', 'nobody needs them to delete it');
});
run('one account cannot read or change what belongs to another', async ({ db, as, put, activity, water }) => {
  await put(A, activity(A, 1));
  await assert.rejects(put(B, activity(A, 9)), /Invalid/);
  assert.deepEqual(await put(B, activity(B, 9)), { status: 'ok' }, 'the same id is another workout in another account');
  assert.deepEqual((await db.query('select user_id, data from public.within_activities order by user_id')).rows, [{ user_id: A, data: activity(A, 1) }, { user_id: B, data: activity(B, 9) }]);
  const id = '00000000-0000-4000-8000-0000000000c1';
  await water(A, id, 1, 'cycle-day');
  await as(B, "select public.within_purge_wellness(array['cycle-day'], 999)");
  assert.equal((await db.query('select count(*)::int n from public.within_wellness')).rows[0].n, 1);
  assert.equal((await as(A, 'select * from public.within_wellness_purges')).length, 0);
  assert.equal((await as(B, 'select * from public.within_wellness_purges')).length, 1);
  await assert.rejects(as(B, `insert into public.within_wellness_purges values ('${A}','cycle-day',1)`), /permission denied/);
  for (const call of ["public.within_purge_wellness(array['cycle-day'], 1)", `public.within_put_activity('${ID}','{}')`, `public.within_put_wellness('${ID}','water','{}')`]) await assert.rejects(as(null, `select ${call}`), /permission denied/);
  for (const sql of ['truncate public.within_wellness', 'truncate public.within_activities', 'delete from public.within_activities', 'delete from public.within_activity_settings']) await assert.rejects(as(A, sql), /permission denied/);
});
run('records from before a purge are ignored, later ones are kept, other kinds cannot be purged', async ({ db, as, water }) => {
  const count = async () => (await db.query('select count(*)::int n from public.within_wellness')).rows[0].n;
  const id = '00000000-0000-4000-8000-0000000000c2';
  await water(A, id, 100, 'cycle-day');
  await as(A, "select public.within_purge_wellness(array['cycle-day','cycle-settings'], 500)");
  assert.equal(await count(), 0);
  await water(A, id, 500, 'cycle-day'); assert.equal(await count(), 0);
  await water(A, id, 501, 'cycle-day'); assert.equal(await count(), 1);
  await assert.rejects(as(A, "select public.within_purge_wellness(array['meal'], 1)"), /check constraint/);
  await as(A, "select public.within_purge_wellness(array['cycle-day'], 99999999999999)");
  const { at } = (await db.query("select at::float8 at from public.within_wellness_purges where kind='cycle-day'")).rows[0];
  assert.ok(at <= Date.now() + 1000, 'a clock in the future is held back');
  await as(A, "select public.within_purge_wellness(array['cycle-day'], 1)");
  assert.equal((await db.query("select at::float8 at from public.within_wellness_purges where kind='cycle-day'")).rows[0].at, at + 1, 'each one is new to the other phones');
});
run('diagnostics are limited per day without an error, and cannot be backdated', async ({ db, as }) => {
  const send = () => as(A, `insert into public.client_diagnostics(platform,events,created_at) values('ios','[{"event":"x","at":1}]','2000-01-01')`);
  for (let i = 0; i < 103; i++) await send();
  const { n, first } = (await db.query('select count(*)::int n, min(created_at) first from public.client_diagnostics')).rows[0];
  assert.equal(n, 100);
  assert.ok(new Date(first).getFullYear() > 2020);
});
run('a full account can still delete and correct, but not grow', async ({ db, as, water }) => {
  const id = '00000000-0000-4000-8000-0000000000c3';
  await water(A, id, 1);
  await db.exec(`alter table public.within_wellness disable trigger within_wellness_limit; alter table public.within_wellness alter column data set storage external;
    insert into public.within_wellness(id,user_id,kind,data) select g,'${A}','food',jsonb_build_object('id',g,'owner','${A}','kind','food','version',1,'updatedAt',1,'data',repeat('x',900000)) from (select gen_random_uuid() g from generate_series(1,57)) x;
    alter table public.within_wellness enable trigger within_wellness_limit;`);
  await assert.rejects(water(A, '00000000-0000-4000-8000-0000000000c4', 1), /limit reached/);
  await water(A, id, 2);
  await water(B, '00000000-0000-4000-8000-0000000000c5', 1);
  await as(A, "delete from public.within_wellness where kind='food'");
  await water(A, '00000000-0000-4000-8000-0000000000c4', 1);
});
run('the migration can run twice', async ({ db }) => { await db.exec(scale); await db.exec(turns); await db.exec(keys); });
run('text that compresses well cannot be swapped for text that does not to pass the limit', async ({ db, as }) => {
  await as(A, `insert into public.within_wellness(id,user_id,kind,data) select g,'${A}','food',jsonb_build_object('id',g,'owner','${A}','kind','food','version',1,'updatedAt',1,'data',repeat('x',896000)) from (select gen_random_uuid() g from generate_series(1,70)) x`);
  await assert.rejects(as(A, `update public.within_wellness set data = data || jsonb_build_object('data', (select string_agg(md5(random()::text), '') from generate_series(1,28000) where id is not null))`), /limit reached/);
  const { n } = (await db.query('select sum(pg_column_size(data))::int n from public.within_wellness')).rows[0];
  assert.ok(n < 55_000_000, `${n} bytes`);
});
