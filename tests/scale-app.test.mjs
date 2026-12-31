import { test } from 'node:test';
import assert from 'node:assert/strict';

const { followPlace, FORGOTTEN_MS } = await import('../src/features/activity/forgotten.ts');
const { daysToRead } = await import('../src/features/health/days.ts');
const { dayKey } = await import('../src/lib/day-key.ts');
const note = await import('../src/features/diagnostics/note.ts');

test('a recording is only forgotten after hours in the same place', () => {
  const fix = (minutes, latitude = 38.7, accuracy = 10) => ({ latitude, longitude: -9.1, accuracy, timestamp: 1e12 + minutes * 60_000 });
  let { anchor, forgotten } = followPlace(null, 'a', fix(0));
  assert.equal(forgotten, false);
  assert.equal(followPlace(anchor, 'a', fix(FORGOTTEN_MS / 60_000 - 1)).forgotten, false);
  assert.equal(followPlace(anchor, 'a', fix(FORGOTTEN_MS / 60_000)).forgotten, true);
  // One bad fix far away does not count as moving; really moving does.
  assert.equal(followPlace(anchor, 'a', fix(100, 38.71, 500)).anchor, anchor);
  assert.notEqual(followPlace(anchor, 'a', fix(100, 38.71)).anchor, anchor);
  // Another workout starts again.
  assert.equal(followPlace(anchor, 'b', fix(500)).forgotten, false);
  // A slow walk of five hours is never forgotten.
  anchor = null;
  for (let m = 0; m < 300; m++) { const next = followPlace(anchor, 'c', fix(m, 38.7 + m * 0.0003)); anchor = next.anchor; assert.equal(next.forgotten, false); }
});

test('automatic health reads only skip the days before when today is already stored', () => {
  const now = new Date(2026, 11, 29, 15);
  const stored = (from, n) => Array.from({ length: n }, (_, i) => ({ date: dayKey(new Date(2026, 11, 29 - from - i)), intraday: null }));
  assert.deepEqual(daysToRead(stored(0, 20), now, false, true).map(dayKey), ['2026-12-29']);
  assert.equal(daysToRead(stored(0, 20), now).length, 3);
  assert.equal(daysToRead(stored(1, 20), now, false, true).length, 3, 'a new day reads the last ones again');
  assert.equal(daysToRead(stored(0, 3), now, false, true).length, 15, 'still building the history');
  assert.equal(daysToRead(stored(0, 20), now, true, true).length, 15, 'asked for by the person');
});

test('a failure that repeats is noted once an hour, as a code', () => {
  note.takeEvents();
  let urgent = 0; note.setNoteListener(u => { if (u) urgent++; });
  for (let i = 0; i < 5; i++) note.noteFailure('sync_wellness', 'server 503');
  note.noteFailure('sync_wellness', 'rejected 23514 water');
  note.noteDiagnostic('js_fatal', { urgent: true });
  note.setNoteListener(null);
  const events = note.takeEvents();
  assert.deepEqual(events.map(e => e.detail ?? e.event), ['server 503', 'rejected 23514 water', 'js_fatal']);
  assert.equal(urgent, 1);
  note.returnEvents(events);
  assert.equal(note.pendingEvents().length, 3);
  note.takeEvents();
});
