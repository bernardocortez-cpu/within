// Lives a whole account through a server that is running, with a real Supabase behind it, and deletes it:
//   SERVER_URL=… SUPABASE_URL=… SUPABASE_PUBLISHABLE_KEY=… SUPABASE_SECRET_KEY=… npm run check
// Makes two accounts of its own with invented data and removes them at the end. It touches no other account, so it can
// also check a server that people already use.
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { createClient } from '@supabase/supabase-js';

const need = (name: string) => process.env[name]?.trim() || assert.fail(`${name} is missing`);
const server = need('SERVER_URL').replace(/\/+$/, ''), supabaseUrl = need('SUPABASE_URL'), publicKey = need('SUPABASE_PUBLISHABLE_KEY');
const quiet = { auth: { persistSession: false, autoRefreshToken: false } };
const admin = createClient(supabaseUrl, need('SUPABASE_SECRET_KEY'), quiet);
const TABLES = { within_wellness: 'user_id', within_activities: 'user_id', within_activity_settings: 'user_id', within_wellness_purges: 'user_id', client_diagnostics: 'user_id',
  within_cycle_shares: 'owner', within_cycle_invites: 'owner', within_cycle_code_attempts: 'user_id' } as const;
const PHOTOS = 'horus-profile-photos';
const PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==', 'base64');

async function person(name: string) {
  const email = `check-${randomUUID()}@example.com`, password = randomUUID();
  const { data, error } = await admin.auth.admin.createUser({ email, password, email_confirm: true, user_metadata: { full_name: name } });
  if (error) throw error;
  const client = createClient(supabaseUrl, publicKey, quiet);
  const session = await client.auth.signInWithPassword({ email, password });
  if (session.error) throw session.error;
  const id = data.user.id, token = session.data.session.access_token;
  return {
    id, email, password, client,
    async ask(method: string, path: string, body?: unknown) {
      const answer = await fetch(`${server}/v1${path}`, { method, headers: { authorization: `Bearer ${token}`, ...(body === undefined ? {} : { 'content-type': 'application/json' }) }, ...(body === undefined ? {} : { body: JSON.stringify(body) }) });
      const text = await answer.text();
      return { status: answer.status, body: text ? JSON.parse(text) : null };
    },
  };
}
const remains = async (id: string) => {
  const left: Record<string, number> = {};
  for (const [table, column] of Object.entries(TABLES)) {
    const { count, error } = await admin.from(table).select('*', { count: 'exact', head: true }).eq(column, id);
    if (error) throw new Error(`${table}: ${error.message || error.code}`);
    left[table] = count!;
  }
  const { data, error } = await admin.storage.from(PHOTOS).list(id);
  if (error) throw error;
  return { ...left, photos: data.length };
};
const step = (text: string) => console.log(`ok  ${text}`);

const made: string[] = [];
try {
  const ana = await person('Ana Teste'); made.push(ana.id);
  const rui = await person('Rui Teste'); made.push(rui.id);
  const now = Date.now(), today = new Date().toISOString().slice(0, 10);
  const document = (owner: string, kind: string, data: unknown, id: string = randomUUID()) => ({ id, owner, kind, version: 1, updatedAt: now, deletedAt: null, data });
  step('two accounts signed in');

  const water = document(ana.id, 'water', { date: today, amountMl: 250 });
  const cycle = [document(ana.id, 'cycle-settings', { enabled: true, cycleDays: 28 }), document(ana.id, 'cycle-day', { date: today, flow: 'light', symptoms: [], note: '' })];
  assert.equal((await ana.ask('POST', '/wellness/purges', { kinds: ['cycle-day'], at: now - 1000 })).status, 204);
  assert.deepEqual((await ana.ask('POST', '/wellness', { documents: [water, ...cycle] })).body, { results: Array(3).fill({ status: 'ok' }) });
  const run = { id: randomUUID(), owner: ana.id, status: 'completed', sport: 'run', pointCount: 1, updatedAt: now, deletedAt: null };
  assert.deepEqual((await ana.ask('PUT', `/activities/${run.id}`, { data: run, track: null })).body, { status: 'need_track' });
  assert.deepEqual((await ana.ask('PUT', `/activities/${run.id}`, { data: run, track: [{ latitude: 1 }] })).body, { status: 'ok' });
  assert.equal((await ana.ask('PUT', '/activity-settings', { goal: 10, weight: 60, time_h: null, energy_kcal: null })).status, 204);
  assert.equal((await ana.ask('POST', '/diagnostics', { platform: 'ios', events: [{ event: 'check', at: now }] })).status, 204);
  assert.equal((await ana.ask('GET', '/wellness/changes')).body.rows.length, 3);
  const scopes = { fertile: true, symptoms: true, pill: false, sex: false };
  const { code } = (await ana.ask('POST', '/cycle-share/invite', scopes)).body;
  assert.equal((await rui.ask('POST', '/cycle-share/accept', { code: 'WRONG' })).body.status, 'invalid');
  assert.equal((await rui.ask('POST', '/cycle-share/accept', { code })).body.status, 'ok');
  assert.equal((await rui.ask('GET', '/cycle-share/view')).body.view.name, 'Ana Teste');
  const ruiWater = document(rui.id, 'water', { date: today, amountMl: 1 });
  await rui.ask('POST', '/wellness', { documents: [ruiWater] });
  for (const who of [ana, rui]) {
    const { error } = await who.client.storage.from(PHOTOS).upload(`${who.id}/avatar-${now}.png`, PNG, { contentType: 'image/png' });
    if (error) throw error;
    // As an old version of the app could have left it, one folder down.
    await admin.storage.from(PHOTOS).upload(`${who.id}/old/avatar-1.png`, PNG, { contentType: 'image/png' });
  }
  assert.ok((await rui.client.storage.from(PHOTOS).upload(`${ana.id}/avatar-2.png`, PNG, { contentType: 'image/png' })).error);
  step('every kind of data stored, a cycle shared, photos sent');

  assert.deepEqual((await rui.ask('GET', '/wellness/changes')).body.rows.map((row: { id: string }) => row.id), [ruiWater.id]);
  assert.equal((await rui.ask('GET', `/activities/${run.id}/track`)).status, 404);
  // With the name of somebody else it is refused. With their id it is a record of the account that sent it, and theirs stays as it was.
  assert.deepEqual((await rui.ask('POST', '/wellness', { documents: [water, { ...water, owner: rui.id, data: { amountMl: 1 } }] })).body.results, [{ status: 'rejected', code: '42501' }, { status: 'ok' }]);
  assert.deepEqual((await ana.ask('GET', '/wellness/changes')).body.rows.find((row: { id: string }) => row.id === water.id).data, water);
  assert.equal((await rui.client.from('within_wellness').select('id').eq('user_id', ana.id)).data?.length, 0);
  assert.ok((await rui.client.storage.from(PHOTOS).download(`${ana.id}/avatar-${now}.png`)).error);
  step('one account does not reach the other, through the server or around it');

  const before = await remains(ana.id);
  for (const [table, count] of Object.entries(before)) if (!['within_cycle_invites', 'within_cycle_code_attempts'].includes(table)) assert.ok(count > 0, `${table} has something to delete`);
  const { status, body } = await ana.ask('POST', '/account/deletion', {});
  assert.deepEqual([status, body], [200, { deleted: true }]);
  made.shift();
  const after = await remains(ana.id);
  assert.ok(Object.values(after).every(count => count === 0), JSON.stringify(after));
  assert.equal((await admin.auth.admin.getUserById(ana.id)).error?.status, 404);
  assert.ok((await ana.client.auth.signInWithPassword({ email: ana.email, password: ana.password })).error);
  step(`account deleted: nothing left in ${Object.keys(after).length} places`);

  // The session was signed before the account ended, and its signature is still good.
  assert.deepEqual((await ana.ask('POST', '/wellness', { documents: [document(ana.id, 'water', { date: today, amountMl: 1 })] })).body.results?.[0]?.status, 'rejected');
  assert.equal((await ana.ask('POST', '/account/deletion', {})).status, 401);
  assert.ok(Object.values(await remains(ana.id)).every(count => count === 0));
  step('its old session cannot write anything back');

  assert.equal((await rui.ask('GET', '/wellness/changes')).body.rows.length, 2);
  assert.equal((await rui.ask('GET', '/cycle-share/view')).body.view, null);
  assert.ok((await remains(rui.id)).photos > 0);
  step('the other account kept its things and lost only what was shared with it');
  await rui.client.auth.signOut();
  assert.equal((await rui.ask('POST', '/account/deletion', {})).status, 401, 'a closed session cannot delete the account');
  step('a closed session cannot delete an account');
} finally {
  for (const id of made) {
    const { data } = await admin.storage.from(PHOTOS).list(id);
    if (data?.length) await admin.storage.from(PHOTOS).remove(data.map(file => `${id}/${file.name}`));
    const { data: old } = await admin.storage.from(PHOTOS).list(`${id}/old`);
    if (old?.length) await admin.storage.from(PHOTOS).remove(old.map(file => `${id}/old/${file.name}`));
    await admin.auth.admin.deleteUser(id);
  }
}
