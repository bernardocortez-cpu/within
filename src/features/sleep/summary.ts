/** Pure helpers behind the consistency and sleep cards of the sleep screen. No UI, no I/O. */

import { strings } from '@/i18n';

export type NightPoint = { date: Date; bedtimeMin: number | null; asleepMin: number | null };

const DAY = 1440;
/** Bedtimes are measured from 18:00 so that 23:30 and 01:15 sit next to each other instead of 22 h apart. */
const ORIGIN = 18 * 60;
const shift = (clock: number) => (((clock - ORIGIN) % DAY) + DAY) % DAY;
const unshift = (s: number) => (((s + ORIGIN) % DAY) + DAY) % DAY;

export function formatClock(minutes: number) {
  const m = Math.round(((minutes % DAY) + DAY) % DAY) % DAY;
  return `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
}

/** "7 h 51 min", "45 min", "8 h". Rounds once, in minutes, so 59.6 min never prints as "60 min". */
export function formatDuration(minutes: number) {
  const total = Math.max(0, Math.round(minutes));
  const h = Math.floor(total / 60);
  const m = total % 60;
  if (h === 0) return `${m} min`;
  return m === 0 ? `${h} h` : `${h} h ${m} min`;
}

const s = strings({
  pt: {
    initials: ['D', 'S', 'T', 'Q', 'Q', 'S', 'S'], usualBedtime: 'Foste dormir à hora habitual.',
    offBedtime: (time: string, earlier: boolean) => `Foste dormir ${time} ${earlier ? 'mais cedo' : 'mais tarde'} do que o habitual.`,
    average: (time: string, nights: number, days: number) => `Em média, dormiste ${time} ${nights === days ? 'nos últimos 7 dias' : `em ${nights} de ${days} noites`}.`,
  },
  en: {
    initials: ['S', 'M', 'T', 'W', 'T', 'F', 'S'], usualBedtime: 'You went to bed at your usual time.',
    offBedtime: (time: string, earlier: boolean) => `You went to bed ${time} ${earlier ? 'earlier' : 'later'} than usual.`,
    average: (time: string, nights: number, days: number) => `On average, you slept ${time} ${nights === days ? 'over the last 7 days' : `on ${nights} of ${days} nights`}.`,
  },
  es: {
    initials: ['D', 'L', 'M', 'X', 'J', 'V', 'S'], usualBedtime: 'Te acostaste a la hora habitual.',
    offBedtime: (time: string, earlier: boolean) => `Te acostaste ${time} ${earlier ? 'antes' : 'más tarde'} de lo habitual.`,
    average: (time: string, nights: number, days: number) => `De media, dormiste ${time} ${nights === days ? 'en los últimos 7 días' : `en ${nights} de ${days} noches`}.`,
  },
  fr: {
    initials: ['D', 'L', 'M', 'M', 'J', 'V', 'S'], usualBedtime: 'Tu t’es couché à l’heure habituelle.',
    offBedtime: (time: string, earlier: boolean) => `Tu t’es couché ${time} plus ${earlier ? 'tôt' : 'tard'} que d’habitude.`,
    average: (time: string, nights: number, days: number) => `En moyenne, tu as dormi ${time} ${nights === days ? 'sur les 7 derniers jours' : `sur ${nights} nuits sur ${days}`}.`,
  },
  de: {
    initials: ['S', 'M', 'D', 'M', 'D', 'F', 'S'], usualBedtime: 'Du bist zur gewohnten Zeit ins Bett gegangen.',
    offBedtime: (time: string, earlier: boolean) => `Du bist ${time} ${earlier ? 'früher' : 'später'} als sonst ins Bett gegangen.`,
    average: (time: string, nights: number, days: number) => `Im Schnitt hast du ${nights === days ? 'in den letzten 7 Tagen' : `in ${nights} von ${days} Nächten`} ${time} geschlafen.`,
  },
  it: {
    initials: ['D', 'L', 'M', 'M', 'G', 'V', 'S'], usualBedtime: 'Sei andato a letto alla solita ora.',
    offBedtime: (time: string, earlier: boolean) => `Sei andato a letto ${time} ${earlier ? 'prima' : 'più tardi'} del solito.`,
    average: (time: string, nights: number, days: number) => `In media hai dormito ${time} ${nights === days ? 'negli ultimi 7 giorni' : `in ${nights} notti su ${days}`}.`,
  },
});

export const weekdayInitial = (d: Date) => s.initials[d.getDay()];

const present = <T,>(xs: (T | null)[]): T[] => xs.filter((x): x is T => x != null && Number.isFinite(x as number));
const mean = (xs: number[]) => xs.reduce((a, b) => a + b, 0) / xs.length;

type Consistency = {
  /** null = not enough nights to say anything honest. */
  title: string | null;
  averageClock: number | null;
  lastClock: number | null;
  /** 0..1 height of each night's bar (later bedtime = taller), null where there is no record. */
  bars: (number | null)[];
  /** 0..1 height of the average line. */
  averageBar: number | null;
};

const MIN_NIGHTS = 3;
const SAME_AS_USUAL = 5; // minutes

export function consistency(nights: NightPoint[]): Consistency {
  const shifted = nights.map(n => (n.bedtimeMin == null || !Number.isFinite(n.bedtimeMin) ? null : shift(n.bedtimeMin)));
  const values = present(shifted);
  const last = shifted[shifted.length - 1] ?? null;
  const empty: Consistency = { title: null, averageClock: null, lastClock: last == null ? null : unshift(last), bars: shifted.map(() => null), averageBar: null };
  if (values.length < MIN_NIGHTS) return empty;
  const avg = mean(values);
  const lo = Math.min(...values, avg);
  const hi = Math.max(...values, avg);
  // A floor on the range keeps near-identical bedtimes from looking wildly different (and avoids dividing by zero).
  const range = Math.max(hi - lo, 60);
  const mid = (hi + lo) / 2;
  const scale = (v: number) => Math.min(1, Math.max(0, 0.5 + (v - mid) / range));
  let title: string | null = null;
  if (last != null) {
    const others = present(shifted.slice(0, -1));
    const usual = others.length >= 2 ? mean(others) : avg;
    const diff = Math.round(last - usual);
    title = Math.abs(diff) <= SAME_AS_USUAL ? s.usualBedtime : s.offBedtime(formatDuration(Math.abs(diff)), diff < 0);
  }
  return { title, averageClock: unshift(avg), lastClock: last == null ? null : unshift(last), bars: shifted.map(v => (v == null ? null : scale(v))), averageBar: scale(avg) };
}

type WeekBar = { initial: string; ratio: number | null; minutes: number | null };
type Week = { title: string | null; averageMinutes: number | null; bars: WeekBar[]; averageRatio: number | null };

/** Bars share a scale of at least 8 h, so a short week looks short instead of filling the card. */
const MIN_SCALE_MIN = 8 * 60;

export function weekSummary(nights: NightPoint[]): Week {
  const days = nights.slice(-7);
  const values = present(days.map(d => d.asleepMin));
  if (values.length === 0) return { title: null, averageMinutes: null, bars: days.map(d => ({ initial: weekdayInitial(d.date), ratio: null, minutes: null })), averageRatio: null };
  const avg = mean(values);
  const top = Math.max(MIN_SCALE_MIN, ...values);
  return {
    title: s.average(formatDuration(avg), values.length, days.length),
    averageMinutes: avg,
    bars: days.map(d => ({ initial: weekdayInitial(d.date), minutes: d.asleepMin, ratio: d.asleepMin == null || !Number.isFinite(d.asleepMin) ? null : Math.min(1, Math.max(0, d.asleepMin / top)) })),
    averageRatio: avg / top,
  };
}

export type Stage = 'awake' | 'rem' | 'light' | 'deep';
export type Segment = { stage: Stage; minutes: number };

export type NightSummary = {
  inBed: number;
  asleep: number;
  totals: Record<Stage, number>;
  startClock: number;
  endClock: number;
  /** Minutes from getting into bed to the first sleep stage. */
  latency: number;
  /** Times the person woke up after having fallen asleep (a wake-up at the very end is getting up, not a waking). */
  awakenings: number;
  /** Whole-hour marks that fit inside the night: `at` is 0..1 along the night. */
  ticks: { at: number; label: string }[];
};

/** Returns null when there is nothing to show, so the screen can render an honest empty state. */
export function nightSummary(segments: Segment[] | null | undefined, startClock: number | null | undefined): NightSummary | null {
  const clean = (segments ?? []).filter(s => Number.isFinite(s.minutes) && s.minutes > 0);
  const inBed = clean.reduce((a, s) => a + s.minutes, 0);
  if (clean.length === 0 || inBed <= 0 || startClock == null || !Number.isFinite(startClock)) return null;
  const totals: Record<Stage, number> = { awake: 0, rem: 0, light: 0, deep: 0 };
  clean.forEach(s => { totals[s.stage] += s.minutes; });
  const asleep = totals.rem + totals.light + totals.deep;
  const firstSleep = clean.findIndex(s => s.stage !== 'awake');
  const latency = firstSleep <= 0 ? 0 : clean.slice(0, firstSleep).reduce((a, s) => a + s.minutes, 0);
  let lastSleep = -1;
  clean.forEach((s, i) => { if (s.stage !== 'awake') lastSleep = i; });
  let awakenings = 0;
  clean.forEach((s, i) => { if (s.stage === 'awake' && i > firstSleep && firstSleep >= 0 && i < lastSleep) awakenings += 1; });
  const step = inBed > 9 * 60 ? 3 : inBed > 5 * 60 ? 2 : 1;
  const ticks: { at: number; label: string }[] = [];
  const firstHour = Math.ceil(startClock / 60);
  for (let h = firstHour; h * 60 < startClock + inBed; h += 1) {
    if (h % step !== 0) continue;
    const at = (h * 60 - startClock) / inBed;
    if (at < 0.05 || at > 0.95) continue; // too close to the edge to label cleanly
    ticks.push({ at, label: formatClock(h * 60) });
  }
  return { inBed, asleep, totals, startClock, endClock: startClock + inBed, latency, awakenings, ticks };
}

/** Five stars in halves from a 0–100 score: 83 → 4 (83/20 = 4.15, nearest half), 88 → 4.5. */
export function stars(score: number | null | undefined): ('star' | 'star-half' | 'star-outline')[] {
  if (score == null || !Number.isFinite(score)) return [];
  const halves = Math.round((Math.min(100, Math.max(0, score)) / 100) * 10);
  return Array.from({ length: 5 }, (_, i) => (halves >= (i + 1) * 2 ? 'star' : halves === i * 2 + 1 ? 'star-half' : 'star-outline'));
}

export const clampPercent = (v: number | null | undefined) => (v == null || !Number.isFinite(v) ? null : Math.min(100, Math.max(0, Math.round(v))));
