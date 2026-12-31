import { test } from 'node:test';
import assert from 'node:assert/strict';
import { baselineDelta, deltaText, recoveryZone, weekTrend } from '../src/features/body/recovery.ts';
import { strainLevel, targetBand, targetStatus, weekStrain, zoneShares } from '../src/features/body/strain.ts';
const d = i => new Date(2026, 11, 1 + i);

test('recovery zones sit at 34 and 67 and refuse missing scores', () => {
  assert.equal(recoveryZone(67).key, 'high');
  assert.equal(recoveryZone(66).key, 'medium');
  assert.equal(recoveryZone(34).key, 'medium');
  assert.equal(recoveryZone(33).key, 'low');
  assert.equal(recoveryZone(null), null);
  assert.equal(recoveryZone(NaN), null);
});
test('baseline needs three usual values and ignores gaps', () => {
  assert.equal(baselineDelta(60, [50, null]), null);
  assert.equal(baselineDelta(null, [50, 50, 50]), null);
  const r = baselineDelta(60, [50, null, 50, 50]);
  assert.equal(r.baseline, 50);
  assert.equal(r.diff, 10);
});
test('delta text: sign, unit, direction of "good" and the too-small case', () => {
  assert.deepEqual(deltaText({ baseline: 50, diff: 6 }, 'ms'), { text: '+6 ms face à tua média', good: true });
  assert.deepEqual(deltaText({ baseline: 55, diff: 4 }, 'bpm', true), { text: '+4 bpm face à tua média', good: false });
  assert.deepEqual(deltaText({ baseline: 55, diff: -4 }, 'bpm', true), { text: '−4 bpm face à tua média', good: true });
  assert.deepEqual(deltaText({ baseline: 100, diff: 2 }, 'ms'), { text: 'Na tua média', good: null });
  assert.equal(deltaText(null, 'ms'), null);
});
test('week trend keeps gaps, averages the rest and colours by zone', () => {
  const t = weekTrend([0, 1, 2, 3, 4, 5, 6, 7].map(i => ({ date: d(i), score: i === 3 ? null : i * 10 + 20 })));
  assert.equal(t.bars.length, 7);
  assert.equal(t.bars[2].ratio, null);
  assert.equal(t.bars[6].ratio, 0.9);
  assert.equal(t.bars[6].color, '#2FB872');
  assert.equal(weekTrend([]).average, null);
});
test('strain levels and the target band follow recovery', () => {
  assert.equal(strainLevel(24).label, 'Esforço leve');
  assert.equal(strainLevel(75).label, 'Esforço muito intenso');
  assert.equal(strainLevel(undefined), null);
  assert.deepEqual(targetBand(80), { min: 55, max: 90 });
  assert.deepEqual(targetBand(10), { min: 5, max: 35 });
  assert.equal(targetBand(null), null);
});
test('target status says below, within or above, and nothing without both', () => {
  const band = targetBand(50);
  assert.equal(targetStatus(10, band).key, 'below');
  assert.equal(targetStatus(45, band).key, 'within');
  assert.equal(targetStatus(80, band).key, 'above');
  assert.equal(targetStatus(null, band), null);
  assert.equal(targetStatus(40, null), null);
});
test('zone shares: empty, bad values and dominant zone', () => {
  const e = zoneShares([]);
  assert.equal(e.total, 0); assert.equal(e.dominant, null);
  const z = zoneShares([10, 30, NaN, -5, 20]);
  assert.equal(z.total, 60); assert.equal(z.dominant, 1);
  assert.equal(z.shares[1], 0.5);
});
test('week strain mirrors the trend helper', () => {
  const w = weekStrain([0, 1, 2].map(i => ({ date: d(i), score: [20, null, 60][i] })));
  assert.equal(w.average, 40);
  assert.equal(w.bars[1].ratio, null);
});
