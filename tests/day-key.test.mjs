import assert from 'node:assert/strict';
import test from 'node:test';
import { dayKey, fromKey, untilTomorrow } from '../src/lib/day-key.ts';

test('the next day begins exactly when the wait ends, also when the clocks change or midnight does not exist', () => {
  const before = process.env.TZ;
  try {
    // Lisbon has days of 23 and 25 hours; in Santiago the clocks jump from midnight to one in the morning.
    for (const [zone, start] of [['Europe/Lisbon', [2026, 2, 20]], ['Europe/Lisbon', [2026, 9, 20]], ['America/Santiago', [2026, 8, 1]], ['America/Santiago', [2026, 3, 1]]]) {
      process.env.TZ = zone;
      for (let hour = 0; hour < 24 * 15; hour++) {
        const now = new Date(new Date(...start).getTime() + hour * 3_600_000 + 1_234);
        const wait = untilTomorrow(now);
        assert.ok(wait > 0);
        assert.equal(dayKey(new Date(now.getTime() + wait - 1)), dayKey(now), `${zone} ${now}`);
        assert.notEqual(dayKey(new Date(now.getTime() + wait)), dayKey(now), `${zone} ${now}`);
        assert.equal(dayKey(fromKey(dayKey(now))), dayKey(now));
      }
    }
  } finally {
    if (before === undefined) delete process.env.TZ; else process.env.TZ = before;
  }
});
