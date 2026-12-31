// Runs the sharing migration in a real Postgres (PGlite) and tries to break its rules.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { PGlite } from '@electric-sql/pglite';

const baseline = readFileSync(new URL('../server/database/migrations/20261229000100_baseline.sql', import.meta.url), 'utf8');
const sharing = baseline.slice(baseline.indexOf('create table if not exists public.within_cycle_invites'), baseline.lastIndexOf('commit;'));

const OWNER = '00000000-0000-4000-8000-000000000001';
const PARTNER = '00000000-0000-4000-8000-000000000002';
const OTHER = '00000000-0000-4000-8000-000000000003';

const day = (offset) => new Date(Date.now() - offset * 86_400_000).toISOString().slice(0, 10);

async function setup() {
  const db = new PGlite();
  // The parts of Supabase the migration relies on.
  await db.exec(`
    create role anon; create role authenticated;
    create schema auth;
    create table auth.users (id uuid primary key, email text, raw_user_meta_data jsonb);
    create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('test.uid', true), '')::uuid $$;
    grant usage on schema auth to authenticated; grant execute on function auth.uid() to authenticated;
    create table public.within_wellness (id uuid primary key default gen_random_uuid(), user_id uuid not null references auth.users(id) on delete cascade,
      kind text not null, data jsonb not null, deleted_at timestamptz);
    alter table public.within_wellness enable row level security;
    grant usage on schema public to authenticated, anon;
    insert into auth.users values ('${OWNER}', 'ana@example.com', '{"full_name":"Ana"}'), ('${PARTNER}', 'rui@example.com', '{}'), ('${OTHER}', 'x@example.com', null);
  `);
  await db.exec(sharing);
  const put = (kind, data) => db.query('insert into public.within_wellness(user_id,kind,data) values($1,$2,$3)', [OWNER, kind, { data }]);
  await put('cycle-settings', { enabled: true, consentAt: 1, cycleDays: 29, periodDays: null });
  await put('cycle-day', { date: day(3), flow: 'heavy', symptoms: ['cramps'], moods: ['sad'], pill: 'taken', sex: 'protected', acts: ['oral'], drive: 'high', ovulationTest: 'positive', note: 'SEGREDO', discharge: 'creamy' });
  await put('cycle-day', { date: day(90), flow: 'spotting', symptoms: ['acne'], note: 'SEGREDO' });
  await put('cycle-day', { date: day(100), flow: 'medium', symptoms: ['acne'], note: '' });
  await put('cycle-day', { date: day(500), flow: 'medium', symptoms: [], note: '' });

  /** Calls a function as a signed in person, with the same role the app uses. */
  const as = async (user, sql, params = []) => {
    await db.exec(`set test.uid = '${user ?? ''}'; set role ${user ? 'authenticated' : 'anon'};`);
    try { return (await db.query(sql, params)).rows; }
    finally { await db.exec('reset role;'); }
  };
  const call = async (user, fn, ...args) => (await as(user, `select public.${fn}(${args.map((_, i) => `$${i + 1}`).join(',')}) as r`, args))[0].r;
  return { db, as, call };
}

const run = (name, work) => test(name, async () => {
  const context = await setup();
  try { await work(context); } finally { await context.db.close(); }
});

const invite = (call, scopes = [false, false, false, false]) => call(OWNER, 'within_share_invite', ...scopes);

run('nobody touches the tables or the records directly', async ({ as, call }) => {
  await invite(call);
  for (const table of ['within_cycle_invites', 'within_cycle_shares', 'within_cycle_code_attempts']) {
    await assert.rejects(as(PARTNER, `select * from public.${table}`), /permission denied/);
  }
  await assert.rejects(as(PARTNER, `insert into public.within_cycle_shares(owner,partner) values('${OWNER}','${PARTNER}')`), /permission denied/);
  await assert.rejects(as(PARTNER, 'select * from public.within_wellness'), /permission denied/);
  await assert.rejects(as(PARTNER, `select public.within_share_name('${OWNER}')`), /permission denied/);
});
run('without an account no function runs', async ({ call }) => {
  await assert.rejects(call(null, 'within_share_view'), /permission denied/);
  await assert.rejects(call(null, 'within_share_accept', 'AAAAAAAAAA'), /permission denied/);
});
run('the code is kept only as a hash, and works once', async ({ db, call }) => {
  const made = await invite(call);
  assert.match(made.code, /^[A-HJ-NP-Z2-9]{10}$/);
  const stored = (await db.query('select * from public.within_cycle_invites')).rows[0];
  assert.ok(!JSON.stringify(stored).includes(made.code));
  const typed = `${made.code.slice(0, 5).toLowerCase()}-${made.code.slice(5)} `;
  assert.equal((await call(PARTNER, 'within_share_accept', typed)).status, 'ok');
  assert.equal((await call(OTHER, 'within_share_accept', made.code)).status, 'invalid');
  assert.equal(await call(OTHER, 'within_share_view'), null);
});
run('an expired code is refused', async ({ db, call }) => {
  const { code } = await invite(call);
  await db.exec(`update public.within_cycle_invites set expires_at = now() - interval '1 second'`);
  assert.equal((await call(PARTNER, 'within_share_accept', code)).status, 'invalid');
});
run('a new code cancels the one before', async ({ call }) => {
  const first = await invite(call), second = await invite(call);
  assert.equal((await call(PARTNER, 'within_share_accept', first.code)).status, 'invalid');
  assert.equal((await call(PARTNER, 'within_share_accept', second.code)).status, 'ok');
});
run('five wrong codes block the account, even with the right one, for an hour', async ({ db, call }) => {
  const { code } = await invite(call);
  for (let i = 0; i < 5; i++) assert.equal((await call(PARTNER, 'within_share_accept', 'ZZZZZZZZZZ')).status, 'invalid');
  assert.equal((await call(PARTNER, 'within_share_accept', code)).status, 'too_many');
  await db.exec(`update public.within_cycle_code_attempts set window_start = now() - interval '2 hours'`);
  assert.equal((await call(PARTNER, 'within_share_accept', code)).status, 'ok');
});
run('own code, second partner and cycle off are refused', async ({ db, call }) => {
  const { code } = await invite(call);
  assert.equal((await call(OWNER, 'within_share_accept', code)).status, 'own_code');
  assert.equal((await call(PARTNER, 'within_share_accept', code)).status, 'ok');
  assert.equal((await invite(call)).status, 'already_shared');
  assert.equal((await call(OTHER, 'within_share_invite', false, false, false, false)).status, 'cycle_off');
});
run('by default only period dates are seen, never notes', async ({ call }) => {
  const { code } = await invite(call);
  await call(PARTNER, 'within_share_accept', code);
  const view = await call(PARTNER, 'within_share_view');
  assert.equal(view.name, 'Ana');
  assert.equal(view.cycleDays, 29);
  assert.deepEqual(view.days, [{ date: day(100), bleeding: true }, { date: day(3), bleeding: true }]);
  assert.ok(!JSON.stringify(view).includes('SEGREDO'));
});
run('each scope adds only its own fields, recent days only, and can be turned off again', async ({ call }) => {
  const { code } = await invite(call);
  await call(PARTNER, 'within_share_accept', code);
  const recent = async () => (await call(PARTNER, 'within_share_view')).days.find(d => d.date === day(3));
  await call(OWNER, 'within_share_scopes', true, false, false, false);
  assert.deepEqual(await recent(), { date: day(3), bleeding: true, ovulationTest: 'positive' });
  await call(OWNER, 'within_share_scopes', false, true, false, false);
  assert.deepEqual(await recent(), { date: day(3), bleeding: true, symptoms: ['cramps'], moods: ['sad'] });
  await call(OWNER, 'within_share_scopes', false, false, true, false);
  assert.deepEqual(await recent(), { date: day(3), bleeding: true, pill: 'taken' });
  await call(OWNER, 'within_share_scopes', false, false, false, true);
  assert.deepEqual(await recent(), { date: day(3), bleeding: true, sex: 'protected', acts: ['oral'], drive: 'high' });
  await call(OWNER, 'within_share_scopes', true, true, true, true);
  const all = await call(PARTNER, 'within_share_view');
  assert.ok(!JSON.stringify(all).includes('SEGREDO') && !JSON.stringify(all).includes('creamy'));
  // The spotting day 90 days ago has nothing that may be shown.
  assert.equal(all.days.some(d => d.date === day(90)), false);
});
run('the partner cannot change what is shared', async ({ call }) => {
  const { code } = await invite(call);
  await call(PARTNER, 'within_share_accept', code);
  await call(PARTNER, 'within_share_scopes', true, true, true, true);
  assert.equal((await call(PARTNER, 'within_share_view')).sex, false);
});
run('either side ends it at once', async ({ call }) => {
  for (const [who, role] of [[OWNER, 'owner'], [PARTNER, 'partner']]) {
    const { code } = await invite(call);
    assert.equal((await call(PARTNER, 'within_share_accept', code)).status, 'ok');
    await call(who, 'within_share_end', role);
    assert.equal(await call(PARTNER, 'within_share_view'), null);
  }
});
run('someone else ending "their" share does not end another', async ({ call }) => {
  const { code } = await invite(call);
  await call(PARTNER, 'within_share_accept', code);
  await call(OTHER, 'within_share_end', 'owner');
  await call(OTHER, 'within_share_end', 'partner');
  assert.ok(await call(PARTNER, 'within_share_view'));
});
run('turning the cycle off, deleting its data or the account removes the share', async ({ db, call }) => {
  const share = async () => { const { code } = await invite(call); assert.equal((await call(PARTNER, 'within_share_accept', code)).status, 'ok'); };
  const count = async () => Number((await db.query('select count(*) n from public.within_cycle_shares')).rows[0].n);
  await share();
  await db.exec(`update public.within_wellness set data = jsonb_set(data, '{data,enabled}', 'false') where kind = 'cycle-settings'`);
  assert.equal(await count(), 0);
  await db.exec(`update public.within_wellness set data = jsonb_set(data, '{data,enabled}', 'true') where kind = 'cycle-settings'`);
  await share();
  await db.exec(`delete from public.within_wellness where kind = 'cycle-settings'`);
  assert.equal(await count(), 0);
  await db.query(`insert into public.within_wellness(user_id,kind,data) values($1,'cycle-settings','{"data":{"enabled":true}}')`, [OWNER]);
  await share();
  await db.query('delete from auth.users where id = $1', [OWNER]);
  assert.equal(await count(), 0);
});
run('the migration can run twice', async ({ db }) => {
  await db.exec(sharing);
});
