import { Linking } from 'react-native';
import type { HealthField, HealthRead, HealthState } from './types';
import { assembleSleep, bucketIntraday, HR_MAX_ESTIMATE, workoutName, zoneMinutes, type RawSleepSample } from './derive';
import { dayKey } from '@/lib/day-key';

type Lib = typeof import('@kingstinct/react-native-healthkit');

/** Apple Health through HealthKit. Read only: nothing is written. */
const READ = [
  'HKCategoryTypeIdentifierSleepAnalysis',
  'HKQuantityTypeIdentifierHeartRateVariabilitySDNN',
  'HKQuantityTypeIdentifierRestingHeartRate',
  'HKQuantityTypeIdentifierRespiratoryRate',
  'HKQuantityTypeIdentifierOxygenSaturation',
  'HKQuantityTypeIdentifierHeartRate',
  'HKQuantityTypeIdentifierStepCount',
  'HKQuantityTypeIdentifierActiveEnergyBurned',
  'HKQuantityTypeIdentifierAppleExerciseTime',
  'HKQuantityTypeIdentifierAppleSleepingWristTemperature',
  'HKWorkoutTypeIdentifier',
] as const;

/** Loaded only when it is needed. Without it (a failed load), there is simply no health data. */
let lib: Lib | null | undefined;
async function load(): Promise<Lib | null> {
  if (lib === undefined) {
    try { lib = await import('@kingstinct/react-native-healthkit'); } catch { lib = null; }
  }
  return lib;
}

const guard = async <T,>(work: () => Promise<T>, fallback: T): Promise<T> => { try { return await work(); } catch { return fallback; } };
/** Rounded to `decimals`, or null when there is no reading. */
const rounded = (n: number | undefined, decimals = 0) => (n != null && Number.isFinite(n) ? Math.round(n * 10 ** decimals) / 10 ** decimals : null);

/** unavailable (no health app), needs-permission (never asked), ready (asked; data may still be empty). */
async function state(): Promise<HealthState> {
  const hk = await load();
  if (!hk || !(await guard(() => hk.isHealthDataAvailableAsync(), false))) return 'unavailable';
  const status = await guard(() => hk.getRequestStatusForAuthorization({ toRead: READ }), null);
  // 2 (unnecessary) = the sheet was already shown. HealthKit never says whether reading was allowed (privacy), so empty data is just empty.
  return status === 2 ? 'ready' : 'needs-permission';
}

/** Shows the system permission sheet; resolves with the state afterwards. */
async function request(): Promise<HealthState> {
  const hk = await load();
  if (!hk || !(await guard(() => hk.isHealthDataAvailableAsync(), false))) return 'unavailable';
  await guard(() => hk.requestAuthorization({ toRead: READ }), false);
  return 'ready';
}

const stageOf = (value: number): RawSleepSample['stage'] =>
  value === 0 ? 'inbed' : value === 2 ? 'awake' : value === 3 ? 'light' : value === 4 ? 'deep' : value === 5 ? 'rem' : 'unspecified';

function workoutKind(hk: Lib, t: number) {
  const WorkoutActivityType = hk.WorkoutActivityType;
  return t === WorkoutActivityType.running ? 'running' : t === WorkoutActivityType.walking ? 'walking' : t === WorkoutActivityType.cycling ? 'cycling'
    : t === WorkoutActivityType.traditionalStrengthTraining || t === WorkoutActivityType.functionalStrengthTraining ? 'strength'
    : t === WorkoutActivityType.swimming ? 'swimming' : t === WorkoutActivityType.hiking ? 'hiking' : t === WorkoutActivityType.yoga ? 'yoga'
    : t === WorkoutActivityType.highIntensityIntervalTraining ? 'hiit' : 'other';
}

async function readDay(hk: Lib, day: Date): Promise<HealthRead> {
  // A query that throws is different from one with no data: its fields keep what was stored before.
  const failed = new Set<HealthField>();
  const read = async <T,>(fields: HealthField[], work: () => Promise<T>, fallback: T): Promise<T> => {
    try { return await work(); } catch { fields.forEach(f => failed.add(f)); return fallback; }
  };
  const y = day.getFullYear(), m = day.getMonth(), d = day.getDate();
  const dayStart = new Date(y, m, d), dayEnd = new Date(y, m, d + 1);
  const nightStart = new Date(y, m, d - 1, 18), nightEnd = new Date(y, m, d, 18);
  const morningEnd = new Date(y, m, d, 12);
  const over = (startDate: Date, endDate: Date) => ({ filter: { date: { startDate, endDate } }, limit: -1 });

  const [sleepSamples, nightHeart, hrv, resting, resp, spo2, steps, kcal, minutes, heart, workouts, hrvSamples, stepSamples, wristTemp] = await Promise.all([
    read(['sleep', 'sleepHr'], () => hk.queryCategorySamples('HKCategoryTypeIdentifierSleepAnalysis', over(nightStart, nightEnd)), []),
    read(['sleepHr'], () => hk.queryQuantitySamples('HKQuantityTypeIdentifierHeartRate', { ...over(nightStart, nightEnd), unit: 'count/min' }), []),
    read(['hrv', 'hrvKind'], () => hk.queryStatisticsForQuantity('HKQuantityTypeIdentifierHeartRateVariabilitySDNN', ['discreteAverage'], { filter: { date: { startDate: nightStart, endDate: morningEnd } }, unit: 'ms' }), null),
    read(['restingHr'], () => hk.queryStatisticsForQuantity('HKQuantityTypeIdentifierRestingHeartRate', ['discreteAverage'], { filter: { date: { startDate: dayStart, endDate: dayEnd } }, unit: 'count/min' }), null),
    read(['respRate'], () => hk.queryStatisticsForQuantity('HKQuantityTypeIdentifierRespiratoryRate', ['discreteAverage'], { filter: { date: { startDate: nightStart, endDate: morningEnd } }, unit: 'count/min' }), null),
    read(['spo2'], () => hk.queryStatisticsForQuantity('HKQuantityTypeIdentifierOxygenSaturation', ['discreteAverage'], { filter: { date: { startDate: nightStart, endDate: morningEnd } }, unit: '%' }), null),
    read(['steps'], () => hk.queryStatisticsForQuantity('HKQuantityTypeIdentifierStepCount', ['cumulativeSum'], { filter: { date: { startDate: dayStart, endDate: dayEnd } }, unit: 'count' }), null),
    read(['activeKcal'], () => hk.queryStatisticsForQuantity('HKQuantityTypeIdentifierActiveEnergyBurned', ['cumulativeSum'], { filter: { date: { startDate: dayStart, endDate: dayEnd } }, unit: 'kcal' }), null),
    read(['activeMin'], () => hk.queryStatisticsForQuantity('HKQuantityTypeIdentifierAppleExerciseTime', ['cumulativeSum'], { filter: { date: { startDate: dayStart, endDate: dayEnd } }, unit: 'min' }), null),
    read(['maxHr', 'zones', 'intraday'], () => hk.queryQuantitySamples('HKQuantityTypeIdentifierHeartRate', { ...over(dayStart, dayEnd), unit: 'count/min' }), []),
    read(['workouts'], () => hk.queryWorkoutSamples({ filter: { date: { startDate: dayStart, endDate: dayEnd } }, limit: -1 }), []),
    read(['intraday'], () => hk.queryQuantitySamples('HKQuantityTypeIdentifierHeartRateVariabilitySDNN', { ...over(dayStart, dayEnd), unit: 'ms' }), []),
    read(['intraday'], () => hk.queryQuantitySamples('HKQuantityTypeIdentifierStepCount', { ...over(dayStart, dayEnd), unit: 'count' }), []),
    read(['wristTemp'], () => hk.queryStatisticsForQuantity('HKQuantityTypeIdentifierAppleSleepingWristTemperature', ['discreteAverage'], { filter: { date: { startDate: nightStart, endDate: morningEnd } }, unit: 'degC' }), null),
  ]);

  const sleep = assembleSleep(sleepSamples.map(s => ({
    start: s.startDate.getTime(), end: s.endDate.getTime(), stage: stageOf(Number(s.value)),
    source: s.sourceRevision?.source?.bundleIdentifier ?? 'unknown',
  })));
  const bpm = heart.map(s => ({ t: s.startDate.getTime(), bpm: s.quantity }));
  const maxHr = bpm.length ? Math.round(Math.max(...bpm.map(b => b.bpm))) : null;
  const sleepHr = (() => {
    if (!sleep) return null;
    const from = sleep.endMs - sleep.segments.reduce((t, x) => t + x.minutes, 0) * 60000;
    const asleep = nightHeart.filter(h => h.startDate.getTime() >= from && h.startDate.getTime() <= sleep.endMs).map(h => h.quantity);
    return asleep.length ? Math.round(asleep.reduce((t, v) => t + v, 0) / asleep.length) : null;
  })();
  const hrvMs = rounded(hrv?.averageQuantity?.quantity);
  // Some devices report oxygen as a fraction instead of a percentage.
  const oxygen = spo2?.averageQuantity?.quantity;
  return { failed: [...failed], day: {
    date: dayKey(day),
    sleep,
    hrv: hrvMs,
    hrvKind: hrvMs == null ? null : 'sdnn',
    restingHr: rounded(resting?.averageQuantity?.quantity),
    respRate: rounded(resp?.averageQuantity?.quantity, 1),
    spo2: rounded(oxygen != null && oxygen <= 1 ? oxygen * 100 : oxygen),
    sleepHr,
    steps: rounded(steps?.sumQuantity?.quantity),
    activeKcal: rounded(kcal?.sumQuantity?.quantity),
    activeMin: rounded(minutes?.sumQuantity?.quantity),
    maxHr,
    zones: bpm.length ? zoneMinutes(bpm, Math.max(HR_MAX_ESTIMATE, maxHr ?? 0)) : null,
    workouts: workouts.map(w => ({
      name: workoutName(workoutKind(hk, Number(w.workoutActivityType))),
      minutes: Math.round((w.duration?.unit === 's' ? w.duration.quantity / 60 : w.duration?.unit === 'min' ? w.duration.quantity : (w.endDate.getTime() - w.startDate.getTime()) / 60000)),
      kcal: Math.round(w.totalEnergyBurned?.quantity ?? 0),
      startMin: Math.max(0, Math.min(1439, Math.round((w.startDate.getTime() - dayStart.getTime()) / 60000))),
    })).filter(w => w.minutes > 0),
    intraday: bucketIntraday(dayStart.getTime(), bpm, hrvSamples.map(h => ({ t: h.startDate.getTime(), ms: h.quantity })), stepSamples.map(x => ({ t: x.startDate.getTime(), count: x.quantity }))),
    // Apple reports the temperature itself; the app shows how far it sits from the person's own average, worked out later.
    wristTemp: rounded(wristTemp?.averageQuantity?.quantity, 2),
    source: 'healthkit',
  } };
}

export const provider = {
  state,
  request,
  /** Raw daily numbers for each of the given local days (the night counts for the day it ends on). */
  async readDays(days: Date[]): Promise<HealthRead[]> {
    const hk = await load();
    if (!hk) return [];
    const out: HealthRead[] = [];
    for (const day of days) out.push(await readDay(hk, day)); // one day at a time keeps the memory low
    return out;
  },
  /** Opens the health app, where the person changes what this one may read. */
  openSettings() { void Linking.openURL('x-apple-health://'); },
};
