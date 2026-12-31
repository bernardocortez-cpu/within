import test from 'node:test';
import assert from 'node:assert/strict';
import { registerHooks } from 'node:module';

const phone = globalThis.__phone = { granted: true, scheduled: new Map(), asked: 0, next: 0 };
const notifications = `data:text/javascript,
const phone = () => globalThis.__phone;
export const SchedulableTriggerInputTypes = { DAILY: 'daily' };
export const getPermissionsAsync = async () => ({ granted: phone().granted });
export const requestPermissionsAsync = async () => { phone().asked++; return { granted: phone().granted }; };
export const getAllScheduledNotificationsAsync = async () => [...phone().scheduled.values()];
export const cancelScheduledNotificationAsync = async id => { phone().scheduled.delete(id); };
export const scheduleNotificationAsync = async ({ identifier = 'random-' + phone().next++, content, trigger }) => {
  phone().scheduled.set(identifier, { identifier, content, trigger });
  return identifier;
};`;
registerHooks({ resolve: (specifier, context, next) => specifier === 'expo-notifications' ? { url: notifications, shortCircuit: true } : next(specifier, context) });

const { readReminders, syncDailyReminders, cancelDailyReminders } = await import('../src/features/reminders/daily.ts');

const on = readReminders({ horus_reminders: { water: { enabled: true, time: '09:30', id: 'gone' }, meals: { enabled: true, time: 'x' } } });
const reset = () => {
  phone.granted = true;
  phone.scheduled = new Map([
    ['old-water', { identifier: 'old-water', content: { data: { kind: 'water' } } }],
    ['within-cycle-pill', { identifier: 'within-cycle-pill', content: { data: { kind: 'cycle' } } }],
  ]);
};
const ids = () => [...phone.scheduled.keys()].sort();

test('reads the account settings, keeping defaults for what is missing or broken', () => {
  assert.deepEqual(on, {
    water: { enabled: true, time: '09:30' }, activity: { enabled: false, time: '18:00' }, meals: { enabled: true, time: '20:00' },
  });
});

test('schedules with fixed ids, replacing the old ones and leaving the cycle alone', async () => {
  reset();
  await syncDailyReminders(on);
  await syncDailyReminders(on);
  assert.deepEqual(ids(), ['within-cycle-pill', 'within-reminder-meals', 'within-reminder-water']);
  assert.deepEqual(phone.scheduled.get('within-reminder-water').trigger, { type: 'daily', hour: 9, minute: 30 });
});

test('never asks for the permission, and schedules nothing without it', async () => {
  reset();
  phone.granted = false;
  await syncDailyReminders(on);
  assert.deepEqual(ids(), ['within-cycle-pill']);
  assert.equal(phone.asked, 0);
});

test('a cancel asked after a sync wins', async () => {
  reset();
  await Promise.all([syncDailyReminders(on), cancelDailyReminders()]);
  assert.deepEqual(ids(), ['within-cycle-pill']);
});
