import { registerHooks } from 'node:module';
import { afterEach, test } from 'node:test';
import assert from 'node:assert/strict';

globalThis.backendToken = 'the-token';
const auth = `export const supabase={auth:{getSession:async()=>({data:{session:globalThis.backendToken?{access_token:globalThis.backendToken,user:{id:'me'}}:null}})}};`;
registerHooks({ load: (url, context, next) => url.endsWith('/src/features/auth/client.ts') ? { format: 'module', source: auth, shortCircuit: true } : next(url, context) });
const { REST_MS, unavailable, withFallback } = await import('../src/features/backend/fallback.ts');
const { serverBackend } = await import('../src/features/backend/server.ts');

const realFetch = globalThis.fetch;
afterEach(() => { globalThis.fetch = realFetch; globalThis.backendToken = 'the-token'; });
const ok = { data: 'done', error: null, status: 200 }, failed = (status, code = '') => ({ data: null, error: { code }, status });
function two(first, second = ok) {
  const calls = [];
  const way = (name, answer) => new Proxy({}, { ownKeys: () => ['purge', 'shareAccept', 'deleteAccount'], getOwnPropertyDescriptor: () => ({ enumerable: true, configurable: true }), get: (_, key) => async (...args) => { calls.push([name, key, ...args]); return typeof answer === 'function' ? answer() : answer; } });
  let now = 1000;
  return { calls, wait: ms => { now += ms; }, backend: withFallback(way('server', first), way('direct', second), () => now) };
}

test('what the server answers is final, also when it is a refusal or an expired session', async () => {
  for (const reply of [ok, failed(400, '23514'), failed(401, 'unauthorized'), failed(403, '42501'), failed(404, 'not_found'), failed(409, '23505'), failed(413), failed(429)]) {
    const { calls, backend } = two(reply);
    assert.equal(await backend.purge(['a'], 1), reply);
    assert.deepEqual(calls, [['server', 'purge', ['a'], 1]]);
    assert.equal(unavailable(reply), false);
  }
});

test('without the server, the same request goes the old way, and the server rests for ten minutes', async () => {
  for (const reply of [failed(0), failed(408), failed(500), failed(502), failed(503, '57014'), failed(404), failed(404, 'unknown_route')]) {
    const { calls, wait, backend } = two(reply);
    assert.equal(await backend.purge(['a'], 1), ok);
    assert.equal(backend.usesServer(), false);
    await backend.purge(['b'], 2);
    assert.deepEqual(calls.map(call => call[0]), ['server', 'direct', 'direct']);
    wait(REST_MS);
    assert.equal(backend.usesServer(), true);
    await backend.purge(['c'], 3);
    assert.deepEqual(calls.at(-2), ['server', 'purge', ['c'], 3]);
  }
});

test('no request goes round a refusal by going the other way', async () => {
  const { direct } = await import('../src/features/backend/direct.ts');
  for (const name of Object.keys(direct)) for (const status of [400, 401, 403, 409, 413, 429]) {
    const asked = [], way = (who, reply) => Object.fromEntries(Object.keys(direct).map(key => [key, async () => { asked.push(who); return reply; }]));
    const backend = withFallback(way('server', failed(status)), way('direct', ok));
    assert.equal((await backend[name]()).status, status, name);
    assert.deepEqual(asked, ['server'], name);
  }
});

test('a phone without a connection does not blame the server', async () => {
  const { backend } = two(failed(0), failed(0));
  assert.equal((await backend.purge(['a'], 1)).status, 0);
  assert.equal(backend.usesServer(), true);
});

test('a partner code, which works once, is not tried twice by itself', async () => {
  for (const status of [0, 500, 502, 504]) {
    const { calls, backend } = two(failed(status));
    assert.equal((await backend.shareAccept('CODE')).status, status);
    assert.equal(calls.length, 1);
  }
  for (const status of [404, 503]) assert.equal(await two(failed(status)).backend.shareAccept('CODE'), ok, 'the server did nothing with it');
});

test('requests carry the session, and every kind of answer becomes what the app expects', async () => {
  const api = serverBackend('https://api.test');
  const seen = [];
  const answer = (body, status = 200) => { globalThis.fetch = async (url, init) => { seen.push([init.method, url, init.headers.Authorization, init.body]); return new Response(body, { status }); }; };
  answer('{"results":[{"status":"ok"}]}');
  assert.deepEqual(await api.putWellness([{ id: '1', kind: 'water' }]), { data: [{ status: 'ok' }], error: null, status: 200 });
  answer(null, 204);
  assert.deepEqual(await api.purge(['water'], 5), { data: null, error: null, status: 204 });
  answer('{"rows":[],"more":false}');
  await api.changes('me', 'within_activities', { after: { id: 'x', updated_at: '2026-12-30T10:00:00.123456+00:00' }, since: 'ignored' });
  assert.deepEqual(seen, [
    ['POST', 'https://api.test/v1/wellness', 'Bearer the-token', '{"documents":[{"id":"1","kind":"water"}]}'],
    ['POST', 'https://api.test/v1/wellness/purges', 'Bearer the-token', '{"kinds":["water"],"at":5}'],
    ['GET', 'https://api.test/v1/activities/changes?afterAt=2026-12-30T10%3A00%3A00.123456%2B00%3A00&afterId=x', 'Bearer the-token', undefined],
  ]);
  answer('{"code":"23514","message":"x"}', 400);
  assert.deepEqual(await api.settings('me'), { data: null, error: { code: '23514' }, status: 400 });
  answer('<html>Bad gateway</html>', 502);
  assert.deepEqual(await api.track('me', 'x'), { data: null, error: { code: '' }, status: 502 });
  answer('<html>a hotel page that wants a password</html>');
  assert.equal((await api.shareView()).status, 0, 'a page is not an answer, even with status 200');
  globalThis.fetch = async () => { throw new TypeError('Network request failed'); };
  assert.equal((await api.shareStatus()).status, 0);
  globalThis.backendToken = null;
  globalThis.fetch = () => assert.fail('nothing is sent without a session');
  assert.equal((await api.shareStatus()).status, 0);
});

test('a phone waits longer for what is large', async t => {
  const api = serverBackend('https://api.test'), waits = [];
  t.mock.method(globalThis, 'setTimeout', (_, ms) => { waits.push(ms); });
  globalThis.fetch = async () => new Response('{}');
  await api.putActivity('x', {}, null); await api.putActivity('x', {}, [{}]); await api.track('me', 'x'); await api.changes('me', 'within_wellness', {}); await api.putWellness([]);
  assert.deepEqual(waits, [20_000, 120_000, 120_000, 60_000, 20_000], 'the server gives up on a short one within 20 seconds');
});

test('somebody else signing in during a sync does not receive what belongs to the account before', async () => {
  const api = serverBackend('https://api.test');
  let asked = 0;
  globalThis.fetch = async () => { asked++; return new Response('{}'); };
  const goals = { goal: 10, weight: 70, time_h: null, energy_kcal: null };
  for (const reply of [api.putSettings('before', goals), api.settings('before'), api.purges('before'), api.track('before', 'x'), api.changes('before', 'within_wellness', {})])
    assert.equal((await reply).status, 0);
  assert.equal(asked, 0, 'nothing about another account is asked or sent');
  let direct = 0;
  const both = withFallback(api, { settings: async () => { direct++; return ok; } });
  await both.settings('before');
  assert.deepEqual([direct, both.usesServer()], [0, true], 'and it is not a fault of the server');
});

test('another account that signed in while the server was failing does not get what the first one asked for', async () => {
  let who = 'first';
  const asked = [], way = (name, answer) => ({ deleteAccount: async () => { asked.push(name); return answer(); } });
  const backend = withFallback(way('server', () => { who = 'second'; return failed(0); }), way('direct', () => ok), Date.now, async () => who);
  assert.equal((await backend.deleteAccount(null)).error.code, 'account_changed');
  assert.deepEqual(asked, ['server']);
});
