import { test } from 'node:test';
import assert from 'node:assert/strict';
import { appendFix, calories, distanceBetween, elapsedMs, gpx, newActivity, pace, periodBounds, splits, summarize, transition } from '../src/features/activity/model.ts';
const start = 1_000_000;
function fix(latitude, timestamp, overrides = {}) { return { latitude, longitude: -9, timestamp, altitude: 100, accuracy: 4, altitudeAccuracy: 4, speed: 2, ...overrides }; }
function record() { return newActivity('test', 'owner-a', 'run', start); }
test('timer excludes manual pauses and survives a process restart as persisted timestamps', () => {
  let a = record();
  a = transition(a, 'pause', start + 60000);
  assert.equal(elapsedMs(a, start + 120000), 60000);
  a = transition(JSON.parse(JSON.stringify(a)), 'resume', start + 180000);
  assert.equal(elapsedMs(a, start + 210000), 90000);
  a = transition(a, 'finish', start + 240000);
  assert.equal(elapsedMs(a, start + 999999), 120000);
  assert.throws(() => transition(a, 'resume'), /terminou/);
});
test('GPS keeps distance, rejects poor accuracy, stale points, duplicates and impossible jumps', () => {
  let a = appendFix(record(), fix(38, start), start).activity;
  assert.equal(appendFix(a, fix(38, start), start), null);
  assert.equal(appendFix(a, fix(38.0001, start + 10000, { accuracy: 100 }), start + 10000), null);
  assert.equal(appendFix(a, fix(39, start + 10000), start + 10000), null);
  assert.equal(appendFix(a, fix(38.0001, start - 1), start), null);
  assert.equal(appendFix(a, fix(38.0001, start + 100000), start + 300001), null);
  a = appendFix(a, fix(38.0001, start + 10000), start + 10000).activity;
  assert.ok(a.distanceM > 11 && a.distanceM < 12);
  for (const latitude of [NaN, Infinity, 100]) assert.equal(appendFix(a, fix(latitude, start + 20000), start + 20000), null);
});
test('GPS outages and pause/resume do not create straight-line distance or bridges in exported tracks', () => {
  let a = appendFix(record(), fix(38, start), start).activity;
  let result = appendFix(a, fix(38.01, start + 60000), start + 60000);
  assert.equal(result.activity.distanceM, 0);
  assert.equal(result.point.segment, 1);
  a = transition(result.activity, 'pause', start + 70000);
  assert.equal(appendFix(a, fix(38.02, start + 80000), start + 80000), null);
  a = transition(a, 'resume', start + 90000);
  result = appendFix(a, fix(38.02, start + 100000), start + 100000);
  assert.equal(result.activity.distanceM, 0);
  assert.equal(result.point.segment, 2);
});
test('stationary jitter is not counted repeatedly and altitude noise/spikes do not become climbing', () => {
  let a = appendFix(record(), fix(38, start), start).activity;
  assert.equal(appendFix(a, fix(38.000001, start + 2000), start + 2000), null);
  let result = appendFix(a, fix(38.0001, start + 10000, { altitude: 102 }), start + 10000);
  assert.equal(result.activity.ascentM, 0); a = result.activity;
  result = appendFix(a, fix(38.0002, start + 20000, { altitude: 104 }), start + 20000);
  assert.equal(result.activity.ascentM, 4); a = result.activity;
  result = appendFix(a, fix(38.0003, start + 30000, { altitude: 999 }), start + 30000);
  assert.equal(result.activity.ascentM, 4);
});
const points = [0,500,1000,1500,2000,2200].map((distanceM, i) => ({ ...fix(38 + distanceM / 111195, start + distanceM * 300), distanceM, elapsedMs: distanceM * 300, segment: i > 3 ? 1 : 0 }));
test('kilometre splits interpolate boundary timestamps and retain partial final kilometres', () => {
  assert.deepEqual(splits(points).map(s => [s.distanceM,s.timeMs,s.partial]), [[1000,300000,false],[1000,300000,false],[200,60000,true]]);
  assert.equal(pace(300000,1000), '5:00');
  assert.equal(pace(0,0), '—');
});
test('GPX escapes metadata and keeps paused sections separate', () => {
  const xml = gpx({ ...record(), title: '<private & route>' }, points);
  assert.ok(xml.includes('&lt;private &amp; route&gt;'));
  assert.equal((xml.match(/<trkseg>/g) ?? []).length,2);
  assert.equal((xml.match(/<trkpt /g) ?? []).length,6);
});
test('energy estimates use a supplied weight or a clearly approximate reference, including short activities', () => {
  const a = { ...transition(record(),'finish',start+60000), distanceM: 1000 };
  assert.equal(calories({ ...a, weightKg: 50 }), 9);
  assert.equal(calories({ ...a, weightKg: 70 }), 12);
  assert.equal(calories({ ...a, weightKg: null }), 12);
  assert.equal(calories({ ...a, sport: 'walk', weightKg: null, activeMs: 30000 }), 2);
  assert.equal(summarize([record(),a,{ ...a,deletedAt:start }]).count,1);
  assert.equal(summarize([a]).calories,12);
  assert.equal(summarize([{ ...a, weightKg:70 }]).calories,12);
});
test('period ranges end exclusively, include Monday and handle year transitions', () => {
  const week = periodBounds('week', new Date(2026,9,18));
  assert.equal(new Date(week.start).getDay(),1);
  assert.equal(new Date(week.end).getDate(),19);
  const month = periodBounds('month',new Date(2026,11,31));
  assert.equal(new Date(month.end).getFullYear(),2027);
  assert.equal(new Date(month.end).getMonth(),0);
  assert.ok(distanceBetween(fix(0,start,{longitude:179.999}),fix(0,start,{longitude:-179.999})) < 300);
});
