import test from 'node:test';
import assert from 'node:assert/strict';
import { addDays, daysBetween, periodsOf, summarize, phaseOn, predictedDays, healthDays, healthChanges, symptomCounts, fertileWindow, reminderPlan } from '../src/features/cycle/logic.ts';

const none = { cycleDays: null, periodDays: null };
const period = (start, n = 5, flow = 'medium') => Array.from({ length: n }, (_, i) => ({ date: addDays(start, i), flow, symptoms: [] }));
const regular = [...period('2026-09-01'), ...period('2026-09-29'), ...period('2026-10-27'), ...period('2026-11-24')];

test('dates are counted in whole days across months and clock changes', () => {
  assert.equal(daysBetween('2026-10-24', '2026-10-26'), 2);
  assert.equal(addDays('2026-12-31', 1), '2027-01-01');
});
test('periods: a missing day does not split, spotting and mid cycle bleeding do not start one', () => {
  const p = periodsOf([...period('2026-11-01', 2), ...period('2026-11-05', 1), ...period('2026-11-10', 1), ...period('2026-11-20', 2, 'spotting'), ...period('2026-11-29', 3)]);
  assert.deepEqual(p.map(x => [x.start, x.days]), [['2026-11-01', 5], ['2026-11-29', 3]]);
});
test('no records, or one period without a declared length, predicts nothing', () => {
  assert.equal(summarize([], none, '2026-12-01').next, null);
  const one = summarize(period('2026-11-20'), none, '2026-12-01');
  assert.equal(one.next, null);
  assert.equal(one.cycleDay, 12);
  assert.equal(phaseOn(one, period('2026-11-20'), '2026-12-01'), null);
});
test('a declared length is used, with a wider window, until there is a finished cycle', () => {
  const s = summarize(period('2026-11-20'), { cycleDays: 30, periodDays: 4 }, '2026-12-01');
  assert.equal(s.basis, 'declared');
  assert.deepEqual(s.next, { expected: '2026-12-20', from: '2026-12-17', to: '2026-12-23' });
});
test('regular cycles: median length, narrow window and the four phases', () => {
  const s = summarize(regular, none, '2026-12-01');
  assert.equal(s.cycleLength, 28);
  assert.equal(s.periodLength, 5);
  assert.deepEqual(s.next, { expected: '2026-12-22', from: '2026-12-21', to: '2026-12-23' });
  assert.equal(phaseOn(s, regular, '2026-11-25'), 'menstrual');
  assert.equal(phaseOn(s, regular, '2026-12-01'), 'follicular');
  assert.equal(phaseOn(s, regular, '2026-12-07'), 'ovulation');
  assert.equal(phaseOn(s, regular, '2026-12-08'), 'luteal');
  assert.equal(phaseOn(s, regular, '2026-12-22'), null);
});
test('irregular cycles are flagged and show no estimated phase', () => {
  const r = [...period('2026-09-01'), ...period('2026-09-23'), ...period('2026-10-28'), ...period('2026-11-22')];
  const s = summarize(r, none, '2026-12-01');
  assert.equal(s.irregular, true);
  assert.equal(phaseOn(s, r, '2026-12-01'), null);
});
test('a gap in the records is not counted as a cycle', () => {
  const s = summarize([...period('2026-06-01'), ...period('2026-09-29'), ...period('2026-10-27')], none, '2026-11-01');
  assert.equal(s.usedCycles, 1);
  assert.equal(s.cycleLength, 28);
});
test('late after the window, and silent when the records are too old', () => {
  assert.equal(summarize(regular, none, '2026-12-27').lateDays, 5);
  const old = summarize(regular, none, '2027-03-01');
  assert.equal(old.stale, true);
  assert.equal(old.next, null);
  assert.equal(old.cycleDay, null);
});
test('days after today are ignored and predictions are only in the future', () => {
  const s = summarize([...regular, ...period('2027-01-01')], none, '2026-12-01');
  assert.equal(s.periods.length, 4);
  const days = predictedDays(s, '2026-12-01');
  assert.equal(days.size, 15);
  assert.ok(days.has('2026-12-22') && days.has('2027-01-19'));
});
test('health samples: one flow per day, none is skipped, the strongest stays', () => {
  const at = h => new Date(2026, 11, 1, h);
  const days = healthDays([{ value: 1, startDate: at(8) }, { value: 3, startDate: at(12) }, { value: 2, startDate: at(20) }, { value: 5, startDate: new Date(2026, 11, 2) }]);
  assert.deepEqual([...days], [['2026-12-01', 'medium']]);
});
test('symptoms are counted', () => {
  assert.deepEqual(symptomCounts([{ symptoms: ['cramps', 'acne'] }, { symptoms: ['cramps'] }]), [['cramps', 2], ['acne', 1]]);
});
test('health import: deleted and hand written days are left alone', () => {
  const doc = (date, source, deletedAt = null, flow = 'light') => ({ deletedAt, data: { date, flow, source } });
  const imported = new Map(['01', '02', '03', '04', '05'].map(d => [`2026-12-${d}`, 'medium']));
  const stored = [doc('2026-12-01', 'healthkit', 1), doc('2026-12-02', 'manual'), doc('2026-12-03', 'healthkit', null, 'medium'), doc('2026-12-04', 'healthkit')];
  assert.deepEqual(healthChanges(imported, stored).map(c => c.date), ['2026-12-04', '2026-12-05']);
});
test('fertile window: five days before to one after the estimated ovulation', () => {
  const s = summarize(regular, none, '2026-12-01');
  assert.deepEqual(fertileWindow(s, regular), { from: '2026-12-02', to: '2026-12-08', ovulation: '2026-12-07', fromTest: false });
  assert.equal(phaseOn(s, regular, '2026-12-07'), 'ovulation');
});
test('fertile window: the first positive test of this cycle moves ovulation to the day after', () => {
  const test = (date, ovulationTest = 'positive') => ({ date, flow: null, symptoms: [], ovulationTest });
  const records = [...regular, test('2026-10-10'), test('2026-12-03', 'negative'), test('2026-12-10'), test('2026-12-09')];
  const s = summarize(records, none, '2026-12-10');
  assert.deepEqual(fertileWindow(s, records), { from: '2026-12-05', to: '2026-12-11', ovulation: '2026-12-10', fromTest: true });
});
test('fertile window: nothing when irregular, outdated, late or without a length', () => {
  const irregular = [...period('2026-09-01'), ...period('2026-09-23'), ...period('2026-10-28'), ...period('2026-11-22')];
  assert.equal(fertileWindow(summarize(irregular, none, '2026-12-01'), irregular), null);
  assert.equal(fertileWindow(summarize(regular, none, '2027-03-01'), regular), null);
  assert.equal(fertileWindow(summarize(regular, none, '2026-12-27'), regular), null);
  assert.equal(fertileWindow(summarize(period('2026-11-20'), none, '2026-12-01'), period('2026-11-20')), null);
  assert.equal(fertileWindow(summarize([], none, '2026-12-01'), []), null);
});
test('reminders: nothing when off; the period notice only in the future', () => {
  const s = summarize(regular, none, '2026-12-01');
  const on = { enabled: true, pillReminder: '21:30', periodReminder: true };
  const now = new Date(2026, 11, 1, 12);
  assert.deepEqual(reminderPlan(on, s, now), { pill: { hour: 21, minute: 30 }, period: new Date(2026, 11, 21, 10) });
  assert.deepEqual(reminderPlan({ ...on, enabled: false }, s, now), { pill: null, period: null });
  assert.deepEqual(reminderPlan(null, s, now), { pill: null, period: null });
  assert.equal(reminderPlan(on, s, new Date(2026, 11, 21, 11)).period, null);
  assert.deepEqual(reminderPlan({ enabled: true }, s, now), { pill: null, period: null });
  assert.equal(reminderPlan({ enabled: true, pillReminder: '25:00' }, s, now).pill, null);
});
