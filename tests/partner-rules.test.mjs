import test from 'node:test';
import assert from 'node:assert/strict';
import { completeCode, formatCode, normalizeCode, parseStatus, parseView } from '../src/features/partner/rules.ts';

test('codes are cleaned like on the server', () => {
  assert.equal(normalizeCode(' abcde-fgh23 '), 'ABCDEFGH23');
  assert.equal(formatCode('abcdefgh23'), 'ABCDE-FGH23');
  assert.equal(completeCode('ABCDE-FGH2'), false);
});
test('status: anything unexpected is no share', () => {
  assert.deepEqual(parseStatus(null), { asOwner: null, asPartner: null });
  assert.equal(parseStatus({ asOwner: { state: 'other' } }).asOwner, null);
  const mine = parseStatus({ asOwner: { state: 'active', name: 'Rui', since: '2026-12-28T10:00:00Z', fertile: 'yes' } }).asOwner;
  assert.equal(mine.fertile, false);
});
test('view: nothing shared is null', () => {
  assert.equal(parseView(null), null);
});
test('view: a field whose scope is off is dropped, and notes never pass', () => {
  const day = { date: '2026-12-01', bleeding: true, symptoms: ['cramps'], moods: ['sad'], pill: 'taken', sex: 'protected', acts: ['oral'], drive: 'high', ovulationTest: 'positive', note: 'x', discharge: 'creamy' };
  const off = parseView({ name: 'Ana', days: [day, { date: 'bad' }] }).days;
  assert.deepEqual(off, [{ date: '2026-12-01', flow: 'unspecified', symptoms: [], moods: [], ovulationTest: null, pill: null, sex: null, acts: [], drive: null }]);
  const on = parseView({ name: 'Ana', fertile: true, symptoms: true, pill: true, sex: true, days: [day] }).days[0];
  assert.equal(on.sex, 'protected');
  assert.equal('note' in on || 'discharge' in on, false);
});
test('view: lengths outside the accepted range are ignored', () => {
  const view = parseView({ cycleDays: 900, periodDays: 5, days: [] });
  assert.equal(view.cycleDays, null);
  assert.equal(view.periodDays, 5);
});
