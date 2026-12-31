import { test } from 'node:test';
import assert from 'node:assert/strict';
const { energyDay, wakeLevel } = await import('../src/features/energy/energy.ts');

const at = (h, m = 0) => new Date(2026, 11, 20, h, m).getTime();
const day = (intraday = [], sleep = { startClock: 1380, endMs: at(7), segments: [{ stage: 'deep', minutes: 480 }] }) => ({ date: '2026-12-20', sleep, intraday });
const blocks = (from, to, extra) => Array.from({ length: (to - from) / 30 }, (_, i) => ({ m: from + i * 30, hrv: null, hr: null, still: true, ...extra }));
const stress = (list, value) => ({ points: list.map(b => ({ m: b.m, value, asleep: false })) });
const run = (extra) => energyDay({ day: day(), sleepScore: 80, recovery: 60, stress: null, restingHr: 60, previousEnd: null, ...extra });

test('waking level mixes recovery and sleep, or uses the one there is', () => {
  assert.equal(wakeLevel(60, 80), 69);
  assert.equal(wakeLevel(null, 80), 80);
  assert.equal(wakeLevel(60, null), 60);
  assert.equal(wakeLevel(null, null), null);
});

test('no estimate without a day or without sleep and recovery', () => {
  assert.equal(run({ day: null }), null);
  assert.equal(run({ sleepScore: null, recovery: null }), null);
});

test('without half-hour data there is only the waking level', () => {
  const e = run({});
  assert.equal(e.current, 69);
  assert.equal(e.lastMinute, 420);
  assert.equal(e.drained, 0);
});

test('the night climbs from where yesterday ended', () => {
  const e = run({ previousEnd: 30 });
  assert.equal(e.points[0].value, 30);
  assert.equal(e.points.at(-1).value, 69);
  assert.equal(e.charged, 39);
  assert.ok(e.points.every(p => p.value >= 30 && p.value <= 69));
});

test('without yesterday the night stays blank', () => {
  assert.ok(run({}).points.slice(0, -1).every(p => p.value === null));
});

test('being awake, stress and movement spend energy; calm stillness gives some back', () => {
  const calm = blocks(420, 1020);
  const idle = run({ day: day(calm) });
  const tense = run({ day: day(calm), stress: stress(calm, 90) });
  const rested = run({ day: day(calm), stress: stress(calm, 10) });
  const moving = blocks(420, 1020, { still: false, hr: 140 });
  const active = run({ day: day(moving) });
  assert.ok(idle.current < idle.wake);
  assert.ok(tense.current < idle.current);
  assert.ok(active.current < idle.current);
  assert.ok(rested.current > idle.current);
  assert.ok(tense.factors.some(f => f.key === 'stress' && f.delta < 0));
});

test('the level never leaves 0 to 100', () => {
  const hard = blocks(420, 1440, { still: false, hr: 200 });
  const e = run({ day: day(hard), sleepScore: 10, recovery: 10, stress: stress(hard, 100) });
  assert.equal(e.current, 0);
  assert.ok(e.points.every(p => p.value == null || (p.value >= 0 && p.value <= 100)));
});

test('neighbouring half hours of the same cause make one stretch', () => {
  const calm = blocks(420, 1020);
  const e = run({ day: day(calm), previousEnd: 30, stress: stress(calm, 90) });
  assert.deepEqual(e.events.map(x => x.key), ['sleep', 'stress']);
  assert.equal(e.events[0].delta, 39);
  assert.equal(e.wakeMinute, 420);
  assert.ok(e.events[1].to - e.events[1].from >= 500 && e.events[1].delta < 0);
});

test('a recorded session costs energy even without a heart rate', () => {
  const calm = blocks(420, 720);
  const e = run({ day: day(calm), sessions: [{ from: 540, to: 600 }] });
  assert.equal(e.events.find(x => x.key === 'activity').delta, -6);
  assert.equal(run({ day: day(calm) }).events.some(x => x.key === 'activity'), false);
});

test('today keeps spending up to now without new readings', () => {
  const e = run({ day: day(blocks(420, 480)), now: 720 });
  assert.equal(e.lastMinute, 720);
  assert.ok(e.current < run({ day: day(blocks(420, 480)) }).current);
});

test('a workout seen by both the app and the health app counts once', () => {
  const calm = day(blocks(420, 720));
  const once = run({ day: calm, sessions: [{ from: 540, to: 550 }] });
  const twice = run({ day: calm, sessions: [{ from: 540, to: 550 }, { from: 540, to: 550 }] });
  assert.equal(twice.current, once.current);
  assert.deepEqual(twice.events, once.events);
});
