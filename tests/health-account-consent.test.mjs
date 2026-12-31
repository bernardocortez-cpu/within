import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { adoptExistingConnection, isHealthOn, readHealthFor, setHealthOn } from '../src/features/health/account-consent.ts';

function memory(initial = {}) {
  const data = new Map(Object.entries(initial));
  return { data, get: async k => data.get(k) ?? null, set: async (k, v) => { data.set(k, v); }, remove: async k => { data.delete(k); } };
}
const ready = async () => 'ready';
const only = owner => async () => [{ owner, hasHealthDays: true }];
async function read(store, owner, system = ready) {
  let synced = 0;
  const state = await readHealthFor({ store, owner, systemState: system, sync: async () => { synced += 1; } });
  return { state, synced };
}

test('the system permission alone never reads the health app for an account', async () => {
  const store = memory();
  await setHealthOn(store, 'ana', true);
  assert.deepEqual(await read(store, 'ana'), { state: 'ready', synced: 1 });
  assert.deepEqual(await read(store, 'rui'), { state: 'needs-permission', synced: 0 });
});

test('disconnecting one account leaves the other alone', async () => {
  const store = memory();
  await setHealthOn(store, 'ana', true);
  await setHealthOn(store, 'rui', true);
  await setHealthOn(store, 'ana', false);
  assert.equal(await isHealthOn(store, 'ana'), false);
  assert.equal(await isHealthOn(store, 'rui'), true);
});

test('an unreadable choice or a missing permission reads nothing', async () => {
  const broken = { ...memory(), get: async () => { throw new Error('keychain locked'); } };
  assert.deepEqual(await read(broken, 'ana'), { state: 'needs-permission', synced: 0 });
  const store = memory({ 'horus.health.on.ana': '1' });
  for (const system of ['needs-permission', 'unavailable']) assert.deepEqual(await read(store, 'ana', async () => system), { state: system, synced: 0 });
});

test('who already had it does not connect again', async () => {
  const store = memory();
  await adoptExistingConnection({ store, owner: 'ana', systemState: ready, localOwners: only('ana') });
  assert.equal(await isHealthOn(store, 'ana'), true);
});

test('the integration is not guessed when there is any doubt', async () => {
  const cases = {
    'two accounts on the phone': { localOwners: async () => [{ owner: 'ana', hasHealthDays: true }, { owner: 'rui', hasHealthDays: true }] },
    'the records are from someone else': { localOwners: only('rui') },
    'no health days': { localOwners: async () => [{ owner: 'ana', hasHealthDays: false }] },
    'empty phone': { localOwners: async () => [] },
    'no system permission': { systemState: async () => 'needs-permission' },
    'turned off before': { initial: { 'horus.health.off': '1' } },
    'nobody signed in at startup': { owner: null },
  };
  for (const [name, change] of Object.entries(cases)) {
    const store = memory(change.initial);
    await adoptExistingConnection({ store, owner: 'owner' in change ? change.owner : 'ana', systemState: change.systemState ?? ready, localOwners: change.localOwners ?? only('ana') });
    assert.equal(await isHealthOn(store, 'ana'), false, name);
    // Decided for good: a later start, even with a clean phone, does not switch it on.
    await adoptExistingConnection({ store, owner: 'ana', systemState: ready, localOwners: only('ana') });
    assert.equal(await isHealthOn(store, 'ana'), false, `${name} (later start)`);
  }
});

test('a health app that is not answering postpones the decision', async () => {
  const store = memory();
  await adoptExistingConnection({ store, owner: 'ana', systemState: async () => 'unavailable', localOwners: only('ana') });
  await adoptExistingConnection({ store, owner: 'ana', systemState: ready, localOwners: only('ana') });
  assert.equal(await isHealthOn(store, 'ana'), true);
});

test('the app reads the health app only through the per-account check', () => {
  const context = readFileSync(new URL('../src/features/health/context.tsx', import.meta.url), 'utf8');
  assert.equal(context.match(/syncBody\(/g).length, 1);
  assert.match(context, /readHealthFor\(\{[^\n]*sync: \(\) => syncBody\(/);
});
