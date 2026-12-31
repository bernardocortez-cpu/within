import test from 'node:test';
import assert from 'node:assert/strict';
import { sleepScore, recoveryScore, strainScore, regularityScore } from '../src/features/body/scores.ts';

const night = [{ stage: 'awake', minutes: 10 }, { stage: 'light', minutes: 200 }, { stage: 'deep', minutes: 80 }, { stage: 'rem', minutes: 100 }, { stage: 'light', minutes: 60 }, { stage: 'awake', minutes: 5 }];

test('sleepScore: a good staged night scores high and has four parts', () => {
  const s = sleepScore(night, 23 * 60 + 30);
  assert.ok(s && s.score >= 80 && s.score <= 100);
  assert.equal(s.parts.length, 4);
  assert.equal(s.parts[3].value, null); // no earlier nights, no regularity
});
test('sleepScore: a short night scores clearly lower', () => {
  const short = [{ stage: 'light', minutes: 150 }, { stage: 'deep', minutes: 30 }, { stage: 'rem', minutes: 20 }];
  const good = sleepScore(night, 1380).score, bad = sleepScore(short, 1380).score;
  assert.ok(bad < good - 20);
});
test('sleepScore: nothing or under an hour of sleep gives null', () => {
  assert.equal(sleepScore([], 100), null);
  assert.equal(sleepScore([{ stage: 'light', minutes: 30 }], 100), null);
  assert.equal(sleepScore(night, null), null);
});
test('sleepScore: without stage data it still scores from duration, deep and REM stay empty', () => {
  const s = sleepScore([{ stage: 'light', minutes: 420 }], 1380);
  assert.ok(s && s.score > 60);
  assert.equal(s.parts[1].value, null);
  assert.equal(s.parts[2].value, null);
});
test('regularityScore needs three nights and rewards steady bedtimes', () => {
  const mk = (bed) => bed.map((b, i) => ({ date: new Date(2026, 11, i + 1), bedtimeMin: b, asleepMin: 420 }));
  assert.equal(regularityScore(mk([1380, 1385])), null);
  const steady = regularityScore(mk([1380, 1385, 1375, 1380, 1390]));
  const messy = regularityScore(mk([1380, 60, 1320, 150, 1400]));
  assert.ok(steady > 80 && messy < steady - 30);
});
const hist = (hrv, rhr) => Array.from({ length: 10 }, () => ({ hrv, restingHr: rhr, respRate: 14 }));
test('recoveryScore: above the usual HRV and below the usual heart rate is high', () => {
  const s = recoveryScore({ hrv: 80, restingHr: 52, respRate: 14, sleepScore: 85, history: hist(60, 56) });
  assert.ok(s >= 75);
});
test('recoveryScore: worse than usual is low', () => {
  const s = recoveryScore({ hrv: 40, restingHr: 64, respRate: 16, sleepScore: 50, history: hist(60, 56) });
  assert.ok(s <= 30);
});
test('recoveryScore: no history or no HRV and heart rate gives null', () => {
  assert.equal(recoveryScore({ hrv: 60, restingHr: 55, respRate: null, sleepScore: 80, history: [] }), null);
  assert.equal(recoveryScore({ hrv: null, restingHr: null, respRate: 14, sleepScore: 80, history: hist(60, 56) }), null);
});
test('strainScore: a quiet day is low, a hard hour is high, nothing is null', () => {
  assert.equal(strainScore({ steps: null, activeMin: null, zones: null }), null);
  const quiet = strainScore({ steps: 3000, activeMin: 10, zones: null });
  const hard = strainScore({ steps: 9000, activeMin: 70, zones: [10, 15, 20, 15, 10] });
  assert.ok(quiet < 30 && hard > 65 && hard <= 100);
});

import { assembleSleep, zoneMinutes } from '../src/features/health/derive.ts';
const H = 3_600_000, M = 60_000, T0 = Date.UTC(2026, 11, 9, 22, 0);
test('assembleSleep: uses the source with stages, cuts overlap and counts gaps as awake', () => {
  const s = assembleSleep([
    { start: T0, end: T0 + 8 * H, stage: 'inbed', source: 'phone' },
    { start: T0, end: T0 + 3 * H, stage: 'light', source: 'watch' },
    { start: T0 + 3 * H + 10 * M, end: T0 + 5 * H, stage: 'deep', source: 'watch' },
    { start: T0 + 5 * H, end: T0 + 7 * H, stage: 'rem', source: 'watch' },
  ]);
  assert.ok(s);
  assert.deepEqual(s.segments.map(x => x.stage), ['light', 'awake', 'deep', 'rem']);
  assert.equal(s.segments.reduce((a, x) => a + x.minutes, 0), 7 * 60);
  assert.equal(s.endMs, T0 + 7 * H);
});
test('assembleSleep: a short nap or nothing gives null; unspecified becomes light', () => {
  assert.equal(assembleSleep([]), null);
  assert.equal(assembleSleep([{ start: T0, end: T0 + 30 * M, stage: 'unspecified', source: 'a' }]), null);
  const s = assembleSleep([{ start: T0, end: T0 + 7 * H, stage: 'unspecified', source: 'a' }]);
  assert.deepEqual(s.segments, [{ stage: 'light', minutes: 420 }]);
});
test('zoneMinutes: counts time per zone and ignores resting rates', () => {
  const samples = [60, 100, 120, 140, 160, 180].map((bpm, i) => ({ t: T0 + i * 5 * M, bpm }));
  const z = zoneMinutes(samples, 190);
  assert.equal(z.reduce((a, b) => a + b, 0), 4 * 2 + 1); // each sample counts at most 2 min: 100→z1, 120→z2, 140→z3, 160→z4, 180→z5 (last sample = 1 min); 60 bpm is below zone 1
  assert.equal(z[4], 1);
});

test('sleepScore: a short night is capped even with lots of deep sleep', () => {
  // 6 h: 2 h 20 deep, 2 h 45 light, 55 min REM
  const s = sleepScore([{ stage: 'light', minutes: 165 }, { stage: 'deep', minutes: 140 }, { stage: 'rem', minutes: 55 }], 60, []);
  assert.ok(s.score <= 75, `got ${s.score}`);
  assert.ok(s.score >= 70, `got ${s.score}`);
});
