import assert from 'node:assert/strict';
import { registerHooks } from 'node:module';
import test from 'node:test';

// Native modules the readers and the sync touch, replaced by fakes the tests control.
const fakes = (globalThis.__health = { hk: {}, saved: [] });
const stubs = {
  'react-native': `export const Linking = { openURL: async () => {} }; export const TurboModuleRegistry = { get: () => ({}) };`,
  '@kingstinct/react-native-healthkit': `const f = () => globalThis.__health.hk;
    export const queryCategorySamples = (...a) => f().category(...a); export const queryQuantitySamples = (...a) => f().samples(...a);
    export const queryStatisticsForQuantity = (...a) => f().stats(...a); export const queryWorkoutSamples = (...a) => f().workouts(...a);
    export const isHealthDataAvailableAsync = async () => true; export const WorkoutActivityType = { running: 37, walking: 52 };`,
  'expo-crypto': `export const CryptoDigestAlgorithm = { SHA256: 'x' }; export const digestStringAsync = async (_, s) => { const { createHash } = await import('node:crypto'); return createHash('sha256').update(s).digest('hex'); };`,
  '../wellness/store': `export const saveDocument = async (owner, kind, data, id) => { if (globalThis.__health.failSave?.(data)) throw new Error('disk'); globalThis.__health.saved.push({ owner, kind, data, id }); };`,
};
registerHooks({
  resolve(specifier, context, next) {
    if (stubs[specifier]) return { url: `data:text/javascript,${encodeURIComponent(stubs[specifier])}`, shortCircuit: true };
    if (specifier === './provider' && context.parentURL?.endsWith('/health/sync.ts')) {
      return { url: `data:text/javascript,${encodeURIComponent('export const provider = { readDays: d => globalThis.__health.readDays(d) };')}`, shortCircuit: true };
    }
    return next(specifier, context);
  },
});

const { daysToRead, mergeRead, sanitizeDay, isEmptyDay, readFailed, CORE_FIELDS } = await import('../src/features/health/days.ts');
const { syncBody } = await import('../src/features/health/sync.ts');
const ios = (await import('../src/features/health/provider.ts')).provider;
const { validWellnessDocument } = await import('../src/features/wellness/validation.ts');
const { dayKey } = await import('../src/lib/day-key.ts');

const emptyDay = (date, extra = {}) => ({ date, sleep: null, hrv: null, hrvKind: null, restingHr: null, respRate: null, spo2: null, sleepHr: null, steps: null, activeKcal: null, activeMin: null, maxHr: null, zones: null, workouts: [], intraday: [], wristTemp: null, source: 'healthkit', ...extra });
const fullDay = (date, extra = {}) => emptyDay(date, { sleep: { startClock: 1380, endMs: 1_800_000_000_000, segments: [{ stage: 'deep', minutes: 90 }] }, hrv: 55, hrvKind: 'sdnn', restingHr: 58, respRate: 14.5, spo2: 97, sleepHr: 55, steps: 8000, activeKcal: 400, activeMin: 40, maxHr: 165, zones: [10, 5, 3, 1, 0], workouts: [{ name: 'Corrida', minutes: 30, kcal: 300 }], intraday: [{ m: 600, hrv: 50, hr: 70, still: true }], ...extra });
const offset = (now, n) => dayKey(new Date(now.getFullYear(), now.getMonth(), now.getDate() + n));
const history = (now, lastAgo, count = 14) => Array.from({ length: count }, (_, i) => fullDay(offset(now, -(lastAgo + count - 1 - i))));
const asDoc = data => ({ id: data.date, owner: 'o', kind: 'body-day', data, updatedAt: 1, deletedAt: null, version: 1 });
const valid = data => validWellnessDocument({ id: 'x', owner: 'o', kind: 'body-day', data, updatedAt: 1, deletedAt: null, version: 1 }, 'o', 'x');

test('first use reads two weeks; a full refresh too', () => {
  const now = new Date(2026, 11, 24, 10);
  assert.equal(daysToRead([], now).length, 15);
  assert.equal(daysToRead(history(now, 0), now, true).length, 15);
  assert.equal(daysToRead(history(now, 0, 3), now).length, 15);
});

// Every gap from 0 to 60 days, on dates that cross month ends, the year end, leap day and both clock changes.
const todays = [new Date(2026, 11, 24, 10), new Date(2027, 0, 1, 0, 5), new Date(2027, 2, 29, 1, 30), new Date(2027, 9, 31, 23, 59), new Date(2028, 2, 1, 12)];
for (const now of todays) {
  test(`no day is skipped after any absence (today ${dayKey(now)})`, () => {
    for (let ago = 0; ago <= 60; ago++) {
      const keys = daysToRead(history(now, ago), now).map(dayKey);
      assert.equal(keys.at(-1), dayKey(now), `ago ${ago}`);
      assert.equal(new Set(keys).size, keys.length, `repeated day, ago ${ago}`);
      assert.ok(keys.length >= 3 && keys.length <= 30, `length ${keys.length}, ago ${ago}`);
      keys.forEach((k, i) => assert.equal(k, offset(now, -(keys.length - 1 - i)), `not consecutive, ago ${ago}`));
      // The newest stored day was saved while in progress: it and everything after it must be read again.
      for (let d = 0; d <= Math.min(ago, 29); d++) assert.ok(keys.includes(offset(now, -d)), `missing day -${d} when away ${ago}`);
    }
  });
}

test('a stored day in the future (time zone change) does not break the window', () => {
  const now = new Date(2026, 11, 24, 10);
  assert.equal(daysToRead([...history(now, 0), fullDay(offset(now, 1))], now).length, 3);
});

test('recent days without half-hour blocks read two weeks again, very old ones do not', () => {
  const now = new Date(2026, 11, 24, 10);
  const recent = history(now, 0); delete recent[10].intraday;
  assert.equal(daysToRead(recent, now).length, 15);
  const old = [fullDay(offset(now, -200)), ...history(now, 0)]; delete old[0].intraday;
  assert.equal(daysToRead(old, now).length, 3);
});

test('a failed read never erases a stored field', () => {
  const before = fullDay('2026-12-20');
  for (const field of CORE_FIELDS) {
    const read = { day: fullDay('2026-12-20', { [field]: field === 'workouts' || field === 'intraday' ? [] : null }), failed: [field] };
    const merged = mergeRead(before, read);
    assert.deepEqual((merged ?? before)[field], before[field], field);
  }
});

test('a stored day is never replaced by an empty one, with or without errors', () => {
  const before = fullDay('2026-12-20');
  assert.equal(mergeRead(before, { day: emptyDay('2026-12-20'), failed: [] }), null);
  assert.equal(mergeRead(before, { day: emptyDay('2026-12-20'), failed: [...CORE_FIELDS] }), null);
  assert.equal(mergeRead(undefined, { day: emptyDay('2026-12-20'), failed: [] }), null);
});

test('new numbers still replace old ones, and an identical read writes nothing', () => {
  const before = fullDay('2026-12-20');
  assert.equal(mergeRead(before, { day: fullDay('2026-12-20'), failed: [] }), null);
  assert.equal(mergeRead(before, { day: fullDay('2026-12-20', { steps: 9999 }), failed: [] }).steps, 9999);
  const partial = mergeRead(before, { day: fullDay('2026-12-20', { steps: 9999, hrv: null, hrvKind: null }), failed: ['hrv', 'hrvKind'] });
  assert.equal(partial.steps, 9999);
  assert.equal(partial.hrv, 55);
  assert.equal(partial.hrvKind, 'sdnn');
});

test('an impossible value becomes empty instead of blocking the day', () => {
  const glitched = fullDay('2026-12-20', { maxHr: 290, hrv: 0, spo2: 130, steps: -1, restingHr: NaN, intraday: [{ m: 0, hrv: 900, hr: 5, still: true }, { m: 2000, hrv: 40, hr: 60, still: true }], workouts: [{ name: 'x'.repeat(90), minutes: 30, kcal: 1 }, { name: 'y', minutes: 5000, kcal: 1 }] });
  assert.equal(valid(glitched), false);
  const clean = sanitizeDay(glitched);
  assert.equal(valid(clean), true);
  assert.deepEqual([clean.maxHr, clean.hrv, clean.hrvKind, clean.spo2, clean.steps, clean.restingHr], [null, null, null, null, null, null]);
  assert.equal(clean.intraday.length, 1);
  assert.equal(clean.workouts.length, 1);
  assert.equal(clean.workouts[0].name.length, 60);
});

test('500 random days: sanitized output always passes validation, and merging never loses a stored value', () => {
  let seed = 7;
  const rnd = () => (seed = (seed * 48271) % 2147483647) / 2147483647;
  const any = () => [null, -5, 0, 1, 57, 180, 300, 1e7, NaN, Infinity][Math.floor(rnd() * 10)];
  for (let i = 0; i < 500; i++) {
    const day = fullDay('2026-12-20', { hrv: any(), restingHr: any(), respRate: any(), spo2: any(), sleepHr: any(), steps: any(), activeKcal: any(), activeMin: any(), maxHr: any(), wristTemp: any(), zones: rnd() < 0.5 ? [any(), 1, 1, 1, 1] : null, sleep: rnd() < 0.5 ? null : { startClock: any() ?? 0, endMs: any() ?? 0, segments: [{ stage: 'rem', minutes: any() }] } });
    assert.equal(valid(sanitizeDay(day)), true, JSON.stringify(day));
    const before = fullDay('2026-12-20', { steps: 1234 });
    const failed = CORE_FIELDS.filter(() => rnd() < 0.3);
    const merged = mergeRead(before, { day, failed }) ?? before;
    assert.equal(valid(merged), true);
    assert.equal(isEmptyDay(merged), false);
    for (const f of failed) assert.deepEqual(merged[f], before[f], f);
  }
});

const run = async (stored, reader, failSave) => {
  fakes.saved.length = 0; fakes.failSave = failSave; let asked = [];
  fakes.readDays = async days => { asked = days.map(dayKey); return days.map(d => reader(dayKey(d))); };
  const written = await syncBody('o', stored.map(asDoc));
  return { written, asked, saved: fakes.saved.map(s => s.data) };
};

test('sync fills the gap after five days away, oldest first', async () => {
  const now = new Date();
  const r = await run(history(now, 5), date => ({ day: fullDay(date, { steps: 111 }), failed: [] }));
  assert.equal(r.written, r.asked.length);
  for (let d = 0; d <= 5; d++) assert.ok(r.saved.some(x => x.date === offset(now, -d)), `day -${d}`);
  assert.deepEqual(r.saved.map(x => x.date), [...r.saved.map(x => x.date)].sort());
});

test('sync writes nothing when the health app does not answer, leaving no hole', async () => {
  const r = await run(history(new Date(), 5), date => ({ day: emptyDay(date), failed: [...CORE_FIELDS] }));
  assert.equal(r.written, 0);
});

test('sync stops at the first unreadable new day', async () => {
  const now = new Date();
  const bad = offset(now, -3);
  const r = await run(history(now, 5), date => date >= bad ? { day: emptyDay(date), failed: [...CORE_FIELDS] } : { day: fullDay(date, { steps: 5 }), failed: [] });
  assert.ok(r.saved.every(x => x.date < bad));
});

test('a day that cannot be saved does not stop the others', async () => {
  const now = new Date();
  const bad = offset(now, -2);
  const r = await run(history(now, 4), date => ({ day: fullDay(date, { steps: 7 }), failed: [] }), d => d.date === bad);
  assert.equal(r.written, r.asked.length - 1);
  assert.ok(r.saved.some(x => x.date === offset(now, 0)));
});


const hkOk = {
  category: async () => [], samples: async () => [], workouts: async () => [],
  stats: async type => type.endsWith('StepCount') ? { sumQuantity: { quantity: 900 } } : {},
};

test('iOS: no data is not a failure', async () => {
  fakes.hk = hkOk;
  const [r] = await ios.readDays([new Date(2026, 11, 20)]);
  assert.deepEqual(r.failed, []);
  assert.equal(r.day.steps, 900);
});

test('iOS: each failing query marks its own fields', async () => {
  const fail = () => Promise.reject(new Error('database inaccessible'));
  for (const [id, expected] of [['HeartRateVariabilitySDNN', ['hrv', 'hrvKind']], ['RestingHeartRate', ['restingHr']], ['RespiratoryRate', ['respRate']], ['OxygenSaturation', ['spo2']], ['StepCount', ['steps']], ['ActiveEnergyBurned', ['activeKcal']], ['AppleExerciseTime', ['activeMin']], ['AppleSleepingWristTemperature', ['wristTemp']]]) {
    fakes.hk = { ...hkOk, stats: (type, ...a) => type.endsWith(id) ? fail() : hkOk.stats(type, ...a) };
    const [r] = await ios.readDays([new Date(2026, 11, 20)]);
    assert.deepEqual([...r.failed].sort(), [...expected].sort(), id);
  }
  fakes.hk = { category: fail, samples: fail, workouts: fail, stats: fail };
  const [all] = await ios.readDays([new Date(2026, 11, 20)]);
  assert.equal(readFailed(all), true);
});
