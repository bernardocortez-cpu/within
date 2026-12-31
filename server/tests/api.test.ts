import assert from 'node:assert/strict';
import { randomBytes } from 'node:crypto';
import { connect } from 'node:net';
import { after, before, beforeEach, test } from 'node:test';
import { generateKeyPair, SignJWT } from 'jose';
import { A, B, record, startStack, token, uuid, workout, type Stack } from './stack.ts';

let stack: Stack;
const lines: string[] = [];
before(async () => { stack = await startStack({ logger: { level: 'info', stream: { write: (line: string) => { lines.push(line); } } } }); });
after(async () => { await stack?.stop(); });
beforeEach(async () => { await stack.clear(); });
const send = async (user: string, ...documents: unknown[]) => (await stack.call(user, 'POST', '/v1/wellness', { documents })).body.results;

test('an upload does not wait for memory that it holds itself', async () => {
  const small = await startStack({ limits: { memory: 1_000_000, patienceMs: 2000 } });
  try {
    await small.admin.query('insert into public.within_wellness (id, user_id, kind, data) values ($1, $2, $3, $4)', [uuid(1), A, 'water', record(A, uuid(1), 2, 'water', 'x'.repeat(400_000))]);
    const answer = await small.call(A, 'POST', '/v1/wellness', { documents: [record(A, uuid(1), 1, 'water', 'y'.repeat(400_000))] });
    assert.equal(answer.status, 200);
    assert.equal(answer.body.results[0].status, 'stale');
    // But the newer version that comes back to a small upload needs memory of its own, here taken by another phone of this person.
    const sending = connect(Number(new URL(small.url).port), '127.0.0.1').on('error', () => undefined);
    sending.write(`POST /v1/wellness HTTP/1.1\r\nhost: test\r\nauthorization: Bearer ${await token(A)}\r\ncontent-type: application/json\r\ncontent-length: 300000\r\n\r\n{`);
    await new Promise(resolve => setTimeout(resolve, 200));
    const old = () => small.call(A, 'POST', '/v1/wellness', { documents: [record(A, uuid(1), 1)] });
    assert.equal((await old()).status, 429);
    sending.destroy();
    assert.equal((await old()).body.results[0].status, 'stale');
  } finally { await small.stop(); }
});

test('nothing answers without a valid session', async () => {
  const other = await generateKeyPair('ES256');
  const now = Math.floor(Date.now() / 1000);
  const unsigned = `${Buffer.from('{"alg":"none"}').toString('base64url')}.${Buffer.from(JSON.stringify({ sub: A, role: 'authenticated', aud: 'authenticated', exp: now + 99 })).toString('base64url')}.`;
  const shared = await new SignJWT({ sub: A, role: 'authenticated', aud: 'authenticated', iss: 'https://auth.test/auth/v1', exp: now + 99 }).setProtectedHeader({ alg: 'HS256', kid: 'test' }).sign(new TextEncoder().encode('x'.repeat(40)));
  const bad = {
    missing: '', 'not a token': 'Bearer x', unsigned: `Bearer ${unsigned}`, 'shared secret': `Bearer ${shared}`,
    'another key': `Bearer ${await token(A, {}, other.privateKey)}`,
    expired: `Bearer ${await token(A, { exp: now - 60 })}`,
    'another project': `Bearer ${await token(A, { iss: 'https://other.test/auth/v1' })}`,
    'another audience': `Bearer ${await token(A, { aud: 'other' })}`,
    'signed out visitor': `Bearer ${await token(A, { role: 'anon' })}`,
    'service role': `Bearer ${await token(A, { role: 'service_role' })}`,
    'no person': `Bearer ${await token("x'; drop table public.within_wellness; --")}`,
  };
  const routes: [string, string][] = [['GET', '/v1/wellness/changes'], ['POST', '/v1/wellness'], ['GET', '/v1/wellness/purges'], ['POST', '/v1/wellness/purges'], ['GET', '/v1/activities/changes'],
    ['PUT', `/v1/activities/${uuid(1)}`], ['GET', `/v1/activities/${uuid(1)}/track`], ['GET', '/v1/activity-settings'], ['PUT', '/v1/activity-settings'], ['GET', '/v1/cycle-share'],
    ['GET', '/v1/cycle-share/view'], ['POST', '/v1/cycle-share/invite'], ['POST', '/v1/cycle-share/accept'], ['PUT', '/v1/cycle-share/scopes'], ['DELETE', '/v1/cycle-share/owner'], ['POST', '/v1/diagnostics'], ['POST', '/v1/account/deletion']];
  for (const [method, path] of routes) assert.equal((await stack.call(null, method, path)).status, 401, `${method} ${path}`);
  for (const [name, authorization] of Object.entries(bad)) assert.equal((await stack.call(null, 'GET', '/v1/wellness/changes', undefined, { authorization })).status, 401, name);
  assert.equal((await stack.call(null, 'GET', '/v1/wellness/changes', undefined, { authorization: `Bearer ${await token(A, { exp: now - 10 })}` })).status, 200, 'the clocks of Auth and of the server are never quite the same');
  assert.equal((await stack.call(null, 'GET', '/v1/nothing')).status, 404);
  assert.equal((await stack.call(null, 'GET', '/health/ready')).status, 200);
});

test('the newest edit stays, and the phone that lost gets it back in the same answer', async () => {
  assert.deepEqual(await send(A, record(A, uuid(1), 100, 'water', { ml: 1 })), [{ status: 'ok' }]);
  assert.deepEqual(await send(A, record(A, uuid(1), 100, 'water', { ml: 2 })), [{ status: 'ok' }], 'the same moment: the last to arrive');
  assert.deepEqual(await send(A, record(A, uuid(1), 50, 'water', { ml: 3 })), [{ status: 'stale', data: record(A, uuid(1), 100, 'water', { ml: 2 }) }]);
  assert.deepEqual(await send(A, record(A, uuid(1), 100.5, 'water', { ml: 4 }, 100.5)), [{ status: 'ok' }]);
  const { rows } = await stack.admin.query('select data, deleted_at is not null as gone from public.within_wellness');
  assert.deepEqual(rows, [{ data: record(A, uuid(1), 100.5, 'water', { ml: 4 }, 100.5), gone: true }]);
});

test('a refused record does not hold back the others, and what was sent is stored exactly', async () => {
  const odd = { text: 'ã 👩‍🚀 "\\ \u2028', zero: 0, big: 9007199254740991, small: 1e-7, list: [null, true, { a: [] }], '': 1, constructor: { prototype: 1 } };
  const results = await send(A,
    record(A, uuid(1), 1, 'food', odd),
    record(B, uuid(2), 1),                       // somebody else's
    record(A, 'not-an-id', 1),
    record(A, uuid(3), 1, 'unknown-kind'),
    { ...record(A, uuid(4), 1), version: 2 },
    { ...record(A, uuid(5), 1), updatedAt: 'x' },
    null, 7, [], 'text',
    record(A, uuid(6), 1, 'food', { text: '\u0000' }),
    record(A, uuid(7), 1, 'food', { text: 'x'.repeat(1_000_001) }),
    record(A, uuid(8), 1, 'meal'));
  assert.deepEqual(results.map((item: any) => item.code ?? item.status), ['ok', '42501', '22P02', '23514', '23514', '42501', '42501', '42501', '42501', '42501', '22P05', '23514', 'ok']);
  const { body } = await stack.call(A, 'GET', '/v1/wellness/changes');
  assert.deepEqual(body.rows.map((row: any) => row.id), [uuid(1), uuid(8)]);
  assert.deepEqual(body.rows[0].data.data, odd);
});

test('one account never reaches another', async () => {
  await send(A, record(A, uuid(1), 1), record(A, uuid(2), 1, 'cycle-day'));
  await stack.call(A, 'PUT', `/v1/activities/${uuid(1)}`, { data: workout(A, uuid(1), 1, { pointCount: 1 }), track: [{ secret: 1 }] });
  await stack.call(A, 'PUT', '/v1/activity-settings', { goal: 10, weight: 60, time_h: null, energy_kcal: null });
  await stack.call(A, 'POST', '/v1/wellness/purges', { kinds: ['cycle-settings'], at: 5 });
  assert.deepEqual((await stack.call(B, 'GET', '/v1/wellness/changes')).body, { rows: [], more: false });
  assert.deepEqual((await stack.call(B, 'GET', '/v1/activities/changes')).body, { rows: [], more: false });
  assert.deepEqual((await stack.call(B, 'GET', '/v1/activity-settings')).body, { settings: null });
  assert.deepEqual((await stack.call(B, 'GET', '/v1/wellness/purges')).body, { purges: [] });
  assert.equal((await stack.call(B, 'GET', `/v1/activities/${uuid(1)}/track`)).status, 404);
  // The same id with my name on it is a record of mine, and theirs is untouched (accounts.test.ts has the rest).
  assert.deepEqual(await send(B, record(B, uuid(1), 99)), [{ status: 'ok' }]);
  assert.equal((await stack.call(B, 'PUT', `/v1/activities/${uuid(3)}`, { data: workout(A, uuid(3), 99), track: [] })).status, 403);
  await stack.call(B, 'POST', '/v1/wellness/purges', { kinds: ['cycle-day'], at: 1e15 });
  assert.equal((await stack.call(A, 'GET', '/v1/wellness/changes')).body.rows.length, 2);
  assert.deepEqual((await stack.admin.query('select data->>\'updatedAt\' as at from public.within_activities')).rows, [{ at: '1' }]);
});

test('the role of the server can do nothing by itself', async () => {
  const { rows } = await stack.admin.query("select rolsuper, rolbypassrls, rolinherit, rolcreaterole, rolcreatedb from pg_roles where rolname = 'within_api'");
  assert.deepEqual(rows, [{ rolsuper: false, rolbypassrls: false, rolinherit: false, rolcreaterole: false, rolcreatedb: false }]);
  const tables = ['public.within_wellness', 'public.within_activities', 'public.within_cycle_shares', 'public.client_diagnostics', 'auth.users'];
  for (const table of tables) assert.equal((await stack.admin.query("select has_table_privilege('within_api', $1, 'select') as can", [table])).rows[0].can, false, table);
  const groups = (await stack.admin.query("select r.rolname from pg_auth_members m join pg_roles r on r.oid = m.roleid join pg_roles u on u.oid = m.member where u.rolname = 'within_api'")).rows;
  assert.deepEqual(groups, [{ rolname: 'authenticated' }]);
});

test('downloads page by page without skipping rows written in the same instant', async () => {
  const at = '2026-12-30T10:00:00.123456+00:00';
  await stack.admin.query(`insert into public.within_wellness (id, user_id, kind, data, updated_at)
    select id, '${A}', 'water', jsonb_build_object('id', id, 'owner', '${A}', 'kind', 'water', 'version', 1, 'updatedAt', n), '${at}'::timestamptz + (n / 250) * interval '1 microsecond'
    from (select n, ('00000000-0000-4000-9000-' || lpad(n::text, 12, '0'))::uuid as id from generate_series(1, 450) n) x`);
  const seen: string[] = [];
  let path = '/v1/wellness/changes', pages = 0;
  for (;;) {
    const { body } = await stack.call(A, 'GET', path);
    seen.push(...body.rows.map((row: any) => row.id));
    pages++;
    if (!body.more) break;
    const last = body.rows.at(-1);
    path = `/v1/wellness/changes?afterAt=${encodeURIComponent(last.updated_at)}&afterId=${last.id}`;
  }
  assert.equal(pages, 3);
  assert.deepEqual(seen, Array.from({ length: 450 }, (_, i) => uuid(i + 1)));
  const since = await stack.call(A, 'GET', `/v1/wellness/changes?since=${encodeURIComponent('2026-12-30T10:00:00.123457+00:00')}`);
  assert.equal(since.body.rows.length, 200);
  assert.equal(since.body.rows[0].updated_at, '2026-12-30T10:00:00.123457+00:00', 'microseconds survive');
  assert.equal(since.body.rows[0].id, uuid(250));
  for (const query of ['since=yesterday', "since=2026-12-30T10:00:00Z'--", 'afterId=1', 'since=2026-13-45T99:99:99Z']) assert.equal((await stack.call(A, 'GET', `/v1/wellness/changes?${query}`)).status, 400, query);
});

test('a page of large records ends early and says there is more', async () => {
  for (let i = 1; i <= 3; i++) await send(A, ...Array.from({ length: 6 }, (_, n) => record(A, uuid(i * 10 + n), 1, 'food', { text: 'x'.repeat(990_000) })));
  const { body } = await stack.call(A, 'GET', '/v1/wellness/changes');
  assert.equal(body.more, true);
  assert.equal(body.rows.length, 8);
});

test('the space of an account ends at the same byte, however many records come together', async () => {
  const big = (n: number, letters: number) => record(A, uuid(7000 + n), 1, 'meal', randomBytes(letters / 2).toString('hex'));
  // 49 MB: there is room for one more of 900 KB, and not for two.
  for (let n = 0; n < 50; n++) await stack.admin.query("insert into public.within_wellness (id, user_id, kind, data) values ($1, $2, 'meal', $3)", [uuid(7000 + n), A, big(n, 980_000)]);
  const send = async (documents: unknown[]) => (await stack.call(A, 'POST', '/v1/wellness', { documents })).body.results.map((result: { status: string; code?: string }) => result.code ?? result.status);
  assert.deepEqual(await send([big(100, 900_000), big(101, 900_000), big(102, 1000)]), ['ok', 'P0001', 'ok'], 'what was refused takes no space');
  // Making one smaller gives its space to the next one, in the same request.
  assert.deepEqual(await send([big(103, 900_000), { ...big(0, 1000), updatedAt: 2 }, big(104, 900_000), big(105, 900_000)]), ['P0001', 'ok', 'ok', 'P0001']);
  const { rows: [{ size }] } = await stack.admin.query('select sum(pg_column_size(data))::int as size from public.within_wellness where user_id = $1', [A]);
  assert.ok(size <= 50_000_000, String(size));
  await stack.clear();
});

test('a workout: the route once, the newest edit, and deleted unless restored', async () => {
  const path = `/v1/activities/${uuid(1)}`, put = async (data: unknown, track: unknown = null) => (await stack.call(A, 'PUT', path, { data, track })).body;
  assert.deepEqual(await put(workout(A, uuid(1), 1, { pointCount: 2 })), { status: 'need_track' });
  assert.deepEqual(await put(workout(A, uuid(1), 1, { pointCount: 2 }), [{ a: 1.5 }, { a: 2 }]), { status: 'ok' });
  assert.deepEqual(await put(workout(A, uuid(1), 2, { pointCount: 2, title: 'x' })), { status: 'ok' });
  assert.deepEqual((await stack.call(A, 'GET', `${path}/track`)).body, { track: [{ a: 1.5 }, { a: 2 }] });
  assert.deepEqual(await put(workout(A, uuid(1), 1, { pointCount: 2 })), { status: 'stale', data: workout(A, uuid(1), 2, { pointCount: 2, title: 'x' }) });
  assert.deepEqual(await put(workout(A, uuid(1), 3, { pointCount: 2, deletedAt: 3 })), { status: 'ok' });
  assert.equal((await put(workout(A, uuid(1), 9, { pointCount: 2 }))).status, 'stale');
  assert.equal((await put(workout(A, uuid(1), 9, { pointCount: 2, restoredAt: 8 }))).status, 'ok');
  assert.equal((await stack.call(A, 'PUT', path, { data: workout(A, uuid(1), 10, { sport: 'swim' }), track: null })).body.code, '23514');
});

test('goals: stored whole, and removed with null', async () => {
  const goals = { goal: 42.5, weight: 70.25, time_h: 3, energy_kcal: null };
  assert.equal((await stack.call(A, 'PUT', '/v1/activity-settings', goals)).status, 204);
  assert.equal((await stack.call(A, 'PUT', '/v1/activity-settings', { ...goals, goal: null })).status, 204);
  const { settings } = (await stack.call(A, 'GET', '/v1/activity-settings')).body;
  assert.match(settings.updated_at, /^\d{4}-\d\d-\d\dT[\d:]+(\.\d+)?\+00:00$/);
  assert.deepEqual({ ...settings, updated_at: 0 }, { user_id: A, ...goals, goal: null, updated_at: 0 });
  assert.equal((await stack.call(A, 'PUT', '/v1/activity-settings', { ...goals, weight: 1 })).body.code, '23514');
  assert.equal((await stack.call(A, 'PUT', '/v1/activity-settings', { ...goals, weight: '70' })).status, 400, 'nothing is converted');
});

test('deleting a kind for good reaches the other phones and blocks late uploads', async () => {
  await send(A, record(A, uuid(1), 10, 'cycle-day'), record(A, uuid(2), 10, 'water'));
  assert.equal((await stack.call(A, 'POST', '/v1/wellness/purges', { kinds: ['cycle-day', 'cycle-settings'], at: 20 })).status, 204);
  assert.deepEqual((await stack.call(A, 'GET', '/v1/wellness/purges')).body.purges.sort((x: any, y: any) => x.kind < y.kind ? -1 : 1), [{ kind: 'cycle-day', at: 20 }, { kind: 'cycle-settings', at: 20 }]);
  assert.deepEqual(await send(A, record(A, uuid(3), 15, 'cycle-day'), record(A, uuid(4), 21, 'cycle-day')), [{ status: 'ok' }, { status: 'ok' }]);
  assert.deepEqual((await stack.call(A, 'GET', '/v1/wellness/changes')).body.rows.map((row: any) => row.id).sort(), [uuid(2), uuid(4)]);
});

test('sharing the cycle, from the code to the end', async () => {
  const on = record(A, uuid(1), 1, 'cycle-settings', { enabled: true, cycleDays: 28 });
  const all = { fertile: true, symptoms: true, pill: false, sex: false };
  assert.deepEqual((await stack.call(A, 'POST', '/v1/cycle-share/invite', all)).body, { status: 'cycle_off' });
  const today = new Date().toISOString().slice(0, 10);
  await send(A, on, record(A, uuid(2), 1, 'cycle-day', { date: today, flow: 'heavy', symptoms: ['cramps'], pill: 'taken', sex: 'protected', note: 'private' }));
  assert.deepEqual((await stack.call(A, 'GET', '/v1/cycle-share')).body, { share: { asOwner: null, asPartner: null } });
  assert.deepEqual((await stack.call(B, 'GET', '/v1/cycle-share/view')).body, { view: null });
  const invite = (await stack.call(A, 'POST', '/v1/cycle-share/invite', all)).body;
  assert.equal(invite.status, 'ok');
  assert.match(invite.code, /^[A-Z2-9]{10}$/);
  assert.deepEqual((await stack.call(A, 'POST', '/v1/cycle-share/accept', { code: invite.code })).body, { status: 'own_code' });
  for (let i = 0; i < 4; i++) assert.deepEqual((await stack.call(B, 'POST', '/v1/cycle-share/accept', { code: 'WRONG' })).body, { status: 'invalid' });
  assert.deepEqual((await stack.call(B, 'POST', '/v1/cycle-share/accept', { code: ` ${invite.code.toLowerCase()} ` })).body, { status: 'ok' });
  const { view } = (await stack.call(B, 'GET', '/v1/cycle-share/view')).body;
  assert.deepEqual(view.days, [{ date: today, bleeding: true, symptoms: ['cramps'] }]);
  assert.equal(view.name, 'Ana');
  assert.equal((await stack.call(A, 'PUT', '/v1/cycle-share/scopes', { ...all, symptoms: false })).status, 204);
  assert.deepEqual((await stack.call(B, 'GET', '/v1/cycle-share/view')).body.view.days, [{ date: today, bleeding: true }]);
  assert.equal((await stack.call(A, 'DELETE', '/v1/cycle-share/anyone')).status, 400);
  assert.equal((await stack.call(B, 'DELETE', '/v1/cycle-share/partner')).status, 204);
  assert.deepEqual((await stack.call(B, 'GET', '/v1/cycle-share/view')).body, { view: null });
  for (let i = 0; i < 5; i++) await stack.call(B, 'POST', '/v1/cycle-share/accept', { code: 'WRONG' });
  assert.deepEqual((await stack.call(B, 'POST', '/v1/cycle-share/accept', { code: 'WRONG' })).body, { status: 'too_many' });
});

test('sharing: a choice made while the code is being entered counts, wrong codes add up, and a name has an end', async () => {
  const none = { fertile: false, symptoms: false, pill: false, sex: false }, all = { fertile: true, symptoms: true, pill: true, sex: true };
  await send(A, record(A, uuid(2), 1, 'cycle-settings', { enabled: true }));
  for (let i = 0; i < 4; i++) assert.equal((await stack.call(B, 'POST', '/v1/cycle-share/accept', { code: `WRONG${i}` })).body.status, 'invalid');
  const { code } = (await stack.call(A, 'POST', '/v1/cycle-share/invite', all)).body;
  const partner = await stack.admin.connect();
  await partner.query('begin'); await partner.query(`set local request.jwt.claims = '{"sub":"${B}"}'`);
  await partner.query('select public.within_share_accept($1)', [code]);
  const off = stack.call(A, 'PUT', '/v1/cycle-share/scopes', none);
  await new Promise(resolve => setTimeout(resolve, 200));
  await partner.query('commit'); partner.release();
  assert.equal((await off).status, 204);
  const { view } = (await stack.call(B, 'GET', '/v1/cycle-share/view')).body;
  assert.deepEqual([view.fertile, view.symptoms, view.pill, view.sex], [false, false, false, false]);
  await stack.admin.query("update auth.users set raw_user_meta_data = jsonb_build_object('full_name', repeat('x', 1000000)) where id = $1", [B]);
  assert.equal((await stack.call(A, 'GET', '/v1/cycle-share')).body.share.asOwner.name.length, 200);
  await stack.admin.query("update auth.users set raw_user_meta_data = '{}' where id = $1", [B]);
  await stack.call(B, 'DELETE', '/v1/cycle-share/partner');
  assert.deepEqual([(await stack.call(B, 'POST', '/v1/cycle-share/accept', { code: 'WRONG4' })).body.status, (await stack.call(B, 'POST', '/v1/cycle-share/accept', { code: 'WRONG5' })).body.status], ['invalid', 'too_many']);
});

test('photos: ten at most when they arrive together, and none after the account', async () => {
  // As Storage writes them when an upload ends: past the policies, one connection each.
  const store = (user: string, n: number) => stack.admin.query('insert into storage.objects (bucket_id, name) values ($1, $2)', ['horus-profile-photos', `${user}/avatar-${n}.png`]).then(() => true, () => false);
  const stored = await Promise.all(Array.from({ length: 30 }, (_, n) => store(A, n)));
  assert.equal(stored.filter(Boolean).length, 10);
  const gone = '00000000-0000-4000-8000-0000000000dd';
  await stack.admin.query('insert into auth.users (id) values ($1)', [gone]);
  assert.equal(await store(gone, 1), true);
  const deletion = await stack.admin.connect();
  await deletion.query('begin'); await deletion.query('delete from auth.users where id = $1', [gone]);
  const late = store(gone, 2);
  await new Promise(resolve => setTimeout(resolve, 100));
  await deletion.query('commit'); deletion.release();
  assert.equal(await late, false);
  await stack.admin.query('delete from storage.objects');
});

test('the log of Auth does not keep names', async () => {
  const { rows: [{ command }] } = await stack.admin.query("select command from cron.job where jobname = 'auth_log_retention'");
  await stack.admin.query("create table auth.audit_log_entries (id int, created_at timestamptz); insert into auth.audit_log_entries values (1, now() - interval '8 days'), (2, now())");
  await stack.admin.query(command);
  assert.deepEqual((await stack.admin.query('select id from auth.audit_log_entries')).rows, [{ id: 2 }]);
  await stack.admin.query('drop table auth.audit_log_entries');
});

test('diagnostics can be sent and never read', async () => {
  const batch = { platform: 'ios', app_version: '1.0', app_build: null, os_version: '26.1', events: [{ event: 'x', at: 1 }] };
  assert.equal((await stack.call(A, 'POST', '/v1/diagnostics', batch)).status, 204);
  assert.equal((await stack.call(A, 'POST', '/v1/diagnostics', { ...batch, platform: 'web' })).body.code, '23514');
  assert.equal((await stack.call(A, 'GET', '/v1/diagnostics')).status, 404);
  assert.deepEqual((await stack.admin.query('select user_id, events from public.client_diagnostics')).rows, [{ user_id: A, events: batch.events }]);
});

test('two phones at once never lose the newest edit', async () => {
  await Promise.all(Array.from({ length: 60 }, (_, i) => send(A, record(A, uuid(1), ((i * 37) % 60) + 1, 'water', { n: ((i * 37) % 60) + 1 }))));
  assert.deepEqual((await stack.admin.query("select data->'data'->>'n' as n from public.within_wellness")).rows, [{ n: '60' }]);
  const answers = await Promise.all(Array.from({ length: 40 }, (_, i) => stack.call(A, 'PUT', `/v1/activities/${uuid(9)}`, { data: workout(A, uuid(9), ((i * 7) % 40) + 1), track: [] })));
  assert.deepEqual([...new Set(answers.map(answer => answer.status))], [200], 'none is refused for arriving at the same time');
  assert.deepEqual((await stack.admin.query("select data->>'updatedAt' as n from public.within_activities")).rows, [{ n: '40' }]);
});

test('two phones sending the same records in opposite order take turns', async () => {
  const ids = Array.from({ length: 40 }, (_, i) => uuid(i + 1));
  const started = Date.now();
  const answers = await Promise.all(Array.from({ length: 12 }, (_, n) => send(A, ...(n % 2 ? ids : [...ids].reverse()).map(id => record(A, id, n + 1, 'water', { n })))));
  assert.ok(answers.flat().every((item: any) => item.status === 'ok' || item.status === 'stale'));
  assert.ok(Date.now() - started < 1000, 'nobody waited for a deadlock');
  assert.deepEqual((await stack.admin.query("select distinct data->>'updatedAt' as at from public.within_wellness")).rows, [{ at: '12' }]);
});

test('sending while deleting for good does not fail', async () => {
  const ids = Array.from({ length: 50 }, (_, i) => uuid(i + 1));
  for (let round = 1; round <= 8; round++) {
    const [sent, purged] = await Promise.all([
      stack.call(A, 'POST', '/v1/wellness', { documents: [...ids].reverse().map(id => record(A, id, round * 10, 'cycle-day')) }),
      stack.call(A, 'POST', '/v1/wellness/purges', { kinds: ['cycle-day'], at: round * 10 + 5 }),
    ]);
    assert.deepEqual([sent.status, purged.status], [200, 204]);
    assert.equal((await stack.admin.query('select count(*)::int as n from public.within_wellness')).rows[0].n, 0, 'nothing older than the deletion stays');
  }
});

test('many people at once never see each other', async () => {
  await send(A, record(A, uuid(1), 1)); await send(B, record(B, uuid(2), 1));
  const answers = await Promise.all(Array.from({ length: 200 }, async (_, i) => ({ owner: i % 2 ? A : B, rows: (await stack.call(i % 2 ? A : B, 'GET', '/v1/wellness/changes')).body.rows })));
  for (const { owner, rows } of answers) assert.deepEqual(rows.map((row: any) => row.data.owner), [owner]);
});

test('requests that are not what a route expects are refused without repeating what was sent', async () => {
  const cases: [string, string, unknown][] = [['POST', '/v1/wellness', '{"documents":'], ['POST', '/v1/wellness', { documents: [] }], ['POST', '/v1/wellness', { documents: Array(51).fill(null) }], ['POST', '/v1/wellness', 'secret-text'],
    ['PUT', '/v1/activities/1', { data: {}, track: null }], ['PUT', `/v1/activities/${uuid(1)}`, { data: [], track: null }], ['POST', '/v1/wellness/purges', { kinds: [], at: 1 }], ['POST', '/v1/cycle-share/accept', { code: 5 }]];
  for (const [method, path, body] of cases) {
    const answer = await stack.call(A, method, path, body);
    assert.equal(answer.status, 400, `${path} ${JSON.stringify(body).slice(0, 60)}`);
    assert.doesNotMatch(JSON.stringify(answer.body), /secret-text/);
  }
  assert.equal((await stack.call(A, 'POST', '/v1/cycle-share/accept', { code: 'x'.repeat(200_000) })).status, 413);
  assert.equal((await stack.call(A, 'POST', '/v1/wellness', '{}', { 'content-type': 'text/xml' })).status, 415);
  // Nothing the app makes: too many lists inside each other to write out again.
  assert.equal((await stack.call(A, 'POST', '/v1/wellness', `{"documents":[${'['.repeat(20_000)}${']'.repeat(20_000)}]}`)).status, 500);
});

test('the log never says who, what or with which session', async () => {
  lines.length = 0;
  await send(A, record(A, uuid(77), 1, 'cycle-day', { note: 'private-note' }));
  await stack.call(A, 'GET', `/v1/activities/${uuid(77)}/track`);
  await stack.call(A, 'POST', '/v1/wellness', '{"private-note"');
  await new Promise(resolve => setTimeout(resolve, 50));
  const log = lines.join('');
  assert.match(log, /"route":"\/v1\/activities\/:id\/track","status":404/);
  for (const secret of [A, uuid(77), 'private-note', 'Bearer', 'eyJ', 'cycle-day', '127.0.0.1"']) assert.ok(!log.includes(secret), secret);
});

test('answers are compressed when asked, and never kept by anyone on the way', async () => {
  await send(A, ...Array.from({ length: 30 }, (_, i) => record(A, uuid(i + 1), 1, 'food', { name: 'oats' })));
  const answer = await fetch(`${stack.url}/v1/wellness/changes`, { headers: { authorization: `Bearer ${await token(A)}`, 'accept-encoding': 'gzip' } });
  assert.equal(answer.headers.get('content-encoding'), 'gzip');
  assert.equal(answer.headers.get('cache-control'), 'no-store');
  assert.equal(answer.headers.get('access-control-allow-origin'), null, 'no web page can call it');
  assert.equal(((await answer.json()) as any).rows.length, 30);
});

test('a page that grows while it waits for memory still takes only what was kept for it', async () => {
  const small = await startStack({ limits: { memory: 2_000_000 } });
  try {
    const add = (user: string, n: number, size: number) => small.admin.query('insert into public.within_wellness (id, user_id, kind, data) values ($1, $2, $3, $4)',
      [uuid(n), user, 'water', record(user, uuid(n), 1, 'water', 'x'.repeat(size))]);
    await add(A, 1, 400_000);
    // Another phone of the same person is still sending something large.
    const sending = connect(Number(new URL(small.url).port), '127.0.0.1');
    sending.on('error', () => undefined);
    sending.write(`POST /v1/wellness HTTP/1.1\r\nhost: test\r\nauthorization: Bearer ${await token(A)}\r\ncontent-type: application/json\r\ncontent-length: 700000\r\n\r\n{`);
    await new Promise(resolve => setTimeout(resolve, 200));
    const asked = small.call(A, 'GET', '/v1/wellness/changes');
    await new Promise(resolve => setTimeout(resolve, 300));
    for (let n = 2; n <= 6; n++) await add(A, n, 900_000);
    sending.destroy();
    const first = await asked;
    assert.deepEqual([first.body.rows.length, first.body.more], [1, true]);
    const last = first.body.rows[0];
    const rest = await small.call(A, 'GET', `/v1/wellness/changes?afterAt=${encodeURIComponent(last.updated_at)}&afterId=${last.id}`);
    assert.equal(rest.body.rows.length, 5, 'and nothing is skipped');
  } finally { await small.stop(); }
});
