import { test } from 'node:test';
import assert from 'node:assert/strict';
import { clampPercent, consistency, formatDuration, nightSummary, stars, weekSummary } from '../src/features/sleep/summary.ts';
const day = (i) => new Date(2026, 11, 1 + i);
const night = (i, bed, asleep) => ({ date: day(i), bedtimeMin: bed, asleepMin: asleep });
test('bedtimes either side of midnight average correctly (23:30 and 00:30 → 00:00)', () => {
  const c = consistency([night(0, 23 * 60 + 30, 400), night(1, 30, 400), night(2, 23 * 60 + 30, 400), night(3, 30, 400)]);
  assert.equal(c.averageClock, 0);
});
test('"earlier/later than usual" uses the night before, not the clock face', () => {
  const nights = [night(0, 23 * 60 + 30, 0), night(1, 23 * 60 + 30, 0), night(2, 23 * 60 + 30, 0), night(3, 15, 0)];
  assert.match(consistency(nights).title, /45 min mais tarde/);
  const early = [night(0, 60, 0), night(1, 60, 0), night(2, 60, 0), night(3, 23 * 60 + 40, 0)];
  assert.match(consistency(early).title, /1 h 20 min mais cedo/);
});
test('within five minutes counts as the usual time', () => {
  const nights = [night(0, 60, 0), night(1, 60, 0), night(2, 60, 0), night(3, 64, 0)];
  assert.equal(consistency(nights).title, 'Foste dormir à hora habitual.');
});
test('too few nights says nothing instead of inventing a trend', () => {
  const c = consistency([night(0, null, 0), night(1, 60, 0), night(2, 70, 0)]);
  assert.equal(c.title, null);
  assert.equal(c.averageBar, null);
  assert.deepEqual(c.bars, [null, null, null]);
});
test('identical bedtimes do not divide by zero and sit mid-height', () => {
  const c = consistency([night(0, 60, 0), night(1, 60, 0), night(2, 60, 0)]);
  assert.ok(c.bars.every(b => b === 0.5));
});
test('a missing last night keeps the bars aligned and gives no headline', () => {
  const c = consistency([night(0, 60, 0), night(1, 70, 0), night(2, 80, 0), night(3, null, null)]);
  assert.equal(c.bars.length, 4);
  assert.equal(c.bars[3], null);
  assert.equal(c.title, null);
  assert.equal(c.lastClock, null);
});
test('every bar stays inside 0..1 with extreme outliers', () => {
  const c = consistency([night(0, 60, 0), night(1, 22 * 60, 0), night(2, 5 * 60, 0), night(3, 23 * 60, 0)]);
  assert.ok(c.bars.every(b => b >= 0 && b <= 1) && c.averageBar >= 0 && c.averageBar <= 1);
});
test('durations round once and never print 60 min', () => {
  assert.equal(formatDuration(59.6), '1 h');
  assert.equal(formatDuration(471), '7 h 51 min');
  assert.equal(formatDuration(45), '45 min');
  assert.equal(formatDuration(-5), '0 min');
});
test('week: initials follow the real dates, not a fixed S T Q Q S S D', () => {
  const w = weekSummary(Array.from({ length: 7 }, (_, i) => night(i, 60, 420)));
  assert.deepEqual(w.bars.map(b => b.initial), ['T', 'Q', 'Q', 'S', 'S', 'D', 'S']); // 1 Dec 2026 is a Tuesday
});
test('week: average ignores missing nights and says how many it used', () => {
  const nights = [night(0, 0, 360), night(1, 0, null), night(2, 0, 480), night(3, 0, null), night(4, 0, null), night(5, 0, null), night(6, 0, null)];
  const w = weekSummary(nights);
  assert.equal(w.averageMinutes, 420);
  assert.match(w.title, /7 h em 2 de 7 noites/);
  assert.equal(w.bars[1].ratio, null);
});
test('week: nothing recorded gives no headline and no average line', () => {
  const w = weekSummary(Array.from({ length: 7 }, (_, i) => night(i, null, null)));
  assert.equal(w.title, null);
  assert.equal(w.averageRatio, null);
});
test('week: a short week does not fill the card, a long one stays within it', () => {
  const short = weekSummary(Array.from({ length: 7 }, (_, i) => night(i, 0, 240)));
  assert.equal(short.bars[0].ratio, 0.5);
  const long = weekSummary(Array.from({ length: 7 }, (_, i) => night(i, 0, i === 3 ? 700 : 400)));
  assert.equal(long.bars[3].ratio, 1);
  assert.ok(long.averageRatio < 1);
});
const segs = (...pairs) => pairs.map(([stage, minutes]) => ({ stage, minutes }));
test('night: no data, zero minutes or no start time all give null (empty state)', () => {
  assert.equal(nightSummary([], 60), null);
  assert.equal(nightSummary(null, 60), null);
  assert.equal(nightSummary(segs(['light', 0]), 60), null);
  assert.equal(nightSummary(segs(['light', 30]), null), null);
});
test('night: latency and awakenings; a wake-up at the very end is not an awakening', () => {
  const n = nightSummary(segs(['awake', 12], ['light', 60], ['awake', 5], ['deep', 60], ['awake', 4], ['light', 30], ['awake', 8]), 23 * 60);
  assert.equal(n.latency, 12);
  assert.equal(n.awakenings, 2);
  assert.equal(n.inBed, 179);
  assert.equal(n.asleep, 150);
});
test('night: a night that only has awake time never divides by zero and has no awakenings', () => {
  const n = nightSummary(segs(['awake', 40]), 60);
  assert.equal(n.asleep, 0);
  assert.equal(n.awakenings, 0);
  assert.equal(n.latency, 0);
});
test('ticks: whole hours across midnight, spaced by length, never on the edges', () => {
  const n = nightSummary(segs(['light', 420]), 23 * 60 + 15); // 23:15 → 06:15
  assert.deepEqual(n.ticks.map(t => t.label), ['00:00', '02:00', '04:00']); // 06:00 would sit at 96 %, too close to the edge to label
  assert.ok(n.ticks.every(t => t.at > 0.05 && t.at < 0.95));
  const nap = nightSummary(segs(['light', 90]), 14 * 60);
  assert.deepEqual(nap.ticks.map(t => t.label), ['15:00']);
});
test('stars: halves, bounds and missing score', () => {
  assert.deepEqual(stars(83), ['star', 'star', 'star', 'star', 'star-outline']);
  assert.deepEqual(stars(88), ['star', 'star', 'star', 'star', 'star-half']);
  assert.deepEqual(stars(100), Array(5).fill('star'));
  assert.deepEqual(stars(0), Array(5).fill('star-outline'));
  assert.deepEqual(stars(250), Array(5).fill('star'));
  assert.deepEqual(stars(null), []);
  assert.deepEqual(stars(NaN), []);
});
test('percent clamps and rejects garbage', () => {
  assert.equal(clampPercent(112), 100);
  assert.equal(clampPercent(-4), 0);
  assert.equal(clampPercent(83.6), 84);
  assert.equal(clampPercent(undefined), null);
});
