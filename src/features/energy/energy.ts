import { clamp } from '../body/scores';
import type { HealthDay } from '../health/types';
import type { StressDay } from '../body/stress';
import type { EnergyDay, EnergyEvent, EnergyFactorKey, EnergyPoint } from './types';

/**
 * Within Energy: an estimate, from 0 to 100, of what is left to spend through the day. Plain arithmetic, no AI.
 *
 * 1. Waking level: recovery 55 % + sleep score 45 % (only one of them when the other is missing).
 * 2. During the night the level climbs from where the previous day ended to the waking level.
 * 3. After waking, each half hour takes a little (being awake), more with stress above 33 and with a heart rate well
 *    above rest while moving. A calm, still half hour (stress under 25) gives a little back.
 *    A recorded training session costs at least SESSION_DRAIN per half hour.
 * With neither recovery nor sleep there is no estimate.
 */
const BLOCK = 30;
const WEIGHT_RECOVERY = 0.55;
const WEIGHT_SLEEP = 0.45;
/** Points per half hour. */
const AWAKE_DRAIN = 1.2;
const MAX_STRESS_DRAIN = 3;
const MAX_ACTIVITY_DRAIN = 6;
const REST_CHARGE = 0.6;
/** A half hour of recorded training costs at least this, with or without a heart rate. */
const SESSION_DRAIN = 3;
const DEFAULT_WAKE_MIN = 7 * 60;

type EnergyInput = {
  day: HealthDay | null;
  sleepScore: number | null;
  recovery: number | null;
  stress: StressDay | null;
  /** The person's usual resting heart rate. */
  restingHr: number | null;
  /** Where the previous day ended; without it the night is left blank. */
  previousEnd: number | null;
  /** Recorded training, as minutes of the day. */
  sessions?: { from: number; to: number }[];
  /** The minute it is now, only for today: time awake keeps costing while the watch has not synced. */
  now?: number | null;
};

export function wakeLevel(recovery: number | null, sleepScore: number | null): number | null {
  if (recovery == null) return sleepScore == null ? null : Math.round(clamp(sleepScore));
  if (sleepScore == null) return Math.round(clamp(recovery));
  return Math.round(clamp(recovery * WEIGHT_RECOVERY + sleepScore * WEIGHT_SLEEP));
}

/** The night as minutes of the day it ended on (the start is negative when it began the evening before). */
function nightWindow(day: HealthDay): { from: number; to: number } | null {
  const sleep = day.sleep;
  if (!sleep) return null;
  const length = sleep.segments.reduce((a, s) => a + s.minutes, 0);
  const to = (sleep.endMs - new Date(`${day.date}T00:00:00`).getTime()) / 60000;
  return length > 0 && Number.isFinite(to) ? { from: to - length, to } : null;
}

export function energyDay({ day, sleepScore, recovery, stress, restingHr, previousEnd, sessions = [], now = null }: EnergyInput): EnergyDay | null {
  const wake = wakeLevel(recovery, sleepScore);
  if (!day || wake == null) return null;
  const night = nightWindow(day);
  const wakeMin = clamp(night ? Math.round(night.to) : DEFAULT_WAKE_MIN, 0, 24 * 60 - BLOCK);
  const firstAwake = Math.ceil(wakeMin / BLOCK) * BLOCK;
  const points: EnergyPoint[] = [];
  const sums: Record<EnergyFactorKey, number> = { sleep: 0, rest: 0, stress: 0, activity: 0, awake: 0 };

  const from = night ? Math.max(0, night.from) : 0;
  for (let m = 0; m < firstAwake; m += BLOCK) {
    let value: number | null = null;
    if (previousEnd != null && night) {
      const share = clamp((m - from) / Math.max(BLOCK, wakeMin - from), 0, 1);
      // Charges fast at first and more slowly towards waking.
      value = Math.round(previousEnd + (wake - previousEnd) * (1 - (1 - share) ** 2));
    }
    points.push({ m, value, asleep: !!night && m + BLOCK > night.from && m < night.to });
  }
  if (previousEnd != null && night) sums.sleep = wake - previousEnd;
  const events: EnergyEvent[] = night ? [{ key: 'sleep', from: Math.round(night.from), to: wakeMin, delta: previousEnd == null ? null : wake - previousEnd }] : [];
  // Neighbouring half hours with the same cause make one stretch.
  const open: Partial<Record<EnergyEvent['key'], EnergyEvent>> = {};

  const blocks = new Map((day.intraday ?? []).map(b => [b.m, b]));
  const stressAt = new Map((stress?.points ?? []).map(p => [p.m, p.value]));
  // The last half hour there is something to say about: a reading, a training session, or one already gone today.
  const lastData = Math.min(24 * 60 - BLOCK, Math.max(-1, ...blocks.keys(), ...sessions.map(x => Math.ceil(x.to / BLOCK) * BLOCK - BLOCK), now == null ? -1 : Math.floor(now / BLOCK) * BLOCK - BLOCK));
  let level = wake;
  points.push({ m: firstAwake, value: wake, asleep: false });
  let lastMinute = firstAwake;
  const spend = (key: EnergyFactorKey, amount: number, m: number) => {
    const next = clamp(level + amount);
    const moved = next - level;
    sums[key] += moved;
    level = next;
    if (key === 'awake' || key === 'sleep' || !moved) return;
    const running = open[key];
    if (running && running.to === m) {
      running.to = m + BLOCK;
      running.delta = (running.delta ?? 0) + moved;
    } else events.push((open[key] = { key, from: m, to: m + BLOCK, delta: moved }));
  };
  const byStart = [...sessions].sort((a, b) => a.from - b.from);
  for (let m = firstAwake + BLOCK; m <= lastData; m += BLOCK) {
    const block = blocks.get(m);
    const tension = stressAt.get(m) ?? null;
    spend('awake', -AWAKE_DRAIN, m);
    // The share of this half hour spent training; while training, stress is effort and is not counted twice.
    // The same workout may come from the app and from the health app: overlapping minutes count once.
    let reached = m, minutesTrained = 0;
    for (const x of byStart) {
      const end = Math.min(x.to, m + BLOCK);
      minutesTrained += Math.max(0, end - Math.max(x.from, reached));
      reached = Math.max(reached, end);
    }
    const trained = minutesTrained / BLOCK;
    if (!trained && tension != null && tension > 33) spend('stress', -((tension - 33) / 67) * MAX_STRESS_DRAIN, m);
    else if (!trained && tension != null && tension < 25 && block?.still) spend('rest', REST_CHARGE, m);
    const effort = block && (trained || !block.still) && block.hr != null && restingHr != null ? clamp((block.hr - restingHr - 20) / 80, 0, 1) * MAX_ACTIVITY_DRAIN : 0;
    const cost = Math.max(effort, trained * SESSION_DRAIN);
    if (cost) spend('activity', -cost, m);
    points.push({ m, value: Math.round(level), asleep: false });
    lastMinute = m + BLOCK;
  }

  const values = points.flatMap(p => (p.value == null ? [] : [p.value]));
  const factors = (Object.keys(sums) as EnergyFactorKey[]).map(key => ({ key, delta: Math.round(sums[key]) })).filter(f => f.delta !== 0);
  return {
    points, wake, current: Math.round(level), max: Math.max(...values), min: Math.min(...values),
    charged: factors.reduce((a, f) => a + Math.max(0, f.delta), 0),
    drained: factors.reduce((a, f) => a + Math.max(0, -f.delta), 0),
    factors, lastMinute, wakeMinute: wakeMin,
    events: events.map(e => ({ ...e, delta: e.delta == null ? null : Math.round(e.delta) })).filter(e => e.key === 'sleep' || e.delta !== 0).sort((a, b) => a.from - b.from),
  };
}
