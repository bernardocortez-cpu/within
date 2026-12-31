/** Pure rules for which days to read from the health app and what of a new read may replace what is stored. No I/O. */
import type { HealthDay, HealthField, HealthRead } from './types';

/** Days read the first time (the baselines need history). */
const FIRST_DAYS = 15;
/** Days that can still change, read on every refresh. */
const RECENT_DAYS = 3;
/** The furthest back a gap is filled. */
const MAX_DAYS = 30;

const dayNumber = (year: number, month: number, day: number) => Date.UTC(year, month, day) / 86_400_000;
const numberOf = (date: string) => { const [y, m, d] = date.split('-').map(Number); return dayNumber(y, m - 1, d); };

/**
 * The local days to read, oldest first. After the first two weeks: everything since the newest stored day (it was read
 * while still in progress, and the days after it were never read because the app was closed), never fewer than the last three.
 * `todayOnly` skips the days before when they were read a moment ago and today is already stored.
 */
export function daysToRead(stored: HealthDay[], now = new Date(), full = false, todayOnly = false): Date[] {
  const today = dayNumber(now.getFullYear(), now.getMonth(), now.getDate());
  const newest = stored.reduce((max, d) => {
    const n = numberOf(d.date);
    return Number.isFinite(n) && n <= today && n > max ? n : max;
  }, -Infinity);
  const sinceNewest = Number.isFinite(newest) ? Math.min(MAX_DAYS, today - newest + 2) : 0;
  // Days stored before stress existed have no half-hour blocks: read the two weeks again once to fill them.
  const missingBlocks = stored.some(d => d.intraday === undefined && numberOf(d.date) > today - FIRST_DAYS);
  const base = full || stored.length < 7 || missingBlocks ? FIRST_DAYS : RECENT_DAYS;
  const n = todayOnly && base === RECENT_DAYS && newest === today ? 1 : Math.max(base, sinceNewest);
  return Array.from({ length: n }, (_, i) => new Date(now.getFullYear(), now.getMonth(), now.getDate() - (n - 1 - i)));
}

const within = (v: number | null, lo: number, hi: number) => (v != null && Number.isFinite(v) && v >= lo && v <= hi ? v : null);

/** One impossible value (a sensor glitch) becomes "no value" instead of making the whole day fail validation. */
export function sanitizeDay(d: HealthDay): HealthDay {
  const hrv = within(d.hrv, 1, 400);
  const sleep = d.sleep && d.sleep.startClock >= 0 && d.sleep.startClock < 1440 && Number.isFinite(d.sleep.endMs)
    ? { ...d.sleep, segments: d.sleep.segments.filter(s => Number.isFinite(s.minutes) && s.minutes > 0 && s.minutes <= 1440).slice(0, 500) }
    : null;
  const out: HealthDay = {
    ...d,
    sleep,
    hrv,
    hrvKind: hrv == null ? null : d.hrvKind,
    restingHr: within(d.restingHr, 20, 250),
    respRate: within(d.respRate, 3, 60),
    spo2: within(d.spo2, 50, 100),
    sleepHr: within(d.sleepHr, 20, 250),
    steps: within(d.steps, 0, 200_000),
    activeKcal: within(d.activeKcal, 0, 20_000),
    activeMin: within(d.activeMin, 0, 1440),
    maxHr: within(d.maxHr, 20, 260),
    zones: d.zones && d.zones.length === 5 && d.zones.every(m => within(m, 0, 1440) != null) ? d.zones : null,
    workouts: d.workouts.filter(w => within(w.minutes, 0, 1440) != null && within(w.kcal, 0, 20_000) != null).map(w => ({ ...w, name: w.name.slice(0, 60) })).slice(0, 30),
  };
  if (d.intraday) out.intraday = d.intraday.filter(b => within(b.m, 0, 1439) != null).map(b => ({ ...b, hrv: within(b.hrv, 1, 400), hr: within(b.hr, 20, 250) })).slice(0, 48);
  if (d.wristTemp !== undefined) out.wristTemp = within(d.wristTemp, 20, 45);
  return out;
}

export const isEmptyDay = (d: HealthDay) => !d.sleep && d.hrv == null && d.restingHr == null && d.respRate == null && d.spo2 == null && !d.steps && !d.activeKcal && !d.activeMin && d.maxHr == null && !d.zones && d.workouts.length === 0;

/** The fields every provider reads (wrist temperature only exists on the Apple Watch, so it does not count here). */
export const CORE_FIELDS: HealthField[] = ['sleep', 'sleepHr', 'hrv', 'hrvKind', 'restingHr', 'respRate', 'spo2', 'steps', 'activeKcal', 'activeMin', 'maxHr', 'zones', 'intraday', 'workouts'];

/** True when nothing at all could be read: the health app itself is not answering. */
export const readFailed = (read: HealthRead) => CORE_FIELDS.every(f => read.failed.includes(f));

/**
 * What to store for a day, or null to leave things as they are. A field that could not be read keeps its stored value,
 * and a stored day is never replaced by an empty one (permission taken back, health app unavailable).
 */
export function mergeRead(before: HealthDay | undefined, read: HealthRead): HealthDay | null {
  const day = sanitizeDay(read.day);
  if (before) {
    for (const field of read.failed) {
      if (before[field] !== undefined) Object.assign(day, { [field]: before[field] });
    }
  }
  if (isEmptyDay(day)) return null;
  if (before && JSON.stringify(before) === JSON.stringify(day)) return null;
  return day;
}
