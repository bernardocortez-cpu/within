import { Buffer } from 'node:buffer';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { generateKeyPairSync, createPublicKey, verify } from 'node:crypto';
import { readFileSync } from 'node:fs';
import * as before from '../supabase/functions/delete-account/apple-revoke.ts';
import { appleConfig, revokeAppleAuthorization } from '../server/src/account/apple.ts';
import { appleCodeForDeletion } from '../src/features/auth/apple-revocation.ts';

// A throwaway key made for the test; no real Apple key is involved.
const privateKey = generateKeyPairSync('ec', { namedCurve: 'P-256' }).privateKey.export({ type: 'pkcs8', format: 'pem' });
const env = { APPLE_TEAM_ID: 'TEAM', APPLE_KEY_ID: 'KEY', APPLE_PRIVATE_KEY: privateKey.replace(/\n/g, '\\n') };
const config = appleConfig(name => env[name]);
const idToken = sub => `x.${Buffer.from(JSON.stringify({ sub })).toString('base64url')}.y`;
const reply = (body, ok = true) => ({ ok, json: async () => body });

function apple({ sub = 'apple-1', token = true, revoke = true } = {}) {
  const calls = [];
  const fetcher = async (url, init) => {
    calls.push({ url, body: new URLSearchParams(init.body) });
    return url.endsWith('/token') ? reply({ refresh_token: 'r', id_token: idToken(sub) }, token) : reply({}, revoke);
  };
  return { calls, fetcher };
}

test('exchanges the code and revokes the refresh token with a signed client secret', async () => {
  const { calls, fetcher } = apple();
  assert.equal(await revokeAppleAuthorization({ config, code: 'c', appleSubject: 'apple-1', fetcher }), 'revoked');
  assert.deepEqual(calls.map(c => c.url), ['https://appleid.apple.com/auth/token', 'https://appleid.apple.com/auth/revoke']);
  assert.equal(calls[0].body.get('client_id'), 'com.bernardocortez.within');
  assert.equal(calls[1].body.get('token'), 'r');
  const [head, claims, signature] = calls[0].body.get('client_secret').split('.');
  assert.ok(verify('sha256', Buffer.from(`${head}.${claims}`), { key: createPublicKey(privateKey), dsaEncoding: 'ieee-p1363' }, Buffer.from(signature, 'base64url')));
  const payload = JSON.parse(Buffer.from(claims, 'base64url'));
  assert.equal(payload.aud, 'https://appleid.apple.com');
  assert.equal(payload.sub, 'com.bernardocortez.within');
});

test('every failure is an outcome, never an exception', async () => {
  const run = over => revokeAppleAuthorization({ config, code: 'c', appleSubject: 'apple-1', fetcher: apple().fetcher, ...over });
  assert.equal(await run({ config: appleConfig(() => undefined) }), 'not_configured');
  assert.equal(await run({ code: undefined }), 'no_code');
  assert.equal(await run({ fetcher: apple({ token: false }).fetcher }), 'failed');
  assert.equal(await run({ fetcher: apple({ revoke: false }).fetcher }), 'failed');
  assert.equal(await run({ fetcher: async () => { throw new Error('offline'); } }), 'failed');
  assert.equal(await run({ config: { ...config, privateKey: 'not a key' } }), 'failed');
});

test('another Apple ID on the phone is not revoked', async () => {
  const { calls, fetcher } = apple({ sub: 'someone-else' });
  assert.equal(await revokeAppleAuthorization({ config, code: 'c', appleSubject: 'apple-1', fetcher }), 'other_apple_account');
  assert.equal(calls.length, 1);
});

test('the app only asks Apple for an Apple account, and tells cancel apart from failure', async () => {
  const fail = code => async () => { throw Object.assign(new Error(), { code }); };
  const ask = (providers, signIn) => appleCodeForDeletion({ providers, signIn });
  const ok = async () => ({ authorizationCode: 'c' });
  assert.deepEqual(await ask(['apple'], ok), { status: 'code', code: 'c' });
  assert.deepEqual(await ask(['email'], ok), { status: 'skip' });
  assert.deepEqual(await ask(['apple'], fail('ERR_REQUEST_CANCELED')), { status: 'cancelled' });
  assert.deepEqual(await ask(['apple'], fail('ERR_REQUEST_UNKNOWN')), { status: 'skip' });
});

test('the server revokes exactly as the function before it did', () => {
  const source = name => readFileSync(new URL(name, import.meta.url), 'utf8').replace(/^export type/gm, 'type').replace("[1]!", '[1]').replace(' as Record<string, unknown>', '');
  assert.equal(source('../server/src/account/apple.ts'), source('../supabase/functions/delete-account/apple-revoke.ts'));
  assert.equal(typeof before.revokeAppleAuthorization, 'function');
});

test('the deletion does not depend on the revocation', () => {
  const server = readFileSync(new URL('../supabase/functions/delete-account/index.ts', import.meta.url), 'utf8');
  assert.match(server, /request\.json\(\)\.catch\(\(\) => null\)/);
  const inOrder = (text, first, second) => assert.ok(text.includes(first) && text.indexOf(first) < text.indexOf(second), `${first} before ${second}`);
  inOrder(server, 'revokeAppleAuthorization({', 'admin.auth.admin.deleteUser');
  const app = readFileSync(new URL('../src/features/auth/account-deletion.ts', import.meta.url), 'utf8');
  inOrder(app, 'appleCodeForDeletion(', 'await pauseForAccountChange(null)');
});
