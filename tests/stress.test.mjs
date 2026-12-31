import test from 'node:test';
import assert from 'node:assert/strict';
import { stressBase, blockStress, stressDay, stressBand, stressZone, hrvStress, hrStress } from '../src/features/body/stress.ts';
import { bucketIntraday } from '../src/features/health/derive.ts';

const day = (date, over = {}) => ({ date, sleep: null, hrv: null, hrvKind: null, restingHr: null, respRate: null, spo2: null, sleepHr: null, steps: null, activeKcal: null, activeMin: null, maxHr: null, zones: null, workouts: [], source: 'healthkit', ...over });
const history = ['2026-12-05', '2026-12-06', '2026-12-07', '2026-12-08'].map(d => day(d, { hrv: 50, hrvKind: 'sdnn', restingHr: 60 }));

test('stressBase: needs 3 days, and only compares the same kind of variability', () => {
  assert.deepEqual(stressBase(history.slice(0, 2), 'sdnn'), { hrv: null, restingHr: null });
  assert.deepEqual(stressBase(history, 'sdnn'), { hrv: 50, restingHr: 60 });
  assert.equal(stressBase(history, 'rmssd').hrv, null);
});

test('hrvStress / hrStress: calm is low, strained is high, and both stay in 0..100', () => {
  assert.ok(hrvStress(70, 50) < 10);
  assert.ok(hrvStress(50, 50) > 30 && hrvStress(50, 50) < 40);
  assert.equal(hrvStress(5, 50), 100);
  assert.ok(hrStress(60, 60) <= 15);
  assert.equal(hrStress(130, 60), 100);
  assert.equal(hrStress(40, 60), 0);
});

test('blockStress: heart rate only counts while still; no signal gives no value', () => {
  const base = { hrv: 50, restingHr: 60 };
  assert.equal(blockStress({ m: 0, hrv: null, hr: 110, still: false }, base), null);
  assert.ok(blockStress({ m: 0, hrv: null, hr: 95, still: true }, base) > 60);
  assert.equal(blockStress({ m: 0, hrv: 50, hr: 60, still: true }, { hrv: null, restingHr: null }), null);
  const both = blockStress({ m: 0, hrv: 40, hr: 80, still: true }, base);
  const a = hrvStress(40, 50), b = hrStress(80, 60);
  assert.ok(both >= Math.min(a, b) - 1 && both <= Math.max(a, b) + 1);
});

test('stressDay: summary, bands and gaps', () => {
  const d = day('2026-12-09', { hrvKind: 'sdnn', intraday: [
    { m: 0, hrv: null, hr: 58, still: true },
    { m: 30, hrv: null, hr: 59, still: true },
    { m: 600, hrv: null, hr: 100, still: true },
    { m: 630, hrv: null, hr: 140, still: false }, // exercise: ignored
    { m: 660, hrv: 30, hr: null, still: false },
  ] });
  const s = stressDay(d, history);
  assert.ok(s);
  assert.equal(s.points.length, 5);
  assert.equal(s.points[3].value, null);
  assert.equal(s.minutes.low + s.minutes.mid + s.minutes.high, 30 * 4);
  assert.ok(s.max > s.min && s.avg >= s.min && s.avg <= s.max);
  assert.equal(s.lastMinute, 690);
});

test('stressDay: null without blocks, without a baseline, or without any usable block', () => {
  assert.equal(stressDay(day('2026-12-09'), history), null);
  assert.equal(stressDay(day('2026-12-09', { intraday: [{ m: 0, hrv: null, hr: 60, still: true }] }), []), null);
  assert.equal(stressDay(day('2026-12-09', { intraday: [{ m: 0, hrv: null, hr: 120, still: false }] }), history), null);
});

test('stressDay: marks the blocks of the night', () => {
  const dayStart = new Date('2026-12-09T00:00:00').getTime();
  const d = day('2026-12-09', { sleep: { startClock: 23 * 60, endMs: dayStart + 6 * 3600_000, segments: [{ stage: 'light', minutes: 420 }] }, intraday: [
    { m: 120, hrv: null, hr: 52, still: true }, { m: 720, hrv: null, hr: 62, still: true },
  ] });
  const s = stressDay(d, history);
  assert.equal(s.points[0].asleep, true);
  assert.equal(s.points[1].asleep, false);
  assert.deepEqual(s.asleep, { from: -60, to: 360 });
});

test('stressBand / stressZone', () => {
  assert.equal(stressBand(10), 'low');
  assert.equal(stressBand(50), 'mid');
  assert.equal(stressBand(80), 'high');
  assert.equal(stressZone(null), null);
  assert.equal(stressZone(80).band, 'high');
});

test('bucketIntraday: half-hour blocks, still when few steps, empty blocks dropped', () => {
  const start = new Date('2026-12-09T00:00:00').getTime();
  const min = 60_000;
  const out = bucketIntraday(start,
    [{ t: start + 5 * min, bpm: 60 }, { t: start + 10 * min, bpm: 70 }, { t: start + 65 * min, bpm: 100 }],
    [{ t: start + 20 * min, ms: 44 }],
    [{ t: start + 62 * min, count: 120 }]);
  assert.equal(out.length, 2);
  assert.deepEqual(out[0], { m: 0, hrv: 44, hr: 65, still: true });
  assert.deepEqual(out[1], { m: 60, hrv: null, hr: 100, still: false });
});
