import { clampPercent, nightSummary, type NightPoint, type Segment } from '../sleep/summary';
import type { HealthDay } from '../health/types';
import { baselineDelta } from './recovery';
import { strings } from '@/i18n';

const s = strings({
  pt: { duration: 'Duração', deep: 'Sono profundo', regularity: 'Regularidade' },
  en: { duration: 'Duration', deep: 'Deep sleep', regularity: 'Regularity' },
  es: { duration: 'Duración', deep: 'Sueño profundo', regularity: 'Regularidad' },
  fr: { duration: 'Durée', deep: 'Sommeil profond', regularity: 'Régularité' },
  de: { duration: 'Dauer', deep: 'Tiefschlaf', regularity: 'Regelmäßigkeit' },
  it: { duration: 'Durata', deep: 'Sonno profondo', regularity: 'Regolarità' },
});

/**
 * The three scores, computed here from the raw numbers of the health app. Pure functions: no I/O. Every score is null when there is not enough to say anything honest, and the screens then show their empty state.
 */
export const clamp = (v: number, lo = 0, hi = 100) => Math.min(hi, Math.max(lo, v));
/** Only the readings that exist. */
export const nums = (xs: (number | null | undefined)[]) => xs.filter((x): x is number => x != null && Number.isFinite(x));

type SleepPart = { label: string; value: number | null };
type SleepScore = { score: number; parts: SleepPart[] };

/**
 * Duration, deep sleep, REM and (with at least 3 nights, this one included) regularity. Parts that cannot be measured are left out of the average.
 * Time in bed is not used: phones and watches rarely record the minutes spent awake in bed, so it would always read as perfect.
 * A short night caps the score: each minute under 7 h 30 takes 0.3 points off the ceiling (6 h gives at most 73).
 */
export function sleepScore(segments: Segment[] | null | undefined, startClock: number | null | undefined, earlier: NightPoint[] = []): SleepScore | null {
  const sum = nightSummary(segments, startClock);
  if (!sum || sum.asleep < 60) return null;
  const staged = sum.totals.deep + sum.totals.rem > 0;
  const duration = clamp((sum.asleep / 450) * 100);
  const deep = staged ? clamp((sum.totals.deep / sum.asleep / 0.18) * 100) : null;
  const rem = staged ? clamp((sum.totals.rem / sum.asleep / 0.22) * 100) : null;
  const night: NightPoint = { date: new Date(), bedtimeMin: startClock ?? null, asleepMin: sum.asleep };
  const regularity = regularityScore([...earlier, night]);
  const weighted: [number | null, number][] = [[duration, 0.45], [deep, 0.2], [rem, 0.2], [regularity, 0.15]];
  const used = weighted.filter((w): w is [number, number] => w[0] != null);
  const total = used.reduce((a, [, w]) => a + w, 0);
  const raw = used.reduce((a, [v, w]) => a + v * w, 0) / total;
  const ceiling = 100 - 0.3 * Math.max(0, 450 - sum.asleep);
  const score = Math.round(Math.min(raw, ceiling));
  return {
    score: clamp(score),
    parts: [
      { label: s.duration, value: Math.round(duration) },
      { label: s.deep, value: deep == null ? null : Math.round(deep) },
      { label: 'REM', value: rem == null ? null : Math.round(rem) },
      { label: s.regularity, value: regularity == null ? null : Math.round(regularity) },
    ],
  };
}

/** 100 when the bedtimes stay within about 20 minutes of each other, 0 at 2 hours or more apart. Needs 3 nights. */
export function regularityScore(nights: NightPoint[]): number | null {
  // Measured from 18:00 so that 23:30 and 01:15 sit next to each other instead of 22 hours apart.
  const bed = nums(nights.map(n => n.bedtimeMin)).map(m => (((m - 18 * 60) % 1440) + 1440) % 1440);
  if (bed.length < 3) return null;
  const mean = bed.reduce((a, b) => a + b, 0) / bed.length;
  const spread = Math.sqrt(bed.reduce((a, b) => a + (b - mean) ** 2, 0) / bed.length);
  return clamp(100 - ((spread - 20) / 100) * 100);
}

type RecoveryInput = {
  hrv: number | null; restingHr: number | null; respRate: number | null; sleepScore: number | null;
  history: { hrv: number | null; restingHr: number | null; respRate: number | null }[];
};

/** Heart rate variability and resting heart rate against the person's own last two weeks, plus the night's sleep and breathing. Needs HRV or resting heart rate with 3 earlier days. */
export function recoveryScore(i: RecoveryInput): number | null {
  const hrv = baselineDelta(i.hrv, i.history.map(h => h.hrv));
  const rhr = baselineDelta(i.restingHr, i.history.map(h => h.restingHr));
  if (!hrv && !rhr) return null;
  const resp = baselineDelta(i.respRate, i.history.map(h => h.respRate));
  const parts: [number | null, number][] = [
    [hrv ? clamp(50 + 250 * (i.hrv! / hrv.baseline - 1)) : null, 0.4],
    [rhr ? clamp(50 - 400 * (i.restingHr! / rhr.baseline - 1)) : null, 0.25],
    [i.sleepScore, 0.25],
    [resp ? clamp(50 - 200 * (i.respRate! / resp.baseline - 1)) : null, 0.1],
  ];
  const used = parts.filter((p): p is [number, number] => p[0] != null);
  const total = used.reduce((a, [, w]) => a + w, 0);
  return clampPercent(used.reduce((a, [v, w]) => a + v * w, 0) / total);
}

const ZONE_WEIGHTS = [0.5, 2, 3, 4, 5];

/** Time in the heart-rate zones (heavier the higher the zone) plus steps, squeezed into 0–100 so that a hard hour is high and a quiet day is low. Null when nothing was recorded. */
export function strainScore(d: Pick<HealthDay, 'steps' | 'activeMin' | 'zones'>): number | null {
  const zones = d.zones && d.zones.length === 5 ? nums(d.zones) : [];
  const zoned = zones.length === 5 && zones.some(m => m > 0);
  if (!zoned && !(d.steps && d.steps > 0) && !(d.activeMin && d.activeMin > 0)) return null;
  const zoneLoad = zoned ? zones.reduce((a, m, k) => a + m * ZONE_WEIGHTS[k], 0) : (d.activeMin ?? 0) * 2;
  const stepsLoad = (d.steps ?? 0) / 150;
  return clampPercent(100 * (1 - Math.exp(-(zoneLoad + stepsLoad) / 220)));
}
