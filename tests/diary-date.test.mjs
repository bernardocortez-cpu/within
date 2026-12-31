import test from 'node:test';
import assert from 'node:assert/strict';
import { pickedDay } from '../src/features/nutrition/diary-date.ts';

// What the diary does: show the picked day, or today.
const shown = (picked, today) => picked ?? today;

test('a diary left on today moves on to the new day', () => {
  for (const param of [undefined, '2026-12-28']) {
    const picked = pickedDay(param, '2026-12-28');
    assert.equal(shown(picked, '2026-12-29'), '2026-12-29');
  }
});

test('a past day chosen on purpose stays', () => {
  const picked = pickedDay('2026-12-20', '2026-12-28');
  assert.equal(shown(picked, '2026-12-29'), '2026-12-20');
});

test('a malformed day in the link means today', () => {
  assert.equal(pickedDay('yesterday', '2026-12-28'), null);
});
