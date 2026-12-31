// What someone with an account and a modified app can learn about, or do to, another account whose id they know. Through
// the server and through Supabase's API.
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { after, before, beforeEach, test } from 'node:test';
import { contents, startPhone, stored, type Way } from './phones.ts';
import { A, B, record, startStack, token, uuid, workout, type Stack } from './stack.ts';

let stack: Stack;
before(async () => { stack = await startStack(); });
after(async () => { await stack?.stop(); });
beforeEach(async () => { await stack.clear(); });

const DAY = '2026-12-30';
/** As src/lib/stable-id.ts makes it: whoever knows the account and the date knows the id. */
const guessed = (owner: string, date = DAY) => createHash('sha256').update(`cycle-day:${owner}:${date}`).digest('hex').slice(0, 32).replace(/^(.{8})(.{4})(.{4})(.{4})/, '$1-$2-$3-$4-');
type Answer = { status: number; body: any };
async function rest(user: string, method: string, path: string, body: unknown): Promise<Answer> {
  const answer = await fetch(stack.postgrestUrl + path, { method, headers: { authorization: `Bearer ${await token(user)}`, 'content-type': 'application/json' }, body: JSON.stringify(body) });
  const text = await answer.text();
  return { status: answer.status, body: text ? JSON.parse(text) : null };
}
type Put = { record(user: string, document: ReturnType<typeof record>): Promise<Answer>; workout(user: string, data: ReturnType<typeof workout>, track?: unknown[] | null): Promise<Answer> };
const server: Put = {
  record: async (user, document) => { const { status, body } = await stack.call(user, 'POST', '/v1/wellness', { documents: [document] }); return { status, body }; },
  workout: async (user, data, track = []) => { const { status, body } = await stack.call(user, 'PUT', `/v1/activities/${data.id}`, { data, track }); return { status, body }; },
};
const direct: Put = {
  record: (user, document) => rest(user, 'POST', '/rpc/within_put_wellness', { p_id: document.id, p_kind: document.kind, p_data: document }),
  workout: (user, data, track = []) => rest(user, 'POST', '/rpc/within_put_activity', { p_id: data.id, p_data: data, p_track: track }),
};
/** Without the functions, straight to the tables, which the API also lets people do with their own rows. */
const tables: Put = {
  record: (user, { id, kind, ...data }) => rest(user, 'POST', '/within_wellness', { id, user_id: user, kind, data: { id, kind, ...data } }),
  workout: (user, data, track = []) => rest(user, 'POST', '/within_activities', { id: data.id, user_id: user, data, track }),
};
const canCompare = Boolean(process.env.POSTGREST_BIN);
const ways: [string, Put, Way][] = [['the server', server, { server: true }], ...(canCompare ? [['Supabase\'s API', direct, { server: false }] as [string, Put, Way], ['its tables', tables, { server: false }] as [string, Put, Way]] : [])];

for (const [name, put, way] of ways) {
  test(`an id that somebody else uses answers like one that nobody does, through ${name}`, async () => {
    await server.record(A, record(A, guessed(A), 5, 'cycle-day', { note: 'private' }));
    await server.workout(A, workout(A, uuid(1), 5, { pointCount: 1 }), [{ private: 1 }]);
    const nobodys = await put.record(B, record(B, guessed(A, '2026-12-29'), 1, 'cycle-day'));
    assert.deepEqual(await put.record(B, record(B, guessed(A), 1, 'cycle-day')), nobodys);
    assert.deepEqual(await put.workout(B, workout(B, uuid(1), 1)), await put.workout(B, workout(B, uuid(2), 1)));
    if (put !== tables) assert.deepEqual(await put.workout(B, workout(B, uuid(1), 2, { pointCount: 1 }), null), { status: 200, body: { status: 'need_track' } }, 'nor is the route of the other one used');
    const { documents, activities } = await stored(stack);
    assert.deepEqual(documents.filter(row => row.user_id === A).map(row => row.data), [record(A, guessed(A), 5, 'cycle-day', { note: 'private' })]);
    assert.deepEqual(activities.filter(row => row.user_id === A).map(row => row.track), [[{ private: 1 }]]);
    assert.deepEqual((await stack.call(B, 'GET', `/v1/activities/${uuid(1)}/track`)).body, { track: [] }, 'each one reads their own');
  });

  test(`an id that somebody took first is still there for its owner, through ${name}`, async () => {
    const phone = await startPhone(stack, '1', way, Date.parse(`${DAY}T09:00:00Z`));
    try {
      await put.record(B, record(B, guessed(A), 9e15, 'cycle-day'));
      await put.workout(B, workout(B, uuid(1), 9e15));
      await phone.signIn(A);
      await phone.call('cycle/store', 'saveCycleDay', A, { date: DAY, flow: 'light', symptoms: [], note: '', source: 'manual' });
      await phone.call('wellness/sync', 'syncWellness', A);
      assert.equal((await put.workout(A, workout(A, uuid(1), 1))).status < 300, true);
      const { documents, activities } = await stored(stack);
      assert.deepEqual(documents.filter(row => row.id === guessed(A)).map(row => row.user_id).sort(), [A, B]);
      assert.deepEqual(activities.map(row => row.user_id).sort(), [A, B]);
      assert.deepEqual((await contents(phone)).documents.map(row => [row.id, row.dirty]), [[guessed(A), 0]]);
      await stack.call(B, 'POST', '/v1/wellness/purges', { kinds: ['cycle-day'], at: Date.now() });
      assert.deepEqual((await stored(stack)).documents.map(row => row.user_id), [A], 'deleting theirs leaves the other');
    } finally { phone.stop(); }
  });
}

test('a row with the name of somebody else on it is refused the same way, whatever they have', { skip: !canCompare }, async () => {
  // The limits per account are checked before row level security: they answered how full the other account was, and with a
  // guessed id, whether that record was there.
  const mb = (n: number) => 'x'.repeat(n * 1_000_000), events = (n: number) => [{ event: 'x'.repeat(n) }];
  const tries: [string, () => Promise<Answer>][] = [
    ['record', () => rest(B, 'POST', '/within_wellness', { id: guessed(A), user_id: A, kind: 'cycle-day', data: { ...record(A, guessed(A), 1, 'cycle-day'), data: mb(49.5) } })],
    ['workout', () => rest(B, 'POST', '/within_activities', { id: uuid(1), user_id: A, data: { ...workout(A, uuid(1), 1), title: mb(99.5) }, track: [] })],
    ['diagnostics', () => rest(B, 'POST', '/client_diagnostics', { user_id: A, platform: 'ios', events: events(2_950_000) })],
    ['goals', () => rest(B, 'POST', '/within_activity_settings', { user_id: A, goal: 5 })],
  ];
  const ask = async () => { const said: unknown[] = []; for (const [name, send] of tries) said.push([name, await send()]); return said; };
  const empty = await ask();
  assert.deepEqual(empty.map((said: any) => [said[0], said[1].status, said[1].body.code]), tries.map(([name]) => [name, 403, '42501']));
  // Stored without compression, as the limits measure what already is there.
  await stack.admin.query('alter table public.within_wellness alter column data set storage external; alter table public.within_activities alter column data set storage external; alter table public.client_diagnostics alter column events set storage external');
  await server.record(A, record(A, uuid(3), 1, 'food', mb(0.9)));
  await server.workout(A, workout(A, uuid(4), 1, { title: mb(0.9) }));
  for (let i = 0; i < 2; i++) await stack.call(A, 'POST', '/v1/diagnostics', { platform: 'ios', events: events(75_000) });
  await stack.call(A, 'PUT', '/v1/activity-settings', { goal: 1, weight: null, time_h: null, energy_kcal: null });
  assert.deepEqual(await ask(), empty);
});
