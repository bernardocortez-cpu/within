// What happens when something around the server is missing, slow or down.
import assert from 'node:assert/strict';
import { spawn, spawnSync } from 'node:child_process';
import { generateKeyPairSync, randomBytes } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { connect, createServer as createTcpServer, type Socket } from 'node:net';
import { after, before, test } from 'node:test';
import { inspect } from 'node:util';
import pg from 'pg';
import { appleConfig } from '../src/account/apple.ts';
import { accountDeletion } from '../src/account/deletion.ts';
import { buildApp } from '../src/app.ts';
import { authenticator } from '../src/auth.ts';
import { readConfig } from '../src/config.ts';
import { verifier } from '../src/role-password.ts';
import { makeRoom } from '../src/room.ts';
import { openDatabase } from '../src/database.ts';
import { ApiError } from '../src/errors.ts';
import { migrate } from '../src/migrate.ts';
import { A, B, here, record, startStack, token, uuid, workout, type Stack } from './stack.ts';

let stack: Stack;
before(async () => { stack = await startStack({ limits: { perPerson: 30, perAddress: 1000 }, deleteAccount: async () => { throw new ApiError(503, 'auth_unreachable'); } }); });
after(async () => { await stack?.stop(); });
const wait = (ms: number) => new Promise(resolve => setTimeout(resolve, ms));

/** Supabase Auth and Storage, as far as deleting an account goes. */
function supabase(options: { session?: number; photos?: string[]; broken?: 'list' | 'remove' | 'delete' | 'late' | 'network'; apple?: boolean; whose?: string } = {}) {
  const photos = new Set(options.photos ?? [`${A}/one.jpg`, `${A}/old/two.png`, `${B}/other.jpg`]);
  const calls: string[] = [];
  let deleted = false;
  const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } });
  const fetcher = (async (input: string | URL | Request, init: RequestInit = {}) => {
    const url = new URL(String(input instanceof Request ? input.url : input)), method = init.method ?? 'GET';
    if (options.broken === 'network') throw new TypeError('fetch failed');
    if (url.hostname === 'appleid.apple.com') {
      calls.push(`apple ${url.pathname}`);
      return url.pathname.endsWith('/token') ? json({ refresh_token: 'r', id_token: `x.${Buffer.from('{"sub":"apple-1"}').toString('base64url')}.y` }) : json({});
    }
    const headers = new Headers(init.headers);
    if (url.pathname === '/auth/v1/user') {
      calls.push('session');
      assert.match(headers.get('authorization') ?? '', /^Bearer the-token$/, 'the session of the person, not the key of the server');
      return options.session ? json({ code: 'x', msg: 'x' }, options.session) : json({ id: options.whose ?? A, identities: options.apple ? [{ provider: 'apple', identity_data: { sub: 'apple-1' } }] : [] });
    }
    assert.equal(headers.get('apikey'), 'admin-key');
    if (url.pathname.startsWith('/storage/v1/object/list/')) {
      calls.push('list');
      if (options.broken === 'list' || (options.broken === 'late' && deleted)) return json({ message: 'x' }, 500);
      const { prefix } = JSON.parse(String(init.body));
      const inside = [...photos].filter(path => path.startsWith(`${prefix}/`)).map(path => path.slice(prefix.length + 1));
      return json([...new Set(inside.map(path => path.split('/')[0]))].map(name => ({ name, id: inside.includes(name!) ? 'id' : null })));
    }
    if (method === 'DELETE' && url.pathname.startsWith('/storage/v1/object/')) {
      calls.push('remove');
      if (options.broken === 'remove') return json({ message: 'x' }, 500);
      for (const path of JSON.parse(String(init.body)).prefixes) photos.delete(path);
      return json([]);
    }
    if (method === 'GET' && url.pathname === `/auth/v1/admin/users/${A}`) return json({ id: A });
    if (method === 'DELETE' && url.pathname === `/auth/v1/admin/users/${A}`) {
      calls.push('delete');
      if (options.broken === 'delete') return json({ msg: 'x' }, 500);
      deleted = true;
      photos.add(`${A}/sent-meanwhile.jpg`);
      return json({});
    }
    throw new Error(`unexpected ${method} ${url.pathname}`);
  }) as typeof fetch;
  const warnings: string[] = [];
  const key = generateKeyPairSync('ec', { namedCurve: 'P-256' }).privateKey.export({ type: 'pkcs8', format: 'pem' }) as string;
  const apple = appleConfig(name => ({ APPLE_TEAM_ID: 'T', APPLE_KEY_ID: 'K', APPLE_PRIVATE_KEY: key })[name]);
  const erase = accountDeletion({ authUrl: 'https://auth.test', adminKey: 'admin-key', apple, warn: line => { warnings.push(line); }, fetcher });
  return { photos, calls, warnings, erase: (code?: string) => erase('the-token', A, code) };
}

test('deleting an account: session, photos, Apple, account, and photos again', async () => {
  const world = supabase({ apple: true });
  assert.deepEqual(await world.erase('code'), { apple: 'revoked' });
  assert.deepEqual([...world.photos], [`${B}/other.jpg`], 'only the photos of this person, including the one sent meanwhile');
  assert.deepEqual(world.calls.filter(call => call !== 'list'), ['session', 'remove', 'apple /auth/token', 'apple /auth/revoke', 'delete', 'remove']);
  assert.deepEqual(await supabase({ apple: true }).erase(), { apple: 'no_code' });
  assert.deepEqual(await supabase().erase(), { apple: null });
});

test('deleting an account stops before the account when something is wrong', async () => {
  const cases: [Parameters<typeof supabase>[0], number, string][] = [[{ session: 401 }, 503, 'auth_unreachable'], [{ session: 429 }, 503, 'auth_unreachable'], [{ session: 403 }, 401, 'unauthorized'], [{ whose: B }, 401, 'unauthorized'], [{ session: 500 }, 503, 'auth_unreachable'], [{ broken: 'network' }, 503, 'auth_unreachable'],
    [{ broken: 'list' }, 500, 'avatar_cleanup_failed'], [{ broken: 'remove' }, 500, 'avatar_cleanup_failed'], [{ broken: 'delete' }, 500, 'deletion_failed']];
  for (const [options, status, code] of cases) {
    const world = supabase(options);
    await assert.rejects(world.erase(), (error: ApiError) => error.status === status && error.code === code, JSON.stringify(options));
    if (options?.broken !== 'delete') assert.ok(!world.calls.includes('delete'));
  }
  const late = supabase({ broken: 'late' });
  await late.erase();
  assert.equal(late.warnings.length, 1, 'the account is gone: a photo left behind is only logged');
});

test('lost connections come back by themselves', async () => {
  assert.equal((await stack.call(B, 'GET', '/v1/wellness/purges')).status, 200);
  await stack.admin.query("select pg_terminate_backend(pid) from pg_stat_activity where usename = 'within_api'");
  assert.equal((await stack.call(B, 'GET', '/v1/wellness/purges')).status, 200);
  assert.equal((await stack.call(null, 'GET', '/health/ready')).status, 200);
});

test('a database that is down is a 503, which the app tries again, and never a refused record', async () => {
  const app = await buildApp({ database: openDatabase({ url: 'postgres://within_api:x@127.0.0.1:9/postgres', poolMax: 1 }), authenticate: async () => ({ user: A, token: 't' }), deleteAccount: null });
  assert.equal((await app.inject('/health/live')).statusCode, 200);
  assert.equal((await app.inject('/health/ready')).statusCode, 503);
  const answer = await app.inject({ method: 'POST', url: '/v1/wellness', payload: { documents: [record(A, uuid(1), 1)] } });
  assert.deepEqual([answer.statusCode, answer.json().code], [503, 'database_unreachable']);
  assert.deepEqual((await app.inject({ method: 'POST', url: '/v1/account/deletion', payload: {} })).json().code, 'not_configured');
  await app.close();
});

test('a connection lost in the middle of a request fails that request and nothing else', async () => {
  const blocker = await stack.admin.connect();
  await blocker.query('begin'); await blocker.query('select pg_advisory_xact_lock(hashtextextended($1, 0))', [A]);
  const cut = stack.call(A, 'POST', '/v1/wellness', { documents: [record(A, uuid(70), 1)] });
  await wait(300);
  const { rowCount } = await stack.admin.query("select pg_terminate_backend(pid) from pg_stat_activity where usename = 'within_api' and wait_event_type = 'Lock'");
  assert.equal(rowCount, 1);
  assert.equal((await cut).status, 503);
  await blocker.query('rollback'); blocker.release();
  assert.deepEqual((await stack.call(A, 'POST', '/v1/wellness', { documents: [record(A, uuid(70), 1)] })).body, { results: [{ status: 'ok' }] });
  await stack.admin.query('delete from public.within_wellness where id = $1', [uuid(70)]);
});

test('a connection that died while the server slept is replaced without the phone noticing', async t => {
  // Between the server and the database, something that drops what was open, as a pooler does.
  const died = new Set<Socket>(), open = new Set<Socket>();
  const target = Number(new URL(stack.urlFor('within_api')).port);
  const between = createTcpServer(phone => {
    const database = connect(target, '127.0.0.1');
    open.add(phone);
    phone.on('data', data => { if (died.has(phone)) phone.destroy(); else database.write(data); });
    database.on('data', data => { phone.write(data); });
    phone.on('error', () => undefined); database.on('error', () => undefined); phone.on('close', () => { open.delete(phone); database.destroy(); });
  });
  await new Promise<void>(resolve => { between.listen(0, '127.0.0.1', resolve); });
  const database = openDatabase({ url: `postgres://within_api:test@127.0.0.1:${(between.address() as { port: number }).port}/postgres`, poolMax: 1 });
  const ask = () => database.asUser(A, 'select 1 as one');
  t.after(async () => { await database.close(); between.close(); });
  await ask();
  for (const socket of open) died.add(socket);
  assert.deepEqual(await ask(), [{ one: 1 }]);
  assert.equal(died.size, 1);
});

test('work whose turn comes too late never begins', async t => {
  const database = openDatabase({ url: stack.urlFor('within_api'), poolMax: 1 });
  t.after(() => database.close());
  const first = database.asUser(A, 'select pg_sleep(0.5)');
  const late = database.asUser(A, 'insert into public.within_activity_settings (user_id, goal) values ($1, 7)', [A]);
  await wait(200);
  // By then the phone may have sent the same again, another way.
  const now = Date.now();
  t.mock.method(Date, 'now', () => now + 10_100);
  await first;
  await assert.rejects(late, (error: ApiError) => error.code === 'database_unreachable');
  assert.equal((await stack.admin.query('select 1 from public.within_activity_settings where user_id = $1', [A])).rowCount, 0);
});

test('connections that went silent are given up before the phone gives up, so nothing is written late', async t => {
  const silent = new Set<Socket>(), open = new Set<Socket>();
  const target = Number(new URL(stack.urlFor('within_api')).port);
  const between = createTcpServer(near => {
    const far = connect(target, '127.0.0.1');
    open.add(near);
    near.on('data', data => { if (!silent.has(near)) far.write(data); });
    far.on('data', data => { if (!silent.has(near)) near.write(data); });
    near.on('error', () => undefined); far.on('error', () => undefined); near.on('close', () => { open.delete(near); far.destroy(); });
  });
  await new Promise<void>(resolve => { between.listen(0, '127.0.0.1', resolve); });
  const database = openDatabase({ url: `postgres://within_api:test@127.0.0.1:${(between.address() as { port: number }).port}/postgres`, poolMax: 3 });
  t.after(async () => { await database.close(); between.close(); });
  const quiet = async (count: number) => { await Promise.all(Array.from({ length: count }, (_, person) => database.asUser(uuid(person), 'select pg_sleep(0.05)'))); for (const socket of open) silent.add(socket); };
  await quiet(3);
  const start = Date.now();
  await assert.rejects(database.asUser(A, 'insert into public.within_activity_settings (user_id, goal) values ($1, 7)', [A]));
  assert.ok(Date.now() - start < 13_000, 'with the 8 seconds of a statement it still ends before 20');
  assert.equal((await stack.admin.query('select 1 from public.within_activity_settings where user_id = $1', [A])).rowCount, 0);
  await quiet(1);
  assert.deepEqual(await database.asUser(A, 'select 1 as one'), [{ one: 1 }], 'one silent connection is only a delay');
  await quiet(1);
  assert.deepEqual(await database.asUser(A, 'select 1 as one', [], 'repeatable'), [{ one: 1 }]);
});

test('a repeatable statement takes one trip, and one that fails leaves the connection as it was', async t => {
  let trips = 0;
  const target = Number(new URL(stack.urlFor('within_api')).port);
  const between = createTcpServer(near => {
    const far = connect(target, '127.0.0.1');
    near.on('data', data => { trips++; setTimeout(() => far.write(data), 50); });
    far.pipe(near);
    near.on('error', () => undefined).on('close', () => far.destroy()); far.on('error', () => undefined);
  });
  await new Promise<void>(resolve => { between.listen(0, '127.0.0.1', resolve); });
  const database = openDatabase({ url: `postgres://within_api:test@127.0.0.1:${(between.address() as { port: number }).port}/postgres`, poolMax: 1 });
  t.after(async () => { await database.close(); between.close(); });
  const who = "select auth.uid()::text as me, current_user::text as role, pg_backend_pid() as connection";
  const [first] = await database.asUser(A, who, [], 'repeatable');
  assert.deepEqual([first!.me, first!.role], [A, 'authenticated']);
  const from = Date.now(); trips = 0;
  const [second] = await database.asUser(B, who, [], 'repeatable');
  assert.deepEqual(second, { me: B, role: 'authenticated', connection: first!.connection });
  assert.ok(Date.now() - from < 100, `one trip of 50 ms, not ${Date.now() - from} ms in ${trips} pieces`);
  await assert.rejects(database.asUser(A, "with kept as (insert into public.within_activity_settings (user_id, goal) values ($1, 7) returning 1) select 1 / (count(*) - 1) from kept", [A], 'repeatable'));
  assert.equal((await stack.admin.query('select 1 from public.within_activity_settings where user_id = $1', [A])).rowCount, 0);
  assert.deepEqual((await database.asUser(B, who, [], 'repeatable'))[0], second, 'the same connection goes on');
});

test('what the network delivers after the server gave up is not kept, unless it is harmless', async t => {
  let held: (() => void)[] | null = null;
  const target = Number(new URL(stack.urlFor('within_api')).port);
  const between = createTcpServer({ allowHalfOpen: true }, near => {
    const far = connect(target, '127.0.0.1');
    near.on('data', data => { if (held) held.push(() => far.write(data)); else far.write(data); });
    far.on('data', data => { if (!held) near.write(data); }).on('error', () => undefined);
    near.on('error', () => undefined);
    t.after(() => { near.destroy(); far.destroy(); });
  });
  await new Promise<void>(resolve => { between.listen(0, '127.0.0.1', resolve); });
  const app = await buildApp({ database: openDatabase({ url: `postgres://within_api:test@127.0.0.1:${(between.address() as { port: number }).port}/postgres`, poolMax: 2 }), authenticate: async () => ({ user: A, token: '' }), deleteAccount: null });
  t.after(async () => { await app.close(); between.close(); });
  // By a clock that is ahead, so its date does not say that it is from before the deletion.
  const day = () => app.inject({ method: 'POST', url: '/v1/wellness', payload: { documents: [record(A, uuid(60), Date.now() + 60_000, 'cycle-day')] } });
  const goal = (km: number) => app.inject({ method: 'PUT', url: '/v1/activity-settings', payload: { goal: km, weight: null, time_h: null, energy_kcal: null } });
  assert.deepEqual((await Promise.all([goal(10), day()])).map(answer => answer.statusCode), [204, 200]);
  held = [];
  assert.deepEqual((await Promise.all([goal(20), day()])).map(answer => answer.statusCode), [503, 503]);
  // Meanwhile the app went the other way, with something newer.
  await stack.admin.query('update public.within_activity_settings set goal = 30 where user_id = $1', [A]);
  assert.equal((await stack.call(A, 'POST', '/v1/wellness/purges', { kinds: ['cycle-day'], at: Date.now() + 61_000 })).status, 204);
  const late = held as (() => void)[]; held = null;
  for (const deliver of late) deliver();
  await wait(300);
  assert.equal(Number((await stack.admin.query('select goal from public.within_activity_settings where user_id = $1', [A])).rows[0].goal), 30);
  assert.equal((await stack.admin.query('select 1 from public.within_wellness where id = $1', [uuid(60)])).rowCount, 0, 'what was deleted for good does not come back');
  await stack.admin.query('delete from public.within_wellness_purges');
  await stack.admin.query('delete from public.within_activity_settings where user_id = $1', [A]);
});

test('the server is never ready with a role that skips row level security', async () => {
  const database = openDatabase({ url: stack.urlFor('postgres'), poolMax: 1 });
  await assert.rejects(database.ping(), (error: ApiError) => error.code === 'database_role_too_strong');
  await database.close();
});

test('any number of health checks at once is one question to the database', async t => {
  const database = openDatabase({ url: stack.urlFor('within_api'), poolMax: 1 });
  t.after(() => database.close());
  const query = t.mock.method(pg.Pool.prototype, 'query');
  await Promise.all(Array.from({ length: 200 }, () => database.ping()));
  assert.equal(query.mock.callCount(), 1);
  await database.ping();
  assert.equal(query.mock.callCount(), 2, 'and the next one asks again');
});

test('large requests take turns for memory, and no person keeps the others out', async () => {
  const room = makeRoom(100, 80), here = new AbortController().signal;
  const first = await room.take('a', 50, here);
  const order: string[] = [];
  const second = room.take('a', 10, here).then(end => { order.push('a'); return end; });
  const other = await room.take('b', 50, here); order.push('b');
  assert.equal(room.used(), 100);
  first(); first();
  (await second)(); other();
  assert.deepEqual(order, ['b', 'a']);
  assert.equal(room.used(), 0);
  // Larger than a share: it still gets its turn, alone in it.
  const whole = await room.take('a', 999, here);
  await assert.rejects(room.take('a', 1, here), (error: ApiError) => error.status === 429);
  const hangsUp = new AbortController(), waiting = room.take('a', 1, hangsUp.signal);
  hangsUp.abort();
  await assert.rejects(waiting);
  const everything = await room.take('b', 50, here);
  await assert.rejects(room.take('c', 1, here), (error: ApiError) => error.status === 503, 'the others filled it: not their fault');
  whole(); everything();
  assert.equal(room.used(), 0);
});

test('a large workout waits before its body is read, and small requests do not wait', async t => {
  const database = openDatabase({ url: stack.urlFor('within_api'), poolMax: 3 });
  let running = 0, most = 0;
  const watched = { ...database, asUser: (async (...asked) => {
    most = Math.max(most, ++running);
    try { await wait(30); return await database.asUser(...asked); } finally { running--; }
  }) as typeof database.asUser };
  const app = await buildApp({ database: watched, authenticate: async header => ({ user: header!, token: '' }), deleteAccount: null, limits: { atOnce: 10, memory: 1_000_000, patienceMs: 5000 } });
  t.after(() => app.close());
  const send = (user: string, n: number) => app.inject({ method: 'PUT', url: `/v1/activities/${uuid(n)}`, headers: { authorization: user },
    payload: { data: { id: uuid(n), owner: user, status: 'completed', sport: 'run', pointCount: 1, updatedAt: 1, deletedAt: null }, track: [{ note: 'x'.repeat(400_000) }] } });
  const answers = await Promise.all([80, 81, 82, 83].map(n => send(A, n)));
  assert.deepEqual(answers.map(answer => answer.statusCode), [200, 200, 200, 200]);
  assert.equal(most, 1);
  const route = await Promise.all([80, 81].map(n => app.inject({ url: `/v1/activities/${uuid(n)}/track`, headers: { authorization: A } })));
  assert.ok(route.every(answer => answer.statusCode === 200 && answer.body.length > 400_000));
  // More at once than any app makes.
  const many = await Promise.all(Array.from({ length: 14 }, () => app.inject({ url: '/v1/wellness/purges', headers: { authorization: A } })));
  assert.deepEqual([many.filter(answer => answer.statusCode === 200).length, many.filter(answer => answer.statusCode === 429).length], [10, 4]);
  assert.equal((await app.inject({ url: '/v1/wellness/purges', headers: { authorization: A } })).statusCode, 200);
  await stack.admin.query('delete from public.within_activities where id = any($1)', [[80, 81, 82, 83].map(uuid)]);
});

test('requests sent one behind the other on a connection that closes hold nothing for ever', async t => {
  const database = openDatabase({ url: stack.urlFor('within_api'), poolMax: 2 });
  const slow = { ...database, asUser: (async (...asked) => { await wait(100); return database.asUser(...asked); }) as typeof database.asUser };
  const app = await buildApp({ database: slow, authenticate: async header => ({ user: header!, token: '' }), deleteAccount: null, limits: { atOnce: 5, memory: 1_000_000, patienceMs: 200 } });
  t.after(() => app.close());
  const { port } = new URL(await app.listen({ host: '127.0.0.1', port: 0 }));
  for (const user of [A, B]) {
    const phone = connect(Number(port), '127.0.0.1');
    phone.on('error', () => undefined);
    const head = (line: string) => `${line} HTTP/1.1\r\nHost: x\r\nAuthorization: ${user}\r\n`;
    phone.write(head('GET /v1/wellness/purges').concat('\r\n').repeat(4) + head(`PUT /v1/activities/${uuid(1)}`).concat('Content-Type: application/json\r\nContent-Length: 900000\r\n\r\n'));
    await wait(50);
    phone.destroy();
  }
  await wait(300);
  const many = await Promise.all(Array.from({ length: 5 }, () => app.inject({ url: '/v1/wellness/purges', headers: { authorization: A } })));
  assert.deepEqual(many.map(answer => answer.statusCode), Array(5).fill(200));
  const large = await app.inject({ method: 'PUT', url: `/v1/activities/${uuid(1)}`, headers: { authorization: B }, payload: { data: {}, track: ['x'.repeat(400_000)] } });
  assert.equal(large.json().code, '42501', 'there is room again: it reached the database');
});

test('a small body that would take the whole memory is not read, and a real route is', () => {
  const child = spawnSync(process.execPath, ['--max-old-space-size=200', '--input-type=module', '-e', `
    const { buildApp } = await import(${JSON.stringify(here('../src/app.ts'))});
    const database = { asUser: async () => [{ answer: '{"status":"ok"}' }], ping: async () => {}, close: async () => {} };
    const app = await buildApp({ database, authenticate: async () => ({ user: 'a', token: '' }), deleteAccount: null });
    const url = await app.listen({ host: '127.0.0.1', port: 0 }), headers = { 'content-type': 'application/json' };
    const send = async (method, path, body) => (await fetch(url + path, { method, headers, body })).status;
    const many = size => '{},'.repeat(size / 3) + '{}';
    console.log(await send('PUT', '/v1/activities/${uuid(1)}', '{"data":{},"track":[' + many(31e6) + ']}'), await send('POST', '/v1/wellness', '{"documents":[' + many(7.9e6) + ']}'));
    process.exit();`], { encoding: 'utf8' });
  assert.equal(child.stdout.trim(), '200 413', child.stderr.slice(0, 300));
});

test('records full of quotes and emojis, many at once, do not end the server', () => {
  const child = spawnSync(process.execPath, ['--max-old-space-size=256', '--input-type=module', '-e', `
    const { buildApp } = await import(${JSON.stringify(here('../src/app.ts'))});
    const { openDatabase } = await import(${JSON.stringify(here('../src/database.ts'))});
    const app = await buildApp({ database: openDatabase({ url: ${JSON.stringify(stack.urlFor('within_api'))}, poolMax: 8 }), authenticate: async user => ({ user, token: '' }), deleteAccount: null, limits: { patienceMs: 1000 } });
    const url = await app.listen({ host: '127.0.0.1', port: 0 });
    // They are nobody's, so they are refused, but only after everything was read and sent to the database.
    const body = Buffer.from(JSON.stringify({ documents: Array.from({ length: 9 }, () => ({ t: '"'.repeat(435_000) + '\u{1F600}' })) }));
    const send = async user => (await fetch(url + '/v1/wellness', { method: 'POST', headers: { authorization: user, 'content-type': 'application/json' }, body })).status;
    await Promise.all(['${A}', '${B}'].flatMap(user => Array.from({ length: 6 }, () => send(user))));
    console.log(await send('${A}'));
    process.exit();`], { encoding: 'utf8' });
  assert.equal(child.stdout.trim(), '200', child.stderr.slice(0, 300));
});

test('a role that lost its permission is a problem of the server, not of the record', async t => {
  t.after(() => stack.admin.query('grant authenticated to within_api with inherit false, set true'));
  await stack.admin.query('revoke authenticated from within_api');
  const database = openDatabase({ url: stack.urlFor('within_api'), poolMax: 1 });
  t.after(() => database.close());
  for (const repeatable of ['repeatable', undefined] as const) await assert.rejects(database.asUser(A, 'select 1', [], repeatable), { status: 503, code: 'database_role_not_allowed' });
});

test('a route that grows after it was measured is never read without memory for it', async t => {
  const database = openDatabase({ url: stack.urlFor('within_api'), poolMax: 3 });
  const store = (size: number) => stack.admin.query('insert into public.within_activities (id, user_id, data, track) values ($1, $2, $3, $4) on conflict (user_id, id) do update set track = excluded.track',
    [uuid(95), A, workout(A, uuid(95), 1), JSON.stringify(['x'.repeat(size)])]);
  let asked = 0;
  // Another phone sends the long route just behind the first question.
  const watched = { ...database, asUser: (async (...question) => { const answer = await database.asUser(...question); if (++asked === 1) await store(900_000); return answer; }) as typeof database.asUser };
  const app = await buildApp({ database: watched, authenticate: async header => ({ user: header!, token: '' }), deleteAccount: null, limits: { memory: 2_000_000, patienceMs: 100 } });
  t.after(async () => { await app.close(); await stack.admin.query('delete from public.within_activities where id = $1', [uuid(95)]); });
  const { port } = new URL(await app.listen({ host: '127.0.0.1', port: 0 }));
  const route = async () => (await app.inject({ url: `/v1/activities/${uuid(95)}/track`, headers: { authorization: A } })).json().track?.[0].length;
  await store(300_000);
  assert.equal(await route(), 900_000, 'it is measured again');
  const sending = connect(Number(port), '127.0.0.1').on('error', () => undefined);
  sending.write(`PUT /v1/activities/${uuid(96)} HTTP/1.1\r\nhost: x\r\nauthorization: ${A}\r\ncontent-type: application/json\r\ncontent-length: 1000000\r\n\r\n{`);
  await wait(50);
  asked = 0; await store(10);
  assert.equal(await route(), 10, 'what was small when it was measured, not the long one');
  sending.destroy();
});

test('an address is slowed down without a session too, and before anything is read', async t => {
  const app = await buildApp({ database: openDatabase({ url: stack.urlFor('within_api'), poolMax: 1 }), authenticate: async () => { throw new ApiError(401, 'unauthorized'); }, deleteAccount: null, limits: { perPerson: 100, perAddress: 2 } });
  t.after(() => app.close());
  const seen = [];
  for (const url of ['/v1/wellness/purges', '/nothing', '/v1/wellness/purges', '/nothing']) seen.push((await app.inject({ url, method: 'GET' })).statusCode);
  assert.deepEqual(seen, [401, 404, 429, 429]);
  assert.equal((await app.inject('/health/live')).statusCode, 200);
  for (const id of ['%zz-secret', 'secret'.repeat(40)]) assert.deepEqual((await app.inject(`/v1/activities/${id}/track`)).json(), { code: 'invalid_request', message: 'The request is not valid' });
});

test('an unexpected error is logged by its place, never by a line of its message', async t => {
  const lines: string[] = [];
  const app = await buildApp({ database: { asUser: async () => { throw new Error('one\nana@example.com'); }, ping: async () => undefined, close: async () => undefined }, authenticate: async () => ({ user: A, token: '' }), deleteAccount: null, logger: { level: 'info', stream: { write: (line: string) => { lines.push(line); } } } });
  t.after(() => app.close());
  assert.equal((await app.inject('/v1/wellness/purges')).statusCode, 500);
  assert.match(lines.join(''), /unexpected error/); assert.match(lines.join(''), /failures\.test\.ts/);
  assert.doesNotMatch(lines.join(''), /ana@/);
});

test('a phone that hangs up while its session is being checked holds nothing for ever', async t => {
  const app = await buildApp({ database: openDatabase({ url: stack.urlFor('within_api'), poolMax: 1 }), authenticate: async () => { await wait(60); return { user: A, token: '' }; }, deleteAccount: null, limits: { atOnce: 3 } });
  t.after(() => app.close());
  const { port } = new URL(await app.listen({ host: '127.0.0.1', port: 0 }));
  for (let i = 0; i < 3; i++) {
    const phone = connect(Number(port), '127.0.0.1');
    phone.write('GET /v1/wellness/purges HTTP/1.1\r\nHost: x\r\n\r\n');
    await wait(30);
    phone.destroy();
  }
  await wait(100);
  assert.equal((await app.inject('/v1/wellness/purges')).statusCode, 200);
});

test('large answers take turns for memory, and stop where no real one gets to', async t => {
  const app = await buildApp({ database: openDatabase({ url: stack.urlFor('within_api'), poolMax: 3 }), authenticate: async header => ({ user: header!, token: '' }), deleteAccount: null, limits: { memory: 8_000_000, patienceMs: 300 } });
  t.after(async () => { await app.close(); await stack.clear(); });
  const { port } = new URL(await app.listen({ host: '127.0.0.1', port: 0 }));
  const ask = async (user: string, method: 'GET' | 'POST', url: string, payload?: object) => app.inject({ method, url, headers: { authorization: user }, ...(payload ? { payload } : {}) });
  const ids = [1, 2, 3, 4, 5].map(n => uuid(200 + n)), today = new Date().toISOString().slice(0, 10);
  for (const id of ids) assert.equal((await ask(A, 'POST', '/v1/wellness', { documents: [record(A, id, 5, 'cycle-day', { date: today, symptoms: ['x'.repeat(900_000)] })] })).statusCode, 200);
  // Someone who opens a large page and never reads it.
  const phone = connect(Number(port), '127.0.0.1');
  phone.write(`GET /v1/wellness/changes HTTP/1.1\r\nHost: x\r\nAuthorization: ${A}\r\n\r\n`);
  await new Promise(resolve => phone.once('data', resolve)); phone.pause();
  assert.equal((await ask(A, 'GET', '/v1/wellness/changes')).statusCode, 429);
  assert.equal((await ask(A, 'GET', '/v1/wellness/purges')).statusCode, 200);
  phone.destroy(); await wait(100);
  assert.equal((await ask(A, 'GET', '/v1/wellness/changes')).json().rows.length, 5);
  // Five small old copies, answered with five large ones: refused together, taken one by one.
  const old = ids.map(id => record(A, id, 1, 'cycle-day'));
  assert.equal((await ask(A, 'POST', '/v1/wellness', { documents: old })).statusCode, 413);
  assert.equal((await ask(A, 'POST', '/v1/wellness', { documents: old.slice(0, 1) })).json().results[0].status, 'stale');
  await ask(A, 'POST', '/v1/wellness', { documents: [record(A, uuid(210), 1, 'cycle-settings', { enabled: true })] });
  const { code } = (await ask(A, 'POST', '/v1/cycle-share/invite', { fertile: true, symptoms: true, pill: true, sex: true })).json();
  assert.equal((await ask(B, 'POST', '/v1/cycle-share/accept', { code })).json().status, 'ok');
  assert.equal((await ask(B, 'GET', '/v1/cycle-share/view')).statusCode, 413);
});

test('an answer that nobody reads is given up', async t => {
  const app = await buildApp({ database: openDatabase({ url: stack.urlFor('within_api'), poolMax: 1 }), authenticate: async header => ({ user: header!, token: '' }), deleteAccount: null, limits: { atOnce: 1, longestMs: 400 } });
  t.after(async () => { await app.close(); await stack.clear(); });
  const { port } = new URL(await app.listen({ host: '127.0.0.1', port: 0 }));
  const ask = (url: string) => app.inject({ url, headers: { authorization: A } });
  for (let n = 1; n <= 8; n++) await stack.call(A, 'POST', '/v1/wellness', { documents: [record(A, uuid(220 + n), 1, 'food', 'x'.repeat(900_000))] });
  const phone = connect(Number(port), '127.0.0.1');
  phone.on('error', () => undefined);
  phone.write(`GET /v1/wellness/changes HTTP/1.1\r\nHost: x\r\nAuthorization: ${A}\r\n\r\n`);
  await new Promise(resolve => phone.once('data', resolve)); phone.pause();
  assert.equal((await ask('/v1/wellness/purges')).statusCode, 429);
  await wait(500);
  assert.equal((await ask('/v1/wellness/purges')).statusCode, 200);
  phone.destroy();
});

test('one person cannot take every connection to the database', async t => {
  const database = openDatabase({ url: stack.urlFor('within_api'), poolMax: 4 });
  t.after(() => database.close());
  const blocker = await stack.admin.connect();
  await blocker.query('begin'); await blocker.query('select pg_advisory_xact_lock(hashtextextended($1, 0))', [A]);
  let done = 0;
  const many = Array.from({ length: 12 }, () => database.asUser(A, 'select pg_advisory_xact_lock(hashtextextended($1, 0))', [A]).then(() => { done++; }));
  await wait(200);
  const other = database.asUser(B, 'select 1 as one').then(() => 'answered', () => 'failed');
  const first = await Promise.race([other, wait(1000).then(() => 'still waiting')]);
  await blocker.query('rollback'); blocker.release();
  await Promise.all(many);
  assert.equal(first, 'answered');
  assert.equal(done, 12);
});

test('a phone that hangs up while sending is not a problem of the database', async t => {
  const lines: string[] = [];
  const app = await buildApp({ database: openDatabase({ url: stack.urlFor('within_api'), poolMax: 1 }), authenticate: async () => ({ user: A, token: '' }), deleteAccount: null, logger: { level: 'info', stream: { write: (line: string) => { lines.push(line); } } } });
  t.after(() => app.close());
  const phone = connect(Number(new URL(await app.listen({ host: '127.0.0.1', port: 0 })).port), '127.0.0.1');
  phone.write(`PUT /v1/activities/${uuid(1)} HTTP/1.1\r\nHost: x\r\nContent-Type: application/json\r\nContent-Length: 9000\r\n\r\n{"data":`);
  await wait(50); phone.destroy(); await wait(50);
  const log = lines.join('');
  assert.doesNotMatch(log, /database|"level":50/);
});

test('a phone that stops reading a long route gives its memory back, and a slow one has time to send it', async t => {
  const app = await buildApp({ database: openDatabase({ url: stack.urlFor('within_api'), poolMax: 3 }), authenticate: async header => ({ user: header!, token: '' }), deleteAccount: null, limits: { memory: 40_000_000, patienceMs: 5000 } });
  t.after(async () => { await app.close(); await stack.admin.query('delete from public.within_activities where id = $1', [uuid(90)]); });
  assert.ok(app.server.requestTimeout >= 120_000, 'as long as the app waits for a route');
  assert.equal(app.server.timeout, 60_000);
  const url = await app.listen({ host: '127.0.0.1', port: 0 });
  // Letters at random, so that it does not become small on the way.
  const note = randomBytes(9_000_000).toString('base64');
  await stack.admin.query('insert into public.within_activities (id, user_id, data, track) values ($1, $2, $3, $4)', [uuid(90), A, workout(A, uuid(90), 1), JSON.stringify([note])]);
  app.server.timeout = 500;
  const phone = connect(Number(new URL(url).port), '127.0.0.1').on('error', () => undefined).pause();
  phone.write(`GET /v1/activities/${uuid(90)}/track HTTP/1.1\r\nhost: x\r\nauthorization: ${A}\r\n\r\n`);
  await wait(300);
  app.server.timeout = 60_000;
  const other = await fetch(`${url}/v1/activities/${uuid(90)}/track`, { headers: { authorization: A } });
  assert.equal(other.status, 200, 'the second one waited until the first was given up');
  assert.equal((await other.text()).length, note.length + 14);
  phone.destroy();
});

test('sending and hanging up does not give back the turn while the work goes on', async t => {
  const database = openDatabase({ url: stack.urlFor('within_api'), poolMax: 2 });
  let free = () => {}, running = 0;
  const wall = new Promise<void>(resolve => { free = resolve; });
  const slow = { ...database, asUser: (async (...asked) => { running++; await wall; return database.asUser(...asked); }) as typeof database.asUser };
  const app = await buildApp({ database: slow, authenticate: async header => ({ user: header!, token: '' }), deleteAccount: null, limits: { atOnce: 3, memory: 1_000_000, patienceMs: 100 } });
  t.after(() => app.close());
  const { port } = new URL(await app.listen({ host: '127.0.0.1', port: 0 }));
  const body = JSON.stringify({ documents: [record(A, uuid(230), 1, 'food', 'x'.repeat(400_000))] });
  for (let i = 0; i < 8; i++) {
    const phone = connect(Number(port), '127.0.0.1');
    phone.on('error', () => undefined);
    phone.write(`POST /v1/wellness HTTP/1.1\r\nHost: x\r\nAuthorization: ${A}\r\nContent-Type: application/json\r\nContent-Length: ${body.length}\r\n\r\n${body}`);
    await wait(40); phone.destroy(); await wait(10);
  }
  assert.equal(running, 1, 'the others never got in: there is only memory for one');
  free(); await wait(200);
  assert.equal((await app.inject({ method: 'POST', url: '/v1/wellness', headers: { authorization: A, 'content-type': 'application/json' }, payload: body })).statusCode, 200, 'and everything was given back');
  await stack.clear();
});

test('a write that waits too long is given up, undone, and can be sent again', async () => {
  await stack.call(A, 'POST', '/v1/wellness', { documents: [record(A, uuid(1), 1)] });
  const blocker = await stack.admin.connect();
  await blocker.query('begin'); await blocker.query('select 1 from public.within_wellness for update');
  const slow = stack.call(A, 'POST', '/v1/wellness', { documents: [record(A, uuid(2), 1), record(A, uuid(1), 2)] });
  await wait(300);
  assert.equal((await stack.call(B, 'GET', '/v1/wellness/changes')).status, 200, 'the others carry on');
  assert.equal((await slow).status, 503);
  await blocker.query('rollback'); blocker.release();
  assert.equal((await stack.admin.query('select count(*)::int as n from public.within_wellness')).rows[0].n, 1, 'half a request is never kept');
  assert.equal((await stack.call(A, 'POST', '/v1/wellness', { documents: [record(A, uuid(2), 1), record(A, uuid(1), 2)] })).status, 200);
});

test('something wrong with the database is never the fault of one record', async () => {
  await stack.admin.query(`create function public.no_room() returns trigger language plpgsql as $$ begin raise 'full' using errcode = '53100'; end $$;
    create trigger no_room before insert on public.within_wellness for each row when (new.id = '${uuid(72)}') execute function public.no_room()`);
  try {
    assert.equal((await stack.call(A, 'POST', '/v1/wellness', { documents: [record(A, uuid(71), 1), record(A, uuid(72), 1)] })).status, 503);
    assert.equal((await stack.admin.query('select 1 from public.within_wellness where id = $1', [uuid(71)])).rowCount, 0);
  } finally { await stack.admin.query('drop function public.no_room() cascade'); }
});

test('each transaction ends in time for the downloads, and starts again after two that waited for each other', async t => {
  const database = openDatabase({ url: stack.urlFor('within_api'), poolMax: 1 });
  t.after(() => database.close());
  const [set] = await database.asUser(A, "select current_setting('transaction_timeout') as whole, current_setting('statement_timeout') as each, current_setting('lock_timeout') as lock, current_setting('timezone') as zone");
  assert.deepEqual(set, { whole: '30s', each: '8s', lock: '8s', zone: 'UTC' });
  // The first two of each are undone because of a deadlock. A sequence keeps counting when a transaction is undone.
  await stack.admin.query(`create sequence public.tries; grant usage on public.tries to authenticated;
    create function public.third_time() returns int language plpgsql as $$ declare n int := nextval('public.tries'); begin if n % 3 > 0 then raise 'x' using errcode = '40P01'; end if; return n; end $$;
    grant execute on function public.third_time() to authenticated`);
  assert.deepEqual(await database.asUser(A, 'select public.third_time() as tries'), [{ tries: 3 }]);
  assert.deepEqual(await database.asUser(A, 'select public.third_time() as tries', [], 'repeatable'), [{ tries: 6 }]);
  await stack.admin.query('drop function public.third_time(); drop sequence public.tries');
});

test('keys that cannot be read are not an expired session', async () => {
  const unreachable = authenticator('http://127.0.0.1:9');
  await assert.rejects(unreachable(`Bearer ${await token(A)}`), (error: ApiError) => error.status === 503);
});

test('Auth being away does not sign anybody out, nor make them wait', async t => {
  let away = false, asked = 0;
  const auth = createServer((_request, response) => { asked++; if (away) response.writeHead(500).end(); else response.setHeader('content-type', 'application/json').end(JSON.stringify(stack.jwks)); });
  await new Promise<void>(resolve => { auth.listen(0, '127.0.0.1', resolve); });
  t.after(() => { auth.close(); auth.closeAllConnections(); });
  const url = `http://127.0.0.1:${(auth.address() as { port: number }).port}`, check = authenticator(url);
  const enter = async () => check(`Bearer ${await token(A, { iss: `${url}/auth/v1` })}`);
  await enter();
  away = true;
  t.mock.timers.enable({ apis: ['Date'], now: Date.now() + 11 * 60_000 });
  for (let i = 0; i < 5; i++) assert.equal((await enter()).user, A);
  assert.equal(asked, 2, 'it is asked again after a while, not in every request');
  away = false;
  t.mock.timers.tick(31_000);
  await enter();
  assert.equal(asked, 3);
  // A key that was taken away does not count for ever because Auth cannot say so.
  away = true;
  t.mock.timers.tick(50 * 60_000);
  assert.equal((await enter()).user, A);
  t.mock.timers.tick(11 * 60_000);
  await assert.rejects(enter(), (error: ApiError) => error.status === 503);
  away = false;
  assert.equal((await enter()).user, A);
});

test('someone asking too much is slowed down, and only them', async () => {
  const answers = await Promise.all(Array.from({ length: 40 }, () => stack.call('00000000-0000-4000-8000-0000000000ff', 'GET', '/v1/wellness/purges')));
  const refused = answers.filter(answer => answer.status === 429);
  assert.equal(refused.length, 10);
  assert.ok(Number(refused[0]!.headers.get('retry-after')) > 0);
  assert.equal((await stack.call(A, 'GET', '/v1/wellness/purges')).status, 200);
});

test('the address of a phone is only believed when a proxy we have wrote it', async () => {
  for (const [trustProxy, expected, behind] of [[0, 200, ''], [1, 429, ''], [2, 429, ', 198.51.100.7']] as const) {
    const app = await buildApp({ database: openDatabase({ url: stack.urlFor('within_api'), poolMax: 1 }), authenticate: async () => ({ user: A, token: 't' }), deleteAccount: null, trustProxy, limits: { perPerson: 100, perAddress: 2 } });
    // The same last address with another first one each time: what someone would send to look like many people.
    const ask = (i: number, remoteAddress: string) => app.inject({ url: '/v1/wellness/purges', remoteAddress, headers: { 'x-forwarded-for': `10.0.0.${i}, 203.0.113.9${behind}` } });
    const last = [await ask(1, '192.0.2.1'), await ask(2, '192.0.2.2'), await ask(3, '192.0.2.3')].at(-1)!;
    assert.equal(last.statusCode, expected, `${trustProxy} proxies`);
    await app.close();
  }
});

test('settings: what is missing or wrong stops the start, with its name and never its value', () => {
  const env = { SUPABASE_URL: 'https://x.supabase.co/', DATABASE_URL: 'postgres://u:secret@h/db' };
  assert.deepEqual(readConfig(env), { host: '0.0.0.0', port: 3000, logLevel: 'info', trustProxy: 0, authUrl: 'https://x.supabase.co', database: { url: env.DATABASE_URL, poolMax: 20 }, apple: null });
  assert.throws(() => readConfig({ ...env, DATABASE_URL: ' ' }), /DATABASE_URL is missing/);
  assert.throws(() => readConfig({ ...env, SUPABASE_URL: 'http://x.supabase.co' }), /https/);
  for (const url of ['postgres://u:se#cret@h/db', 'u:secret@h', 'postgres://u:secret@h/db?sslmode=disable', 'mysql://u:secret@h/db'])
    assert.throws(() => readConfig({ ...env, DATABASE_URL: url }), (error: Error) => /DATABASE_URL/.test(error.message) && !/cret/.test(inspect(error)), url);
  assert.throws(() => readConfig({ ...env, PORT: 'secret' }), (error: Error) => /PORT/.test(error.message) && !/secret/.test(error.message));
});

test('migrations: applied once, each one whole or not at all', async () => {
  const client = new pg.Client({ connectionString: stack.urlFor('postgres') });
  await client.connect();
  assert.deepEqual(await migrate(client, stack.migrations, true), [], 'nothing is missing after the start');
  const extra = { version: '20990101000000', name: 'extra', sql: 'begin;\ncreate table public.extra (id int);\nselect 1 / 0;\ncommit;\n' };
  await assert.rejects(migrate(client, [...stack.migrations, extra], true), /division by zero/);
  assert.equal((await client.query("select to_regclass('public.extra') as t")).rows[0].t, null);
  const fixed = { ...extra, sql: extra.sql.replace('select 1 / 0;', '') };
  assert.equal((await migrate(client, [fixed], false)).length, 1);
  assert.equal((await client.query("select to_regclass('public.extra') as t")).rows[0].t, null, 'listing changes nothing');
  assert.equal((await migrate(client, [fixed], true)).length, 1);
  assert.equal((await migrate(client, [fixed], true)).length, 0);
  await client.query("drop table public.extra; delete from supabase_migrations.schema_migrations where version = '20990101000000'");
  await client.end();
});

test('the written description of the API is the one the server has', () => {
  const { status, stderr } = spawnSync(process.execPath, [here('../api/write.ts'), '--check'], { encoding: 'utf8' });
  assert.equal(status, 0, stderr);
});

test('going back leaves the database as it was before the server, with every record', async () => {
  const state = async () => (await stack.admin.query(`select
    (select json_agg(pg_get_functiondef(p.oid) || coalesce(p.proacl::text, '') order by p.proname) from pg_proc p where p.pronamespace = 'public'::regnamespace and p.prokind = 'f') as functions,
    (select json_agg(pg_get_constraintdef(c.oid) order by c.conname) from pg_constraint c where c.contype = 'p' and c.connamespace = 'public'::regnamespace) as keys,
    (select count(*) from pg_roles where rolname = 'within_api') as roles, (select md5(string_agg(w::text, '' order by id)) from public.within_wellness w) as records`)).rows[0];
  const { rows: [{ here: records }] } = await stack.admin.query('select count(*)::int as here from public.within_wellness');
  assert.ok(records > 0);
  const now = await state();
  const client = new pg.Client({ connectionString: stack.urlFor('postgres') });
  await client.connect();
  const back = async (file: string) => { try { await client.query(readFileSync(here(`../database/rollback/${file}`), 'utf8')); } catch (error) { await client.query('rollback'); throw error; } };
  await assert.rejects(back('20261231_server.sql'), /20270101_ids_per_account/, 'the newest first');
  // Two accounts with the same id: it cannot be of one again, and nothing is changed or deleted to make it so.
  const [{ id, data }] = (await stack.admin.query('select id, data from public.within_wellness where user_id = $1 limit 1', [A])).rows;
  await stack.admin.query("insert into public.within_wellness (id, user_id, kind, data) values ($1, $2, $3, $4)", [id, B, data.kind, { ...data, owner: B }]);
  const both = await state();
  await assert.rejects(back('20270101_ids_per_account.sql'), { code: '23505' });
  assert.deepEqual(await state(), both);
  await stack.admin.query('delete from public.within_wellness where id = $1 and user_id = $2', [id, B]);
  await back('20270101_ids_per_account.sql');
  assert.ok((await state()).keys.filter((key: string) => key === 'PRIMARY KEY (id)').length >= 2);
  await back('20261231_server.sql');
  const before = await state();
  assert.equal(before.roles, '0'); assert.equal(before.records, now.records);
  assert.ok(!before.functions.some((text: string) => text.includes('within_put_wellness_many')));
  assert.equal((await migrate(client, stack.migrations, true)).length, 3);
  assert.deepEqual(await state(), now);
  // As `npm run role-password` gives it: the log of the database never sees the password.
  await client.query(`alter role within_api password '${verifier('test')}'`);
  const again = openDatabase({ url: stack.urlFor('within_api'), poolMax: 1 });
  await again.ping(); await again.close();
  await client.end();
});

test('the real program: starts, reads the keys from Auth, finishes what it has in hand, and stops', async t => {
  const auth = createServer((request, response) => { response.setHeader('content-type', 'application/json'); response.end(request.url === '/auth/v1/.well-known/jwks.json' ? JSON.stringify(stack.jwks) : '{}'); });
  await new Promise<void>(resolve => auth.listen(0, '127.0.0.1', resolve));
  t.after(() => { auth.close(); auth.closeAllConnections(); });
  const authUrl = `http://127.0.0.1:${(auth.address() as { port: number }).port}`;
  const child = spawn(process.execPath, [here('../src/main.ts')], { env: { PATH: process.env.PATH, NODE_ENV: 'production', HOST: '127.0.0.1', PORT: '0', SUPABASE_URL: authUrl, DATABASE_URL: stack.urlFor('within_api') } });
  t.after(() => child.kill('SIGKILL'));
  let output = '';
  child.stdout.on('data', data => { output += data; }); child.stderr.on('data', data => { output += data; });
  const ended = new Promise<number | null>(resolve => { child.on('exit', resolve); });
  let url: string | undefined;
  for (let i = 0; i < 100 && !url; i++) { await wait(50); url = /http:\/\/127\.0\.0\.1:\d+/.exec(output)?.[0]; }
  assert.ok(url, output);
  const authorization = `Bearer ${await token(A, { iss: `${authUrl}/auth/v1` })}`;
  const blocker = await stack.admin.connect();
  await blocker.query('begin'); await blocker.query("select pg_advisory_xact_lock(hashtextextended($1, 0))", [A]);
  const slow = fetch(`${url}/v1/wellness`, { method: 'POST', headers: { authorization, 'content-type': 'application/json' }, body: JSON.stringify({ documents: [record(A, uuid(50), 1)] }) });
  await wait(300);
  child.kill('SIGTERM');
  await wait(200);
  await blocker.query('rollback'); blocker.release();
  const answer = await slow;
  assert.deepEqual([answer.status, await answer.json()], [200, { results: [{ status: 'ok' }] }]);
  assert.equal(await ended, 0);
  assert.doesNotMatch(output, /:test@|eyJ|Deprecat/, 'no password, token or warning in the log');
});
