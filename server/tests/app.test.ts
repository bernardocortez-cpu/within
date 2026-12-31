// The same story, lived by the real sync code of the app on simulated phones, once through Supabase's own API and once
// through this server. In the end every phone and the database must hold exactly the same.
import assert from 'node:assert/strict';
import { after, before, beforeEach, test } from 'node:test';
import { contents, startPhone, stored, type Phone, type Way } from './phones.ts';
import { A, B, record, startStack, uuid, type Stack } from './stack.ts';

const canCompare = Boolean(process.env.POSTGREST_BIN);
let stack: Stack;
before(async () => { stack = await startStack({ limits: { perPerson: 100_000, perAddress: 100_000 } }); });
after(async () => { await stack?.stop(); });
beforeEach(async () => { await stack.clear(); });

// Yesterday, so that no phone is ahead of the server unless a test says so.
const START = Date.parse(`${new Date(Date.now() - 86_400_000).toISOString().slice(0, 10)}T09:00:00Z`);
const today = new Date(START).toISOString().slice(0, 10);
const track = (count: number, from: number) => Array.from({ length: count }, (_, i) => ({ latitude: 38.7 + i / 1e5, longitude: -9.1 - i / 3e5, altitude: i % 3 ? 12.34 + i / 7 : null, accuracy: 4.5, altitudeAccuracy: null,
  timestamp: from + i * 1000, speed: i % 5 ? 2.71828 : null, segment: 0, distanceM: i * 2.7, elapsedMs: i * 1000 }));
const run = (id: string, owner: string, at: number, points: ReturnType<typeof track> = []) => ({ id, owner, sport: 'run', title: 'Corrida 🏃', notes: '', startedAt: at, endedAt: at + 600_000, status: 'completed', activeMs: 600_000, resumedAt: null, segment: 0,
  distanceM: points.at(-1)?.distanceM ?? 0, ascentM: 0, altitudeAnchor: null, lastPoint: points.at(-1) ?? null, pointCount: points.length, updatedAt: at, weightKg: null, effort: null, deletedAt: null });
const runId = (n: number) => `10000000-0000-4000-b000-${String(n).padStart(12, '0')}`;
const SYNC = ['wellness/sync', 'syncWellness'] as const, SYNC_RUNS = ['activity/sync', 'syncActivities'] as const, STORE = 'wellness/store', RUNS = 'activity/store';
const day = (more: object = {}) => ({ date: today, flow: 'heavy', symptoms: ['cramps'], note: 'só para mim', source: 'manual', pill: 'taken', ...more });

/** When a share began is the time of the database, different in every run. */
const withoutServerTime = (value: unknown) => value === undefined ? value : JSON.parse(JSON.stringify(value), (key, inner) => key === 'since' ? typeof inner : inner);
/** What the app answered and what a sync said, or the words of the error the person would read. */
const said = (answer: Promise<unknown>) => answer.then(value => ({ value: withoutServerTime(value) }), (error: Error) => ({ error: error.message }));

async function story(ways: [Way, Way, Way], disturb?: (moment: string, phones: Phone[]) => Promise<void>) {
  const moment = async (name: string) => { await disturb?.(name, [one, two, partner]); };
  const log: unknown[] = [], note = async (what: string, answer: Promise<unknown>) => { log.push([what, await said(answer)]); };
  const [one, two, partner] = await Promise.all([startPhone(stack, '1', ways[0], START), startPhone(stack, '2', ways[1], START), startPhone(stack, '3', ways[2], START)]);
  // Each step has its own minute, so that who edited last never depends on how many requests were made before.
  let minute = 0;
  const step = async () => { minute++; for (const phone of [one, two, partner]) await phone.order('set', { clock: START + minute * 60_000 }); };
  try {
    await one.signIn(A); await two.signIn(A); await partner.signIn(B);
    await moment('start');

    // A phone with a long history to send: more than a page, small and large records.
    for (let i = 0; i < 230; i++) await one.call(STORE, 'saveDocument', A, 'water', { date: today, amountMl: 100 + i });
    await one.call(STORE, 'saveDocument', A, 'weight', { date: today, kg: 70.35 });
    await one.call('cycle/store', 'saveCycleSettings', A, { enabled: true, consentAt: START, cycleDays: 28, periodDays: 5, healthImport: false });
    await one.call('cycle/store', 'saveCycleDay', A, day());
    await note('first upload', one.call(...SYNC, A));
    await note('nothing new', one.call(...SYNC, A));
    await note('second phone', two.call(...SYNC, A));
    await note('second phone again', two.call(...SYNC, A));

    await step(); await moment('conflicts');
    const documents = await one.call(STORE, 'listDocuments', A, 'water') as { id: string }[];
    const [first, second, third, fourth] = documents.map(item => item.id).sort() as [string, string, string, string];
    // Both edit the same records without a connection. The newest edit stays, whoever syncs first.
    await one.order('change', { id: first, owner: A, kind: 'water', fields: { amountMl: 1 } });
    await two.order('change', { id: second, owner: A, kind: 'water', fields: { amountMl: 2 } });
    await step();
    await two.order('change', { id: first, owner: A, kind: 'water', fields: { amountMl: 3 } });
    await one.order('change', { id: second, owner: A, kind: 'water', fields: { amountMl: 4 } });
    await one.call(STORE, 'removeDocument', third, A);
    await two.order('change', { id: fourth, owner: A, kind: 'water', fields: { amountMl: 5 } });
    await step();
    await one.call(STORE, 'removeDocument', fourth, A);
    await note('one after conflicts', one.call(...SYNC, A));
    await note('two after conflicts', two.call(...SYNC, A));
    await note('one once more', one.call(...SYNC, A));

    await step(); await moment('refusals');
    // The phone counts letters and the account counts bytes: this one stays here and the others go.
    await one.call(STORE, 'saveDocument', A, 'water', { date: today, amountMl: 1, extra: 'é'.repeat(600_000) });
    await one.call(STORE, 'saveDocument', A, 'water', { date: today, amountMl: 999 });
    await note('one refused', one.call(...SYNC, A));
    await one.sql("DELETE FROM wellness_documents WHERE length(body)>500000");

    await step(); await moment('workouts');
    const long = track(3000, START);
    await one.call(RUNS, 'insertActivity', run(runId(1), A, START, long), long);
    await one.call(RUNS, 'insertActivity', run(runId(2), A, START + 1));
    await one.call(RUNS, 'saveSettings', A, 42.5, 70.25, 3.5, null);
    await note('workouts', one.call(...SYNC_RUNS, A));
    await note('workouts on two', two.call(...SYNC_RUNS, A));
    await note('route on two', two.call('activity/sync', 'loadDisplayTrack', runId(1), A, 3000, true));
    await step();
    await two.order('changeActivity', { id: runId(1), owner: A, fields: { title: 'Título novo' } });
    await one.order('changeActivity', { id: runId(2), owner: A, fields: { deletedAt: START + 5 } });
    await two.call(RUNS, 'saveSettings', A, null, 71, null, 900);
    await step();
    await two.order('changeActivity', { id: runId(2), owner: A, fields: { title: 'editado depois de apagado' } });
    await note('one deletes', one.call(...SYNC_RUNS, A));
    await note('two edits', two.call(...SYNC_RUNS, A));
    await note('one gets both', one.call(...SYNC_RUNS, A));
    await step();
    await one.order('changeActivity', { id: runId(2), owner: A, fields: { deletedAt: null, restoredAt: START + 9 } });
    await note('one restores', one.call(...SYNC_RUNS, A));
    await note('two gets it back', two.call(...SYNC_RUNS, A));

    await step(); await moment('sharing');
    const scopes = { fertile: true, symptoms: true, pill: false, sex: false };
    await note('status before', one.call('partner/api', 'shareStatus'));
    await note('nothing shared', partner.call('partner/api', 'sharedView'));
    const invite = await one.call('partner/api', 'createInvite', A, scopes);
    log.push(['invite', invite.status, invite.code.length]);
    await note('own code', one.call('partner/api', 'acceptCode', invite.code));
    await note('wrong code', partner.call('partner/api', 'acceptCode', 'AAAAAAAAAA'));
    await note('accept', partner.call('partner/api', 'acceptCode', invite.code));
    await note('used code', two.call('partner/api', 'acceptCode', invite.code));
    await note('view', partner.call('partner/api', 'sharedView'));
    await one.call('partner/api', 'setScopes', { ...scopes, pill: true, symptoms: false });
    await note('other view', partner.call('partner/api', 'sharedView'));
    await note('status after', one.call('partner/api', 'shareStatus'));
    const shared = await stored(stack);

    await step(); await moment('deleting');
    // Deleted for good on one phone, with a day waiting to be sent on the other.
    await two.order('changeActivity', { id: runId(1), owner: A, fields: { notes: 'n' } });
    await two.call('cycle/store', 'saveCycleDay', A, day({ flow: 'light' }));
    await step();
    await note('delete the cycle', one.call('cycle/store', 'deleteCycleData', A));
    await note('two after deleting', two.call(...SYNC, A));
    await note('one after deleting', one.call(...SYNC, A));
    await note('view after deleting', partner.call('partner/api', 'sharedView'));
    await note('end', partner.call('partner/api', 'endShare', 'partner'));
    await note('partner has nothing', partner.call(...SYNC, B));

    await step(); await moment('end');
    for (const phone of [one, two, one, two]) { await note('last', phone.call(...SYNC, A)); await note('last', phone.call(...SYNC_RUNS, A)); }
    return { log, shared, database: await stored(stack), one: await contents(one), two: await contents(two), partner: await contents(partner), requests: [...await one.order('takeRequests'), ...await two.order('takeRequests'), ...await partner.order('takeRequests')] as string[] };
  } finally {
    for (const phone of [one, two, partner]) phone.stop();
  }
}
type Told = Awaited<ReturnType<typeof story>>;
/** Compared part by part: a difference then says where it is. */
function same(actual: Told, expected: Told) {
  for (const [i, line] of expected.log.entries()) assert.deepEqual(actual.log[i], line, `answer ${i}`);
  for (const part of ['shared', 'database', 'one', 'two', 'partner'] as const) for (const [name, rows] of Object.entries(expected[part])) assert.deepEqual((actual[part] as Record<string, unknown>)[name], rows, `${part}: ${name}`);
}

const server: Way = { server: true }, direct: Way = { server: false };
let before_: Told, now: Told;

test('the story ends well through the server', async () => {
  now = await story([server, server, server]);
  assert.ok(now.requests.length > 0 && now.requests.every(line => line.startsWith('server ')), 'nothing went the old way');
  assert.ok(now.one.documents.length > 200);
  // Except the route: only the phone that recorded it keeps every point.
  assert.deepEqual({ ...now.one, points: null }, { ...now.two, points: null }, 'both phones hold the same');
  assert.equal([...now.one.documents, ...now.one.activities].filter(row => row.dirty).length, 0);
  assert.equal(now.database.documents.filter(row => row.kind.startsWith('cycle')).length, 0);
});

test('and exactly like the version of the app before the server', { skip: !canCompare }, async () => {
  before_ = await story(Array(3).fill(process.env.OLD_APP ? { root: process.env.OLD_APP, server: false } : direct) as [Way, Way, Way]);
  assert.ok(before_.requests.every(line => line.startsWith('direct ')));
  same(now, before_);
  console.log(`requests: ${before_.requests.length} before, ${now.requests.length} through the server`);
});

test('and like the new version without a server', { skip: !canCompare }, async () => { same(await story([direct, direct, direct]), before_); });

test('what is deleted for good also leaves a phone whose clock is ahead, and what is written after it stays', async () => {
  const phones = await Promise.all(['1', '2'].map(seed => startPhone(stack, seed, server, START)));
  try {
    const [one, ahead] = phones as [Phone, Phone];
    for (const phone of phones) await phone.signIn(A);
    await ahead.order('set', { clock: START + 5 * 60_000 });
    await ahead.call('cycle/store', 'saveCycleDay', A, day());
    await ahead.call(...SYNC, A); await one.call(...SYNC, A);
    await one.call('cycle/store', 'deleteCycleData', A);
    await one.order('set', { clock: START + 60_000 });
    await one.call('cycle/store', 'saveCycleDay', A, day({ flow: 'light' }));
    await one.call(...SYNC, A);
    for (let i = 0; i < 2; i++) {
      assert.equal(await ahead.call(...SYNC, A), i === 0);
      assert.deepEqual((await contents(ahead)).documents.map(row => row.body.data.flow), ['light']);
    }
  } finally { for (const phone of phones) phone.stop(); }
});

test('deleting for good with a clock ahead: what is written next stays, and deleting again still reaches every phone', async () => {
  const phones = await Promise.all(['1', '2'].map(seed => startPhone(stack, seed, server, START)));
  try {
    const [ahead, one] = phones as [Phone, Phone];
    for (const phone of phones) await phone.signIn(A);
    await ahead.order('set', { clock: Date.now() + 2 * 3_600_000 });
    await ahead.call('cycle/store', 'deleteCycleData', A);
    await one.order('set', { clock: Date.now() });
    await one.call('cycle/store', 'saveCycleDay', A, day());
    for (const phone of [one, ahead, one]) await phone.call(...SYNC, A);
    for (const phone of phones) assert.equal((await contents(phone)).documents.length, 1, 'nothing is lost in silence');
    await ahead.call('cycle/store', 'saveCycleDay', A, day({ flow: 'light' }));
    await ahead.call(...SYNC, A); await one.call(...SYNC, A);
    // The clock is put right, so this deletion says it is from before the day it deletes, and from before the other one.
    await ahead.order('set', { clock: START });
    await ahead.call('cycle/store', 'deleteCycleData', A);
    await one.call(...SYNC, A);
    assert.equal((await contents(one)).documents.length, 0);
  } finally { for (const phone of phones) phone.stop(); }
});

test('phones on both ways at the same time understand each other', { skip: !canCompare }, async () => {
  same(await story([direct, server, server]), before_); await stack.clear();
  same(await story([server, direct, direct]), before_);
});

test('the server disappearing half way changes nothing for anyone', { skip: !canCompare }, async () => {
  for (const network of ['server-down', 'bad-gateway', 'no-routes']) {
    await stack.clear();
    const told = await story([server, server, server], async (moment, phones) => { if (moment === 'conflicts') for (const phone of phones) await phone.order('set', { network }); });
    same(told, before_);
    const failed = told.requests.filter(line => line.startsWith('server ')).length, old = told.requests.filter(line => line.startsWith('direct ')).length;
    assert.ok(old > 10 && failed > 0, network);
  }
});

test('answers that get lost are not records that get lost', { skip: !canCompare }, async () => {
  const told = await story([server, server, server], async (moment, phones) => {
    for (const phone of phones) await phone.order('set', { network: moment === 'conflicts' || moment === 'workouts' ? 'answers-lost' : 'ok' });
  });
  same(told, before_);
});

test('a cycle that began again stays on the phone while the download fails', async () => {
  const phone = await startPhone(stack, '1', server, START);
  try {
    await phone.signIn(A);
    await phone.call('cycle/store', 'saveCycleSettings', A, { enabled: true, consentAt: START, cycleDays: 28, periodDays: 5, healthImport: true });
    await phone.call('cycle/store', 'saveCycleDay', A, day());
    await phone.call(...SYNC, A);
    // Deleted once, long before: a phone that has just updated the app sees it for the first time.
    await stack.admin.query(`insert into public.within_wellness_purges values ('${A}', 'cycle-day', 1000), ('${A}', 'cycle-settings', 1000)`);
    await stack.admin.query('revoke select on public.within_wellness from authenticated');
    try { await assert.rejects(phone.call(...SYNC, A)); } finally { await stack.admin.query('grant select on public.within_wellness to authenticated'); }
    assert.equal((await contents(phone)).documents.length, 2);
    // Both were downloaded long ago: what changed since then does not have them.
    await phone.sql("UPDATE sync_state SET value=json_set(value,'$.at','2100-01-01T00:00:00+00:00') WHERE name='within_wellness'");
    await phone.call(...SYNC, A);
    assert.equal((await contents(phone)).documents.length, 2);
    assert.equal((await phone.sql("SELECT name FROM sync_state WHERE name LIKE 'purge %'")).length, 2);
  } finally { phone.stop(); }
});

test('deleting for good never reaches the account that signed in meanwhile', async () => {
  const phone = await startPhone(stack, '1', server, START);
  try {
    await phone.signIn(B);
    await phone.call('cycle/store', 'saveCycleDay', B, day());
    await phone.call(...SYNC, B);
    await assert.rejects(phone.call('cycle/store', 'deleteCycleData', A));
    assert.equal((await stack.admin.query(`select 1 from public.within_wellness where user_id = '${B}' and kind = 'cycle-day'`)).rowCount, 1);
  } finally { phone.stop(); }
});

test('a batch refused whole goes one by one, also when it is all cycle days', async () => {
  const phone = await startPhone(stack, '1', server, START);
  try {
    await phone.signIn(A);
    for (let i = 1; i <= 25; i++) await phone.call('cycle/store', 'saveCycleDay', A, day({ date: new Date(START - i * 86_400_000).toISOString().slice(0, 10) }));
    const days = await phone.call(STORE, 'listDocuments', A) as { id: string; updatedAt: number }[];
    // Another phone wrote large newer versions of all but one: together they are too much for one answer.
    for (const made of days.slice(1)) await stack.admin.query('insert into public.within_wellness (id, user_id, kind, data) values ($1, $2, $3, $4)', [made.id, A, 'cycle-day', { ...made, updatedAt: made.updatedAt + 1000, extra: 'x'.repeat(100_000) }]);
    await phone.call(...SYNC, A);
    assert.equal((await stored(stack)).documents.length, 25, 'the one that is new got there');
    assert.equal((await contents(phone)).documents.filter(row => row.dirty).length, 0);
  } finally { phone.stop(); }
});

test('goals changed on one phone reach another whose clock is ahead', async () => {
  const phones = await Promise.all(['1', '2'].map(seed => startPhone(stack, seed, server, START)));
  try {
    const [one, ahead] = phones as [Phone, Phone];
    for (const phone of phones) await phone.signIn(A);
    await ahead.order('set', { clock: Date.now() + 60 * 60_000 });
    await ahead.call(RUNS, 'saveSettings', A, 10, 60, null, null); await ahead.call(...SYNC_RUNS, A);
    await one.call(...SYNC_RUNS, A);
    await one.call(RUNS, 'saveSettings', A, 20, 61, 2, 500); await one.call(...SYNC_RUNS, A);
    await ahead.call(...SYNC_RUNS, A);
    const { goal, weight, goalTimeH, goalEnergyKcal } = await ahead.call(RUNS, 'getSettings', A) as Record<string, number>;
    assert.deepEqual([goal, weight, goalTimeH, goalEnergyKcal], [20, 61, 2, 500]);
  } finally { for (const phone of phones) phone.stop(); }
});

test('two edits given the same moment, after one from a phone with a clock ahead, end up equal everywhere', async () => {
  const phones = await Promise.all(['1', '2', '3'].map(seed => startPhone(stack, seed, server, START)));
  try {
    const [ahead, one, two] = phones as [Phone, Phone, Phone];
    for (const phone of phones) await phone.signIn(A);
    await ahead.order('set', { clock: START + 3_600_000 });
    const { id } = await ahead.call(STORE, 'saveDocument', A, 'water', { date: today, amountMl: 100 }) as { id: string };
    await ahead.call(RUNS, 'insertActivity', run(runId(1), A, START + 3_600_000));
    for (const phone of phones) { await phone.call(...SYNC, A); await phone.call(...SYNC_RUNS, A); }
    for (const [phone, amountMl] of [[one, 200], [two, 300]] as const) {
      await phone.order('change', { id, owner: A, kind: 'water', fields: { amountMl } });
      await phone.order('changeActivity', { id: runId(1), owner: A, fields: { title: `${amountMl}` } });
    }
    for (const phone of [one, two, one, ahead]) { await phone.call(...SYNC, A); await phone.call(...SYNC_RUNS, A); }
    for (const phone of phones) {
      const { documents, activities } = await contents(phone);
      assert.deepEqual([documents[0]!.body.data.amountMl, documents[0]!.dirty, activities[0]!.body.title, activities[0]!.dirty], [300, 0, '300', 0]);
    }
    assert.equal(await one.call(...SYNC, A), false, 'and then nothing changes any more');
    assert.equal(await one.call(...SYNC_RUNS, A), false);
  } finally { for (const phone of phones) phone.stop(); }
});

const ways: [string, Way][] = [['the server', server], ...(canCompare ? [['Supabase\'s API', direct] as [string, Way]] : [])];
/** Holds what the phone asks of the database, does something on the phone meanwhile, and lets it go on. */
async function meanwhile(lock: string, asked: () => Promise<unknown>, work: () => Promise<unknown>, requests = 2) {
  const blocker = await stack.admin.connect();
  try {
    await blocker.query('begin'); await blocker.query(lock);
    const answer = asked().catch(() => undefined);
    // By default its records and its workouts, which go at the same time.
    for (let i = 0; i < 100 && (await stack.admin.query("select 1 from pg_stat_activity where wait_event_type = 'Lock'")).rowCount! < requests; i++) await new Promise(resolve => setTimeout(resolve, 20));
    await work();
    await blocker.query('commit');
    await answer;
  } finally { blocker.release(); }
}
const SENDING = `select pg_advisory_xact_lock(hashtextextended('${A}', 0))`, DOWNLOADING = 'lock table public.within_wellness, public.within_activities in access exclusive mode';

test('what is edited while the phone sends or downloads is never lost', async t => {
  for (const [name, way] of ways) await t.test(name, async () => {
    await stack.clear();
    const phone = await startPhone(stack, '1', way, START);
    try {
      await phone.signIn(A);
      const { id } = await phone.call(STORE, 'saveDocument', A, 'water', { date: today, amountMl: 1 }) as { id: string };
      await phone.call(RUNS, 'insertActivity', run(runId(1), A, START));
      const edit = (n: number, at = START) => async () => {
        await phone.order('change', { id, owner: A, kind: 'water', fields: { amountMl: n } });
        await phone.order('changeActivity', { id: runId(1), owner: A, fields: { title: `${n}`, updatedAt: at } });
      };
      const shown = async () => { const { documents, activities } = await contents(phone); return [documents[0]!.body.data.amountMl, Number(activities[0]!.body.title)]; };
      const there = async () => { const { documents, activities } = await stored(stack); return [documents[0]!.data.data.amountMl, Number(activities[0]!.data.title)]; };
      const both = async () => { await Promise.all([phone.call(...SYNC, A), phone.call(...SYNC_RUNS, A)]); };
      // Another phone writes a version of its own, a while ago for the database and followed by something else.
      const other = async (n: number, at: number) => {
        await stack.admin.query('alter table public.within_wellness disable trigger within_wellness_updated; alter table public.within_activities disable trigger within_activities_updated');
        await stack.admin.query(`update public.within_wellness set updated_at = now() - interval '10 minutes', data = jsonb_set(jsonb_set(data, '{data,amountMl}', '${n}'), '{updatedAt}', '${at}') where id = '${id}'`);
        await stack.admin.query(`update public.within_activities set updated_at = now() - interval '10 minutes', data = jsonb_set(jsonb_set(data, '{title}', '"${n}"'), '{updatedAt}', '${at}') where id = '${runId(1)}'`);
        await stack.admin.query('alter table public.within_wellness enable trigger within_wellness_updated; alter table public.within_activities enable trigger within_activities_updated');
      };

      await meanwhile(SENDING, both, edit(2));
      await both();
      assert.deepEqual([await shown(), await there()], [[2, 2], [2, 2]], 'edited while it was being sent');

      await phone.order('set', { clock: START + 60_000 }); await edit(3, START + 60_000)();
      await other(4, START + 120_000);
      await phone.order('set', { clock: START + 180_000 });
      await meanwhile(SENDING, both, edit(5, START + 180_000));
      await both();
      assert.deepEqual([await shown(), await there()], [[5, 5], [5, 5]], 'edited while a version in between came back');

      // A newer version arrives just when this one is edited, by a clock that is behind.
      await other(6, START + 3_600_000);
      for (const [n, table] of [[1, 'within_wellness'], [2, 'within_activities']] as const) await stack.admin.query(`insert into public.${table} (id, user_id, ${n === 1 ? 'kind, ' : ''}data) select '${uuid(n)}', user_id, ${n === 1 ? 'kind, ' : ''}jsonb_set(data, '{id}', '"${uuid(n)}"') from public.${table} limit 1`);
      await phone.sql("UPDATE sync_state SET value=json_set(value,'$.at','2020-01-01T00:00:00+00:00') WHERE name LIKE 'within%'");
      await meanwhile(DOWNLOADING, both, edit(7, START + 180_000));
      await both();
      const { documents, activities } = await contents(phone);
      assert.deepEqual([documents.find(row => row.id === id)!.body.data.amountMl, activities.find(row => row.id === runId(1))!.body.title], [6, '6'], 'the newer one is not forgotten');
    } finally { phone.stop(); }
  });
});

test('a download misses nothing: what was stored late, and everything again after a week or an update of the app', async t => {
  for (const [name, way] of ways) await t.test(name, async () => {
    await stack.clear();
    const phone = await startPhone(stack, '1', way, START);
    try {
      await phone.signIn(A);
      const add = (n: number, ago: string) => stack.admin.query(`insert into public.within_wellness (id, user_id, kind, data, updated_at) values ($1, $2, 'water', $3, now() - interval '${ago}')`,
        [uuid(n), A, { ...record(A, uuid(n), START, 'water', { date: today, amountMl: n }) }]);
      const has = async () => { await phone.call(...SYNC, A); return (await contents(phone)).documents.length; };
      await add(1, '0 seconds'); assert.equal(await has(), 1);
      // Dated when its write began, before the last row this phone has.
      await add(2, '40 seconds'); assert.equal(await has(), 2);
      await add(3, '1 hour'); assert.equal(await has(), 2, 'only what changed is asked for');
      await phone.sql("UPDATE sync_state SET value=json_set(value,'$.version','before')"); assert.equal(await has(), 3);
      await add(4, '1 hour'); await phone.order('set', { clock: START + 7.5 * 86_400_000 }); assert.equal(await has(), 4);
    } finally { phone.stop(); }
  });
});

test('somebody else signing in between two pages of a download takes nothing from the phone', { skip: !canCompare }, async () => {
  // Through Supabase's API: what it answers to the new session, about the account before, is an empty page.
  const phone = await startPhone(stack, '1', direct, START);
  try {
    await phone.signIn(A);
    await phone.call('cycle/store', 'saveCycleDay', A, day());
    await phone.call(...SYNC, A);
    await stack.admin.query(`insert into public.within_wellness (id, user_id, kind, data, updated_at) select i, '${A}', 'water', jsonb_build_object('id', i, 'owner', '${A}', 'kind', 'water', 'version', 1, 'updatedAt', ${START}, 'deletedAt', null, 'data', jsonb_build_object('date', '${today}', 'amountMl', 100)), now() - interval '1 hour'
      from (select gen_random_uuid() as i from generate_series(1, 200)) ids`);
    // Seen for the first time, so everything is downloaded, and what the account does not have leaves the phone.
    await stack.admin.query(`insert into public.within_wellness_purges values ('${A}', 'cycle-day', 1000)`);
    await meanwhile(DOWNLOADING, () => phone.call(...SYNC, A), () => phone.signIn(B), 1);
    assert.deepEqual((await contents(phone)).documents.map(row => row.kind), ['cycle-day']);
  } finally { phone.stop(); }
});

test('while the app is open it syncs when something waits, and every five minutes', async () => {
  const phone = await startPhone(stack, '1', server, START);
  try {
    await phone.signIn(A);
    const due = async (what: string, ago = 0) => phone.call('sync/pull', 'syncIsDue', A, what, START - ago);
    assert.deepEqual([await due('wellness'), await due('activities')], [false, false]);
    assert.deepEqual([await due('wellness', 5 * 60_000), await due('wellness', -60_000)], [true, true], 'after a while, or when the clock went back');
    await phone.call(RUNS, 'saveSettings', A, 10, 60);
    assert.deepEqual([await due('wellness'), await due('activities')], [false, true]);
    await phone.call(STORE, 'saveDocument', A, 'water', { date: today, amountMl: 1 });
    assert.equal(await due('wellness'), true);
  } finally { phone.stop(); }
});

test('goals from before they were sent stay when the phone first meets the account, and get there', async () => {
  const phone = await startPhone(stack, '1', server, START);
  try {
    await phone.signIn(A);
    await phone.call(RUNS, 'saveSettings', A, 10, 60, 5, 900);
    await phone.sql('UPDATE activity_settings SET dirty=0');
    await stack.admin.query(`insert into public.within_activity_settings (user_id, goal, weight) values ('${A}', 20, 61)`);
    await phone.call(...SYNC_RUNS, A);
    assert.deepEqual((await stored(stack)).settings, [{ user_id: A, goal: '20', weight: '61', time_h: '5', energy_kcal: '900' }]);
    // Removed later on another phone: now empty means removed.
    await stack.admin.query('update public.within_activity_settings set time_h = null, energy_kcal = null');
    await phone.call(...SYNC_RUNS, A);
    assert.deepEqual((await contents(phone)).goals, [{ owner: A, time_h: null, energy_kcal: null }]);
  } finally { phone.stop(); }
});

test('goals or a health day that the account refuses do not stop the rest, nor worry anyone', async () => {
  const phone = await startPhone(stack, '1', server, START);
  try {
    await phone.signIn(A);
    await phone.call(RUNS, 'saveSettings', A, 10, 60);
    await phone.sql('UPDATE activity_settings SET weight=1');
    await phone.call('cycle/store', 'saveCycleDay', A, day());
    // More bytes than an account takes in one record, which the phone does not know.
    await phone.sql("UPDATE wellness_documents SET body=json_set(body,'$.data.extra',?)", 'é'.repeat(600_000));
    await stack.admin.query('insert into public.within_activities (id, user_id, data) values ($1, $2, $3)', [runId(1), A, run(runId(1), A, START)]);
    assert.equal(await phone.call(...SYNC, A), false);
    assert.equal(await phone.call(...SYNC_RUNS, A), true, 'the workouts still come');
    const { documents, settings } = await contents(phone);
    assert.deepEqual([documents[0]!.dirty, settings[0].dirty], [1, 1]);
  } finally { phone.stop(); }
});

test('what is written after deleting for good stays, also on a phone whose clock is behind', async () => {
  const phones = await Promise.all(['1', '2'].map(seed => startPhone(stack, seed, server, START)));
  try {
    const [one, behind] = phones as [Phone, Phone];
    for (const phone of phones) await phone.signIn(A);
    await one.call('cycle/store', 'saveCycleDay', A, day());
    for (const phone of phones) await phone.call(...SYNC, A);
    await one.order('set', { clock: START + 2 * 3_600_000 });
    await one.call('cycle/store', 'deleteCycleData', A);
    await behind.call(...SYNC, A);
    assert.equal((await contents(behind)).documents.length, 0);
    await behind.call('cycle/store', 'saveCycleDay', A, day({ flow: 'light' }));
    await behind.call(...SYNC, A); await one.call(...SYNC, A);
    for (const phone of phones) assert.deepEqual((await contents(phone)).documents.map(row => row.body.data.flow), ['light']);
  } finally { for (const phone of phones) phone.stop(); }
});

test('a phone whose clock went back still saves and deletes over what it had', async () => {
  const phones = await Promise.all(['1', '2'].map(seed => startPhone(stack, seed, server, START)));
  try {
    const [one, two] = phones as [Phone, Phone], shown = async () => (await contents(two)).documents.map(row => [row.body.data.flow, Boolean(row.body.deletedAt)]);
    for (const phone of phones) await phone.signIn(A);
    await one.call('cycle/store', 'saveCycleDay', A, day());
    const { id } = (await contents(one)).documents[0]!;
    for (const phone of phones) await phone.call(...SYNC, A);
    await one.order('set', { clock: START - 3_600_000 });
    await one.call('cycle/store', 'saveCycleDay', A, day({ flow: 'light' }));
    for (const phone of phones) await phone.call(...SYNC, A);
    assert.deepEqual(await shown(), [['light', false]]);
    await one.order('set', { clock: START - 7_200_000 });
    await one.call(STORE, 'removeDocument', id, A);
    for (const phone of phones) await phone.call(...SYNC, A);
    assert.deepEqual(await shown(), [['light', true]]);
  } finally { for (const phone of phones) phone.stop(); }
});

test('goals changed while the ones before are being sent are sent too', async t => {
  for (const [name, way] of ways) await t.test(name, async () => {
    await stack.clear();
    const phone = await startPhone(stack, '1', way, START), blocker = await stack.admin.connect();
    try {
      await phone.signIn(A);
      await phone.call(RUNS, 'saveSettings', A, 10, 60);
      await blocker.query('begin'); await blocker.query('lock table public.within_activity_settings in access exclusive mode');
      const sending = phone.call(...SYNC_RUNS, A);
      for (let i = 0; i < 100 && !(await stack.admin.query("select 1 from pg_stat_activity where wait_event_type = 'Lock'")).rowCount; i++) await new Promise(resolve => setTimeout(resolve, 20));
      await phone.call(RUNS, 'saveSettings', A, 20, 60);
      await blocker.query('commit'); await sending;
      await phone.call(...SYNC_RUNS, A);
      assert.equal((await stored(stack)).settings[0].goal, '20');
      assert.equal((await contents(phone)).settings[0].goal, 20);
    } finally { blocker.release(); phone.stop(); }
  });
});

test('goals changed, or somebody else signing in, while the goals of the account are being read', async t => {
  for (const [name, way] of ways) await t.test(name, async () => {
    await stack.clear();
    await stack.admin.query(`insert into public.within_activity_settings (user_id, goal) values ('${A}', 10), ('${B}', 99)`);
    const phone = await startPhone(stack, '1', way, START);
    const reading = 'lock table public.within_activity_settings in access exclusive mode', goals = async () => (await contents(phone)).settings.map(row => [row.owner, row.goal, row.dirty]);
    try {
      await phone.signIn(A);
      await meanwhile(reading, () => phone.call(...SYNC_RUNS, A), () => phone.call(RUNS, 'saveSettings', A, 20, 60), 1);
      assert.deepEqual(await goals(), [[A, 20, 1]], 'what was just chosen here stays, to be sent');
      await phone.call(...SYNC_RUNS, A);
      assert.equal((await stored(stack)).settings.find(row => row.user_id === A)!.goal, '20');
      await stack.admin.query(`update public.within_activity_settings set goal = 30 where user_id = '${A}'`);
      await meanwhile(reading, () => phone.call(...SYNC_RUNS, A), () => phone.signIn(B), 1);
      assert.deepEqual(await goals(), [[A, 30, 0]], 'the goals of one never go to the other');
    } finally { phone.stop(); }
  });
});

test('many records of the same moment all arrive, in full requests', async t => {
  for (const [name, way] of ways) await t.test(name, async () => {
    await stack.clear();
    const phones = await Promise.all(['1', '2'].map(seed => startPhone(stack, seed, way, START)));
    try {
      const [one, two] = phones as [Phone, Phone];
      for (const phone of phones) await phone.signIn(A);
      // One statement gives all of them the same moment, and they do not fit in a page.
      await stack.admin.query(`insert into public.within_wellness (id, user_id, kind, data) select i, '${A}', 'water', jsonb_build_object('id', i, 'owner', '${A}', 'kind', 'water', 'version', 1, 'updatedAt', ${START}, 'deletedAt', null, 'data', jsonb_build_object('date', '${today}', 'amountMl', 100))
        from (select ('30000000-0000-4000-8000-' || lpad(n::text, 12, '0'))::uuid as i from generate_series(1, 450) n) ids`);
      await one.call(...SYNC, A);
      assert.equal((await contents(one)).documents.length, 450);
      await two.order('takeRequests');
      for (let i = 0; i < 50; i++) await two.call(STORE, 'saveDocument', A, 'water', { date: today, amountMl: 200 });
      await two.call(...SYNC, A);
      if (way.server) assert.equal((await two.order('takeRequests')).filter((request: string) => /POST .*wellness$/.test(request)).length, 2, '25 records in each');
      assert.equal((await contents(two)).documents.length, 500);
      for (let i = 0; i < 3; i++) await two.call(STORE, 'saveDocument', A, 'water', { date: today, amountMl: 200, extra: 'x'.repeat(450_000) });
      await two.order('takeRequests');
      await two.call(...SYNC, A);
      if (way.server) assert.equal((await two.order('takeRequests')).filter((request: string) => /POST .*wellness$/.test(request)).length, 2, 'about 1 MB in each');
    } finally { for (const phone of phones) phone.stop(); }
  });
});
