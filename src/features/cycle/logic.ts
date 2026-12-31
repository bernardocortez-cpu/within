// Pure rules of the cycle feature: no React, no storage, no native modules, so they run in tests/cycle*.test.mjs.
// Everything here is an estimate from the person's own records, never a clinical conclusion.
import { dayKey, fromKey } from '@/lib/day-key';

type Flow = 'spotting' | 'light' | 'medium' | 'heavy' | 'unspecified';
type DayRecord = { date: string; flow: Flow | null; symptoms: readonly string[]; ovulationTest?: string | null };
type Declared = { cycleDays: number | null; periodDays: number | null };
type Period = { start: string; end: string; days: number };
export type Phase = 'menstrual' | 'follicular' | 'ovulation' | 'luteal';

/** Cycles outside this range are taken as a gap in the records, not as a real cycle. */
const MIN_CYCLE = 15;
export const MAX_CYCLE = 60;
const RECENT = 6;
const LUTEAL_DAYS = 14;

// Counted in UTC so that a clock change never adds or removes a day.
const serial = (key: string) => { const [y, m, d] = key.split('-').map(Number); return Date.UTC(y, m - 1, d) / 86_400_000; };
export const daysBetween = (from: string, to: string) => serial(to) - serial(from);
export const addDays = (key: string, n: number) => new Date((serial(key) + n) * 86_400_000).toISOString().slice(0, 10);

export const bleeds = (flow: Flow | null) => flow !== null && flow !== 'spotting';

function median(values: number[]) {
  const s = [...values].sort((a, b) => a - b), mid = s.length >> 1;
  return Math.round(s.length % 2 ? s[mid] : (s[mid - 1] + s[mid]) / 2);
}

/**
 * Bleeding days grouped into periods, oldest first. Up to two missing days do not split a period; bleeding that
 * comes back less than 15 days after the last start is not the beginning of a new cycle. Spotting never counts.
 */
export function periodsOf(records: readonly DayRecord[]): Period[] {
  const dates = [...new Set(records.filter(r => bleeds(r.flow)).map(r => r.date))].sort();
  const periods: Period[] = [];
  for (const date of dates) {
    const last = periods[periods.length - 1];
    if (last && daysBetween(last.end, date) <= 3) {
      last.end = date;
      last.days = daysBetween(last.start, date) + 1;
    } else if (!last || daysBetween(last.start, date) >= MIN_CYCLE) {
      periods.push({ start: date, end: date, days: 1 });
    }
  }
  return periods;
}

/** Length of each cycle that already ended (start to next start), oldest first. */
export function cyclesOf(periods: readonly Period[]) {
  return periods.slice(1).map((next, i) => ({ start: periods[i].start, periodDays: periods[i].days, length: daysBetween(periods[i].start, next.start) }));
}

export type Summary = {
  periods: Period[];
  /** Day of the current cycle (1 = first day of the last period). */
  cycleDay: number | null;
  cycleLength: number | null;
  periodLength: number | null;
  /** Where the length came from: the records, or what the person declared when there is no finished cycle yet. */
  basis: 'records' | 'declared' | null;
  usedCycles: number;
  variation: number | null;
  irregular: boolean;
  next: { expected: string; from: string; to: string } | null;
  lateDays: number;
  /** No period recorded for so long that predicting would be guessing. */
  stale: boolean;
};

export function summarize(records: readonly DayRecord[], declared: Declared, today: string): Summary {
  const periods = periodsOf(records.filter(r => r.date <= today));
  const lengths = cyclesOf(periods).map(c => c.length).filter(n => n >= MIN_CYCLE && n <= MAX_CYCLE).slice(-RECENT);
  const last = periods[periods.length - 1];
  const basis = lengths.length ? 'records' : declared.cycleDays ? 'declared' : null;
  const cycleLength = lengths.length ? median(lengths) : declared.cycleDays;
  // A period that may still be going on does not count towards the usual length.
  const finished = periods.filter(p => daysBetween(p.end, today) > 2).map(p => p.days).slice(-RECENT);
  const periodLength = finished.length ? median(finished) : declared.periodDays;
  const variation = lengths.length >= 2 ? Math.max(...lengths) - Math.min(...lengths) : null;
  const cycleDay = last ? daysBetween(last.start, today) + 1 : null;
  const stale = cycleDay !== null && cycleDay > Math.max(MAX_CYCLE, (cycleLength ?? 0) * 2);
  let next: Summary['next'] = null;
  if (last && cycleLength && !stale) {
    const margin = variation === null ? 3 : Math.max(1, Math.ceil(variation / 2));
    const expected = addDays(last.start, cycleLength);
    next = { expected, from: addDays(expected, -margin), to: addDays(expected, margin) };
  }
  return {
    periods, cycleDay: stale ? null : cycleDay, cycleLength, periodLength, basis, usedCycles: lengths.length, variation,
    irregular: variation !== null && variation > 7, next, lateDays: next && today > next.to ? daysBetween(next.expected, today) : 0, stale,
  };
}

/**
 * Estimated phase of a day of the current cycle. Menstrual comes from the records; the others need a usual length and
 * are left out when the cycles are irregular or the day is past the expected length. Ovulation is one estimated day,
 * fourteen before the next period, from the lengths only (a positive test does not move it). The fertile window is
 * `fertileWindow`, which does use the test.
 */
export function phaseOn(summary: Summary, records: readonly DayRecord[], date: string): Phase | null {
  if (records.some(r => r.date === date && bleeds(r.flow))) return 'menstrual';
  const last = summary.periods[summary.periods.length - 1];
  if (!last || summary.stale || date < last.start) return null;
  if (date <= last.end) return 'menstrual';
  const { cycleLength, periodLength } = summary;
  if (!cycleLength || summary.irregular) return null;
  const day = daysBetween(last.start, date) + 1;
  const ovulation = cycleLength - LUTEAL_DAYS;
  if (day > cycleLength || ovulation <= (periodLength ?? last.days)) return null;
  return day < ovulation ? 'follicular' : day === ovulation ? 'ovulation' : 'luteal';
}

export type FertileWindow = { from: string; to: string; ovulation: string; fromTest: boolean };

/**
 * Estimated fertile window of the current cycle: from five days before ovulation to one day after. Ovulation is the day
 * after the first positive ovulation test of the cycle or, without one, fourteen days before the next period. Null with
 * irregular or outdated records, without a cycle length, or (with no test) once the period is late. It is an estimate:
 * it must never be shown as a way to avoid a pregnancy, and the days outside it are not "safe".
 */
export function fertileWindow(summary: Summary, records: readonly DayRecord[]): FertileWindow | null {
  const last = summary.periods[summary.periods.length - 1];
  const { cycleLength, periodLength } = summary;
  if (!last || summary.stale || summary.irregular || !cycleLength) return null;
  const test = records.filter(r => r.ovulationTest === 'positive' && r.date >= last.start).map(r => r.date).sort()[0];
  let ovulation: string;
  if (test) ovulation = addDays(test, 1);
  else {
    const day = cycleLength - LUTEAL_DAYS;
    if (summary.lateDays > 0 || day <= (periodLength ?? last.days)) return null;
    ovulation = addDays(last.start, day - 1);
  }
  return { from: addDays(ovulation, -5), to: addDays(ovulation, 1), ovulation, fromTest: !!test };
}

/** Every day of the window, for the calendar. */
export function fertileDays(window: FertileWindow | null): Set<string> {
  const days = new Set<string>();
  if (window) for (let date = window.from; date <= window.to; date = addDays(date, 1)) days.add(date);
  return days;
}

/** Hour of the optional notice about the next period. */
const PERIOD_REMINDER_HOUR = 10;

export type ReminderPlan = { pill: { hour: number; minute: number } | null; period: Date | null };

/** What should be scheduled for these settings. The period notice is on the first day of the expected window. */
export function reminderPlan(
  settings: { enabled: boolean; pillReminder?: string | null; periodReminder?: boolean } | null,
  summary: Pick<Summary, 'next'>, now: Date,
): ReminderPlan {
  if (!settings?.enabled) return { pill: null, period: null };
  const time = /^([01]\d|2[0-3]):([0-5]\d)$/.exec(settings.pillReminder ?? '');
  let period: Date | null = null;
  if (settings.periodReminder && summary.next) {
    period = fromKey(summary.next.from);
    period.setHours(PERIOD_REMINDER_HOUR);
    if (period <= now) period = null;
  }
  return { pill: time ? { hour: Number(time[1]), minute: Number(time[2]) } : null, period };
}

/** Days likely to be a period in the next cycles, for the calendar. */
export function predictedDays(summary: Summary, today: string, cycles = 3): Set<string> {
  const days = new Set<string>();
  if (!summary.next || !summary.cycleLength) return days;
  for (let i = 0; i < cycles; i++) {
    for (let d = 0; d < (summary.periodLength ?? 1); d++) {
      const date = addDays(summary.next.expected, i * summary.cycleLength + d);
      if (date > today) days.add(date);
    }
  }
  return days;
}

export function symptomCounts(records: readonly DayRecord[]) {
  const counts = new Map<string, number>();
  for (const r of records) for (const s of r.symptoms) if (s !== 'fine') counts.set(s, (counts.get(s) ?? 0) + 1);
  return [...counts].sort((a, b) => b[1] - a[1]);
}

// HealthKit's menstrual flow values: 1 unspecified, 2 light, 3 medium, 4 heavy, 5 none.
const HEALTH_FLOW: Record<number, Flow> = { 1: 'unspecified', 2: 'light', 3: 'medium', 4: 'heavy' };
const WEIGHT: Record<Flow, number> = { spotting: 0, unspecified: 1, light: 2, medium: 3, heavy: 4 };

/** One flow per day from the Health app samples; when a day has several, the strongest one stays. */
export function healthDays(samples: readonly { value: number; startDate: Date }[]) {
  const days = new Map<string, Flow>();
  for (const sample of samples) {
    const flow = HEALTH_FLOW[sample.value];
    if (!flow) continue;
    const key = dayKey(sample.startDate), known = days.get(key);
    if (!known || WEIGHT[flow] > WEIGHT[known]) days.set(key, flow);
  }
  return days;
}

type Stored = { deletedAt: number | null; data: { date: string; flow: Flow | null; source: 'manual' | 'healthkit' } };

/**
 * Which imported days are to be written. `stored` includes deleted records: a day the person deleted stays deleted,
 * and a day written by hand is never touched.
 */
export function healthChanges<T extends Stored>(imported: Map<string, Flow>, stored: readonly T[]) {
  const known = new Map(stored.map(d => [d.data.date, d]));
  const changes: { date: string; flow: Flow; previous: T['data'] | undefined }[] = [];
  for (const [date, flow] of imported) {
    const record = known.get(date);
    if (record && (record.deletedAt !== null || record.data.source === 'manual' || record.data.flow === flow)) continue;
    changes.push({ date, flow, previous: record?.data });
  }
  return changes;
}
