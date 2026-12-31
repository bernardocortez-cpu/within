import type { HealthSleep, IntradayBlock, SleepStageName } from './types';

/** Pure helpers for the Apple Health reader. No I/O. */
export type RawSleepSample = { start: number; end: number; stage: SleepStageName | 'unspecified' | 'inbed'; source: string };

const MIN = 60_000;

/**
 * One night out of the raw samples of a window. Several apps can write the same night (the phone says "in bed", the watch
 * gives the stages): only the source with the most staged sleep is used, overlaps are cut, and short gaps count as awake.
 * Returns null when there is under an hour of sleep (a nap does not replace the night).
 */
export function assembleSleep(samples: RawSleepSample[]): HealthSleep | null {
  const usable = samples.filter(s => s.stage !== 'inbed' && Number.isFinite(s.start) && Number.isFinite(s.end) && s.end > s.start);
  if (usable.length === 0) return null;
  const bySource = new Map<string, RawSleepSample[]>();
  usable.forEach(s => bySource.set(s.source, [...(bySource.get(s.source) ?? []), s]));
  const score = (xs: RawSleepSample[]) => xs.reduce((a, s) => a + (s.end - s.start) * (s.stage === 'unspecified' || s.stage === 'awake' ? 1 : 3), 0);
  const best = [...bySource.values()].sort((a, b) => score(b) - score(a))[0];
  const sorted = [...best].sort((a, b) => a.start - b.start || a.end - b.end);
  const clipped: RawSleepSample[] = [];
  for (const s of sorted) {
    const start = Math.max(s.start, clipped.length ? clipped[clipped.length - 1].end : s.start);
    if (s.end > start) clipped.push({ ...s, start });
  }
  const clusters: RawSleepSample[][] = [];
  for (const s of clipped) {
    const last = clusters[clusters.length - 1];
    if (last && s.start - last[last.length - 1].end <= 60 * MIN) last.push(s);
    else clusters.push([s]);
  }
  const asleepOf = (c: RawSleepSample[]) => c.filter(s => s.stage !== 'awake').reduce((a, s) => a + (s.end - s.start), 0);
  const night = clusters.sort((a, b) => asleepOf(b) - asleepOf(a))[0];
  if (!night || asleepOf(night) < 60 * MIN) return null;
  const segments: HealthSleep['segments'] = [];
  const push = (stage: SleepStageName, ms: number) => {
    const minutes = Math.round(ms / MIN);
    if (minutes <= 0) return;
    const last = segments[segments.length - 1];
    if (last && last.stage === stage) last.minutes += minutes;
    else segments.push({ stage, minutes });
  };
  night.forEach((s, i) => {
    if (i > 0) push('awake', s.start - night[i - 1].end);
    push(s.stage === 'unspecified' ? 'light' : (s.stage as SleepStageName), s.end - s.start);
  });
  const first = new Date(night[0].start);
  return { startClock: first.getHours() * 60 + first.getMinutes(), endMs: night[night.length - 1].end, segments };
}

/** Minutes in each heart-rate zone (50–60 %, 60–70 %, 70–80 %, 80–90 %, 90 %+ of the maximum). A sample counts until the next one, at most 2 minutes: the watch records sparsely when resting, and counting 5 minutes per sample made ordinary walking look like training. */
export function zoneMinutes(samples: { t: number; bpm: number }[], hrMax: number): number[] {
  const zones = [0, 0, 0, 0, 0];
  const sorted = [...samples].filter(s => Number.isFinite(s.bpm) && Number.isFinite(s.t)).sort((a, b) => a.t - b.t);
  sorted.forEach((s, i) => {
    const next = sorted[i + 1];
    const minutes = Math.min(2, next ? (next.t - s.t) / MIN : 1);
    const ratio = s.bpm / hrMax;
    if (ratio < 0.5) return;
    zones[Math.min(4, Math.floor((ratio - 0.5) / 0.1))] += minutes;
  });
  return zones.map(m => Math.round(m));
}

export const HR_MAX_ESTIMATE = 190;

/** Portuguese name of a workout kind. */
export function workoutName(kind: 'running' | 'walking' | 'cycling' | 'strength' | 'swimming' | 'hiking' | 'yoga' | 'hiit' | 'other'): string {
  return { running: 'Corrida', walking: 'Caminhada', cycling: 'Ciclismo', strength: 'Treino de força', swimming: 'Natação', hiking: 'Caminhada em trilho', yoga: 'Yoga', hiit: 'Treino intervalado', other: 'Treino' }[kind];
}

const BLOCK = 30 * MIN;

/**
 * Half-hour blocks of one day from the raw samples: average heart rate, average variability, and "still" when fewer than
 * 30 steps were taken in the block. Blocks with neither heart rate nor variability are dropped. `dayStart` is local midnight (ms).
 */
export function bucketIntraday(dayStart: number, hr: { t: number; bpm: number }[], hrv: { t: number; ms: number }[], steps: { t: number; count: number }[]): IntradayBlock[] {
  const at = (t: number) => Math.floor((t - dayStart) / BLOCK);
  const acc = Array.from({ length: 48 }, () => ({ hr: [] as number[], hrv: [] as number[], steps: 0 }));
  const add = (t: number, fn: (b: (typeof acc)[number]) => void) => { const i = at(t); if (i >= 0 && i < 48) fn(acc[i]); };
  hr.forEach(s => { if (Number.isFinite(s.bpm) && s.bpm > 0) add(s.t, b => b.hr.push(s.bpm)); });
  hrv.forEach(s => { if (Number.isFinite(s.ms) && s.ms > 0) add(s.t, b => b.hrv.push(s.ms)); });
  steps.forEach(s => { if (Number.isFinite(s.count)) add(s.t, b => { b.steps += s.count; }); });
  const mean = (xs: number[]) => (xs.length ? Math.round((xs.reduce((a, v) => a + v, 0) / xs.length) * 10) / 10 : null);
  return acc.map((b, i) => ({ m: i * 30, hrv: mean(b.hrv), hr: mean(b.hr), still: b.steps < 30 })).filter(b => b.hr != null || b.hrv != null);
}
