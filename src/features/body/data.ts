import { useEffect, useMemo, useState } from 'react';
import { useActivities } from '../activity/provider';
import { documentsOf } from '../wellness/model';
import { useWellness } from '../wellness/provider';
import type { HealthDay } from '../health/types';
import type { NightPoint, Segment } from '../sleep/summary';
import { nightSummary } from '../sleep/summary';
import { recoveryScore, sleepScore, strainScore } from './scores';
import { stressBase, stressDay, type StressDay } from './stress';
import { energyDay } from '../energy/energy';
import type { EnergyDay } from '../energy/types';
import { dayKey } from '@/lib/day-key';

/**
 * What the sleep, recovery and strain screens and the three rings on the home tab show, worked out from the daily numbers read
 * from the health app. A day without enough data gives null, and the screens then show their empty state.
 */
type RecoveryDay = { score: number; hrv: number | null; restingHr: number | null; resp: number | null; sleepMin: number | null };
type Workout = { name: string; minutes: number; kcal: number };
type StrainDay = { score: number; activeKcal: number | null; steps: number | null; activeMin: number | null; maxHr: number | null; zones: number[]; workouts: Workout[] };
export type NightData = {
  score: number | null;
  startClock: number;
  segments: Segment[];
  parts: { label: string; value: number | null; color: string }[];
  /** Every metric may be missing (no sensor, no permission): the card then shows "--". */
  metrics: { hr: number | null; hrv: number | null; spo2: number | null; resp: number | null };
};

const PART_COLORS = ['#7C66FF', '#5B47E0', '#FF7A90', '#34C77B'];
const HISTORY = 14;

/** Last `n` days ending on `end`, oldest first. */
export function lastDays(end: Date, n: number): Date[] {
  return Array.from({ length: n }, (_, i) => new Date(end.getFullYear(), end.getMonth(), end.getDate() - (n - 1 - i)));
}

type Body = {
  sleepScoreOf: (day: Date) => number | null;
  nightOf: (day: Date) => NightData | null;
  nightsOf: (end: Date) => NightPoint[];
  recoveryOf: (day: Date) => RecoveryDay | null;
  strainOf: (day: Date) => StrainDay | null;
  stressOf: (day: Date) => StressDay | null;
  energyOf: (day: Date) => EnergyDay | null;
  /** The raw numbers of a day, for the cards that show them as they are. */
  dayOf: (day: Date) => HealthDay | null;
  /** The earlier days (up to 14, oldest first) that have data, for baselines. */
  earlierOf: (day: Date) => HealthDay[];
};

/** Workouts recorded in the app, to count in the energy of the day. */
type Trained = { startedAt: number; activeMs: number };

function buildBody(list: HealthDay[], trained: Trained[] = [], now: number | null = null): Body {
  const days = new Map(list.map(d => [d.date, d]));
  const at = (d: Date) => days.get(dayKey(d)) ?? null;
  const dayBefore = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate() - 1);
  const earlierOf = (d: Date) => lastDays(dayBefore(d), HISTORY).map(at).filter((x): x is HealthDay => !!x);
  const memo = <T,>() => new Map<string, T>();
  const nights = memo<NightData | null>(), recoveries = memo<RecoveryDay | null>();

  const nightsOf = (end: Date): NightPoint[] => lastDays(end, HISTORY).map(date => {
    const s = at(date)?.sleep;
    const sum = s ? nightSummary(s.segments, s.startClock) : null;
    return { date, bedtimeMin: s && sum ? s.startClock : null, asleepMin: sum ? sum.asleep : null };
  });

  const nightOf = (d: Date): NightData | null => {
    const key = dayKey(d);
    if (nights.has(key)) return nights.get(key)!;
    const day = at(d);
    const s = day?.sleep;
    let result: NightData | null = null;
    if (day && s && nightSummary(s.segments, s.startClock)) {
      const scored = sleepScore(s.segments, s.startClock, nightsOf(dayBefore(d)));
      result = {
        score: scored?.score ?? null,
        startClock: s.startClock,
        segments: s.segments,
        parts: (scored?.parts ?? []).map((p, i) => ({ ...p, color: PART_COLORS[i] })),
        metrics: { hr: day.sleepHr, hrv: day.hrv, spo2: day.spo2, resp: day.respRate },
      };
    }
    nights.set(key, result);
    return result;
  };

  const recoveryOf = (d: Date): RecoveryDay | null => {
    const key = dayKey(d);
    if (recoveries.has(key)) return recoveries.get(key)!;
    const day = at(d);
    let result: RecoveryDay | null = null;
    if (day) {
      // SDNN and RMSSD variability are different measures: only compare like with like.
      const history = earlierOf(d)
        .map(x => ({ hrv: x.hrvKind === day.hrvKind ? x.hrv : null, restingHr: x.restingHr, respRate: x.respRate }));
      const score = recoveryScore({ hrv: day.hrv, restingHr: day.restingHr, respRate: day.respRate, sleepScore: nightOf(d)?.score ?? null, history });
      if (score != null) {
        const sum = day.sleep ? nightSummary(day.sleep.segments, day.sleep.startClock) : null;
        result = { score, hrv: day.hrv, restingHr: day.restingHr, resp: day.respRate, sleepMin: sum ? Math.round(sum.asleep) : null };
      }
    }
    recoveries.set(key, result);
    return result;
  };

  const stressOf = (d: Date) => stressDay(at(d), earlierOf(d));
  const energies = memo<EnergyDay | null>();
  const energyFor = (d: Date, previousEnd: number | null) => {
    const day = at(d);
    const midnight = new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
    const today = now != null && dayKey(d) === dayKey(new Date(now));
    const sessions = [
      ...trained.map(t => ({ from: (t.startedAt - midnight) / 60000, to: (t.startedAt + t.activeMs - midnight) / 60000 })),
      ...(day?.workouts ?? []).flatMap(w => (w.startMin == null ? [] : [{ from: w.startMin, to: w.startMin + w.minutes }])),
    ].filter(x => x.to > 0 && x.from < 1440 && x.to > x.from);
    return energyDay({
      sessions, now: today ? (now - midnight) / 60000 : null,
      day, previousEnd, sleepScore: nightOf(d)?.score ?? null, recovery: recoveryOf(d)?.score ?? null, stress: stressOf(d),
      restingHr: stressBase(earlierOf(d), day?.hrvKind ?? null).restingHr ?? day?.restingHr ?? null,
    });
  };
  const energyOf = (d: Date): EnergyDay | null => {
    const key = dayKey(d);
    // The previous day is worked out without its own night, so this never walks back further than one day.
    if (!energies.has(key)) energies.set(key, energyFor(d, energyFor(dayBefore(d), null)?.current ?? null));
    return energies.get(key)!;
  };

  return {
    sleepScoreOf: d => nightOf(d)?.score ?? null,
    nightOf,
    nightsOf,
    recoveryOf,
    stressOf,
    energyOf,
    dayOf: at,
    earlierOf,
    strainOf: d => {
      const day = at(d);
      const score = day ? strainScore(day) : null;
      if (!day || score == null) return null;
      return { score, activeKcal: day.activeKcal, steps: day.steps, activeMin: day.activeMin, maxHr: day.maxHr, zones: day.zones ?? [0, 0, 0, 0, 0], workouts: day.workouts };
    },
  };
}

const HALF_HOUR = 30 * 60000;

/** The stored days of the signed-in person, ready to ask by date. Rebuilt when they change and every half hour. */
export function useBody(): Body {
  const { documents } = useWellness();
  const { activities } = useActivities();
  // Moves once every half hour, so today keeps up with the clock.
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const timer = setInterval(() => setNow(before => (Math.floor(Date.now() / HALF_HOUR) === Math.floor(before / HALF_HOUR) ? before : Date.now())), 60000);
    return () => clearInterval(timer);
  }, []);
  return useMemo(() => {
    const done = activities.filter(a => a.status === 'completed' && !a.deletedAt);
    return buildBody(documentsOf(documents, 'body-day').map(d => d.data), done, now);
  }, [documents, activities, now]);
}
