import { registerHooks } from 'node:module';
import { test } from 'node:test';
import assert from 'node:assert/strict';

// Fake Supabase: `refuse` maps a record id to the failure the server returns for it.
globalThis.syncRemote = { owner: 'me', refuse: new Map(), sent: [], pulls: 0, down: null };
const authStub = `
const r = () => globalThis.syncRemote;
const answer = (id) => { const f = r().down ?? r().refuse.get(id); if (f) return { error: { code: f.code }, status: f.status, data: null }; r().sent.push(id); r().afterSending?.(); return { error: null, status: 201, data: [{ id }] }; };
export const supabase = {
  auth: { getSession: async () => ({ data: { session: { user: { id: r().owner } } } }) },
  rpc: async (_name, args) => { const a = answer(args.p_id); return a.error ? a : { error: null, status: 200, data: { status: args.p_data.pointCount && !args.p_track ? (r().sent.pop(), 'need_track') : 'ok' } }; },
  from: (table) => ({
    upsert: async (row) => answer(table === 'within_activity_settings' ? 'settings' : row.id),
    update() { return { eq() { return this; }, async select() { return answer(this.id); } }; },
    select() { return this; }, eq() { return this; }, order() { return this; },
    gte() { return this; }, or() { return this; },
    async limit() { r().pulls++; return { data: [], error: null, status: 200 }; },
    async maybeSingle() { return { data: null, error: null }; },
    async single() { return r().track ? { data: { track: r().track }, error: null, status: 200 } : { data: null, error: { code: 'PGRST116' } }; },
  }),
};`;
const stubs = {
  'react-native': `export const Platform={OS:'ios'};`,
  expo: `export const requireNativeModule=()=>({excludeAsync:async()=>0});`,
  'expo-crypto': `export {randomUUID} from 'node:crypto';`,
  'expo-sqlite': `import {DatabaseSync} from 'node:sqlite'; const c=new DatabaseSync(':memory:'); const tx={async execAsync(s){c.exec(s)},async runAsync(s,...p){return c.prepare(s).run(...p)},async getFirstAsync(s,...p){return c.prepare(s).get(...p)??null},async getAllAsync(s,...p){return c.prepare(s).all(...p)},async withExclusiveTransactionAsync(w){c.exec('BEGIN IMMEDIATE');try{await w(tx);c.exec('COMMIT')}catch(e){c.exec('ROLLBACK');throw e}}};export async function openDatabaseAsync(){return tx;}`,
};
registerHooks({
  resolve(specifier, context, next) {
    if (specifier in stubs) return { url: `test-stub:${specifier}`, shortCircuit: true };
    if (specifier === '@/features/auth/client') return next(new URL('../src/features/auth/client.ts', import.meta.url).href, context);
    if (/^\.\.?\//.test(specifier) && !/\.[a-z]+$/i.test(specifier)) { try { return next(`${specifier}.ts`, context); } catch { /* fall through */ } }
    return next(specifier, context);
  },
  load(url, context, next) {
    if (url.endsWith('/src/features/auth/client.ts')) return { format: 'module', source: authStub, shortCircuit: true };
    if (url.startsWith('test-stub:')) return { format: 'module', source: stubs[url.slice(10)], shortCircuit: true };
    return next(url, context);
  },
});

const { classifySyncError } = await import('../src/features/activity/sync-error.ts');
const { saveDocument } = await import('../src/features/wellness/store.ts');
const { syncWellness } = await import('../src/features/wellness/sync.ts');
const { syncActivities } = await import('../src/features/activity/sync.ts');
const { db, insertActivity } = await import('../src/features/activity/store.ts');
const { newActivity } = await import('../src/features/activity/model.ts');

const remote = globalThis.syncRemote;
const reset = (owner) => Object.assign(remote, { owner, refuse: new Map(), sent: [], pulls: 0, down: null, afterSending: null, track: null });
const water = (owner) => saveDocument(owner, 'water', { date: '2026-12-24', amountMl: 250 });
const dirty = async (table, id) => (await (await db()).getFirstAsync(`SELECT dirty FROM ${table} WHERE id=?`, id)).dirty;
const done = (id, owner) => ({ ...newActivity(id, owner, 'run', Date.now()), status: 'completed', endedAt: Date.now(), resumedAt: null });

test('only failures about the record itself are classified as rejected', () => {
  const cases = [
    [{ code: '' }, 0, 'offline'], [{ code: 'NETWORK' }, undefined, 'offline'],
    [{ code: 'PGRST301' }, 401, 'session'], [{ code: '' }, 401, 'session'],
    [{ code: 'PGRST205' }, 404, 'not-ready'], [{ code: '42P01' }, 404, 'not-ready'], [{ code: 'PGRST202' }, 404, 'not-ready'],
    [{ code: '' }, 503, 'server'], [{ code: '' }, 429, 'server'], [{ code: '' }, 408, 'server'], [{ code: 'PGRST999' }, 404, 'server'],
    [{ code: '23514' }, 400, 'rejected'], [{ code: '22P02' }, 400, 'rejected'], [{ code: '42501' }, 403, 'rejected'], [{ code: 'P0001' }, 400, 'rejected'], [{ code: '' }, 413, 'rejected'],
  ];
  for (const [error, status, expected] of cases) assert.equal(classifySyncError(error, status), expected, `${error.code}/${status}`);
});

test('a refused or corrupt record does not hold back the others, and the message is not "no connection"', async () => {
  reset('w1');
  const first = await water('w1'), bad = await water('w1'), last = await water('w1');
  await (await db()).runAsync("INSERT INTO wellness_documents VALUES ('corrupt','w1','water',1,1,'{')");
  remote.refuse.set(bad.id, { code: '23514', status: 400 });
  await assert.rejects(syncWellness('w1'), (e) => /2 registos/.test(e.message) && !/Sem ligação/.test(e.message));
  assert.deepEqual([...remote.sent].sort(), [first.id, last.id].sort());
  assert.equal(await dirty('wellness_documents', first.id), 0);
  assert.equal(await dirty('wellness_documents', last.id), 0);
  assert.equal(await dirty('wellness_documents', bad.id), 1);
  assert.equal(remote.pulls, 1, 'the download still happens');
});

test('a strength session left by an old version is not sent and does not turn every sync into an error', async () => {
  reset('w6');
  const entry = await water('w6');
  const old = { id: 'old-strength', ownerId: 'w6', kind: 'strength-session', createdAt: 1, updatedAt: 1, deletedAt: null, data: {} };
  await (await db()).runAsync("INSERT INTO wellness_documents VALUES (?,'w6','strength-session',1,1,?)", old.id, JSON.stringify(old));
  await syncWellness('w6');
  assert.deepEqual(remote.sent, [entry.id]);
  assert.equal(await dirty('wellness_documents', old.id), 0);
});

test('somebody else signing in during the upload stops it: the rest never goes with their session', async () => {
  reset('w7');
  for (let i = 0; i < 3; i++) await water('w7');
  remote.afterSending = () => { remote.owner = 'somebody-else'; };
  await syncWellness('w7');
  assert.deepEqual([remote.sent.length, remote.pulls], [1, 0]);
});

test('offline, expired session and server errors stop the upload with their own message', async () => {
  for (const [owner, failure, message] of [
    ['w2', { code: '', status: 0 }, /Sem ligação/],
    ['w3', { code: 'PGRST301', status: 401 }, /sessão expirou/],
    ['w4', { code: '', status: 503 }, /servidor não respondeu/],
    ['w5', { code: 'PGRST205', status: 404 }, /ainda não está disponível/],
  ]) {
    reset(owner);
    const a = await water(owner);
    remote.down = failure;
    await assert.rejects(syncWellness(owner), message);
    assert.equal(await dirty('wellness_documents', a.id), 1);
    assert.equal(remote.pulls, 0);
    remote.down = null;
    await syncWellness(owner);
    assert.equal(await dirty('wellness_documents', a.id), 0);
  }
});

test('a workout that cannot be sent does not hold back other workouts or the history download', async () => {
  reset('a1');
  // Route with fewer points than the workout says it has, and no remote copy to complete it.
  await insertActivity({ ...done('incomplete', 'a1'), pointCount: 5 });
  await insertActivity(done('refused', 'a1'));
  await insertActivity(done('good', 'a1'));
  remote.refuse.set('refused', { code: '23514', status: 400 });
  await assert.rejects(syncActivities('a1'), /2 treinos/);
  assert.deepEqual(remote.sent, ['good']);
  assert.equal(await dirty('activities', 'good'), 0);
  assert.equal(await dirty('activities', 'refused'), 1);
  assert.equal(await dirty('activities', 'incomplete'), 1);
  assert.equal(remote.pulls, 1);
});

test('a route that is not whole, on the phone nor on the account, is never sent as if it was', async () => {
  reset('a3');
  await insertActivity({ ...done('half', 'a3'), pointCount: 3 });
  remote.track = [1, 2].map(n => ({ latitude: 38.7, longitude: -9.1, altitude: null, accuracy: 5, altitudeAccuracy: null, timestamp: n, speed: null, segment: 0, distanceM: n, elapsedMs: n }));
  await assert.rejects(syncActivities('a3'), /1 treino/);
  assert.deepEqual([remote.sent, await dirty('activities', 'half')], [[], 1]);
});

test('offline stops the workout upload and keeps everything pending', async () => {
  reset('a2');
  await insertActivity(done('offline-1', 'a2'));
  remote.down = { code: '', status: 0 };
  await assert.rejects(syncActivities('a2'), /Sem ligação à conta/);
  assert.equal(await dirty('activities', 'offline-1'), 1);
});

test('a recording in progress blocks a second one', async () => {
  await insertActivity(newActivity('c1', 's1', 'run', Date.now()));
  await assert.rejects(insertActivity(newActivity('c2', 's1', 'run', Date.now())), /em curso/);
});
