import test from 'node:test';
import assert from 'node:assert/strict';
import { createClient } from '@supabase/supabase-js';
import { authFetch, followSession, RECOVERY_KEY, SESSION_KEY } from '../src/features/auth/session.ts';

// The real Auth library over a storage and a network made here.
const HOUR = 3600, seconds = () => Math.floor(Date.now() / 1000);
const part = value => Buffer.from(JSON.stringify(value)).toString('base64url');
const session = (expiresAt, more = {}) => ({ access_token: `${part({ alg: 'HS256', typ: 'JWT' })}.${part({ sub: 'me', exp: expiresAt })}.c2ln`, refresh_token: 'first', expires_in: HOUR, expires_at: expiresAt, token_type: 'bearer', user: { id: 'me' }, ...more });
const json = (body, status = 200) => new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });

function phone(kept, network) {
  const files = new Map(kept ? [[SESSION_KEY, JSON.stringify(kept)]] : []), seen = [], requests = [];
  const storage = { getItem: async key => files.get(key) ?? null, setItem: async (key, value) => { files.set(key, value); }, removeItem: async key => { files.delete(key); } };
  const { auth } = createClient('https://project.test', 'sb_publishable_test', {
    auth: { storage, storageKey: SESSION_KEY, persistSession: true, autoRefreshToken: false, detectSessionInUrl: false, flowType: 'pkce' },
    global: { fetch: authFetch(async url => { requests.push(String(url)); return network(); }) },
  });
  const start = () => new Promise(resolve => followSession(auth, storage, {
    session: value => seen.push(value?.user.id ?? null), recovery: value => seen.push(`recovery ${value}`), failed: () => seen.push('failed'), ready: resolve,
  }));
  return { auth, files, seen, requests, start };
}
test.beforeEach(() => { test.mock.method(console, 'warn', () => {}); });

test('opened without a connection an hour later, the app still knows who is signed in, at once', async () => {
  const { start, seen, files } = phone(session(seconds() - 60), () => { throw new TypeError('Network request failed'); });
  const before = Date.now();
  await start();
  assert.ok(Date.now() - before < 1000, 'it waited for the connection');
  assert.deepEqual(seen, ['me', 'recovery false']);
  assert.ok(files.has(SESSION_KEY));
});

test('a session that Auth ended signs the person out, and nobody signed in stays that way', async () => {
  const ended = phone(session(seconds() - 60), () => json({ code: 'refresh_token_not_found', msg: 'Invalid Refresh Token' }, 400));
  await ended.start();
  await ended.auth.getSession();
  assert.deepEqual(ended.seen.slice(-2), [null, 'recovery false']);
  assert.equal(ended.files.has(SESSION_KEY), false);
  const nobody = phone(null, () => { throw new Error('nothing to ask'); });
  await nobody.start();
  assert.deepEqual(nobody.seen, [null, 'recovery false']);
});

test('a password being recovered is still being recovered after the app is closed', async () => {
  const { start, seen, files } = phone(session(seconds() + HOUR), () => json({}));
  files.set(RECOVERY_KEY, '1');
  await start();
  assert.deepEqual(seen.slice(0, 2), ['me', 'recovery true']);
});

test('too many requests, or the page of a proxy, do not end the session', { timeout: 60_000 }, async () => {
  const answers = [() => json({ code: 'over_request_rate_limit' }, 429), () => new Response('<html>no</html>', { status: 403, headers: { 'Content-Type': 'text/html' } })];
  await Promise.all(answers.map(async answer => {
    const { auth, files } = phone(session(seconds() - 60), answer);
    await auth.getSession();
    assert.ok(files.has(SESSION_KEY));
  }));
});

test('a phone with the wrong time renews its session once an hour, like the others', async () => {
  for (const wrong of [2 * HOUR, -2 * HOUR]) {
    // The server is at the right time, which this phone thinks is `wrong` seconds away.
    const { auth, requests } = phone(session(seconds() - 60), () => json(session(seconds() - wrong + HOUR)));
    for (let i = 0; i < 5; i++) await auth.getSession();
    assert.equal(requests.length, 1);
    const { data } = await auth.getSession();
    assert.ok(Math.abs(data.session.expires_at - seconds() - HOUR) < 5);
  }
});
