/** One day of raw numbers read from the health app (Apple Health), already reduced to daily values. */
export type SleepStageName = 'awake' | 'rem' | 'light' | 'deep';

export type HealthSleep = {
  /** Clock minute (0..1439) the person got into bed; the hypnogram starts here. */
  startClock: number;
  /** When the night ended, ms since epoch. The night belongs to the day it ended on. */
  endMs: number;
  segments: { stage: SleepStageName; minutes: number }[];
};

/** `startMin` is the minute of the day it began; absent on days read before it was kept. */
type HealthWorkout = { name: string; minutes: number; kcal: number; startMin?: number };

/** Half-hour block of the day: average heart rate and variability, and whether the person was still (almost no steps). */
export type IntradayBlock = { m: number; hrv: number | null; hr: number | null; still: boolean };

export type HealthDay = {
  /** Local day, "YYYY-MM-DD". */
  date: string;
  sleep: HealthSleep | null;
  /** Apple reports SDNN. Older records may hold RMSSD: the two are never compared with each other. */
  hrv: number | null;
  hrvKind: 'sdnn' | 'rmssd' | null;
  restingHr: number | null;
  respRate: number | null;
  spo2: number | null;
  /** Average heart rate while asleep. */
  sleepHr: number | null;
  steps: number | null;
  activeKcal: number | null;
  activeMin: number | null;
  maxHr: number | null;
  /** Minutes in each of the five heart-rate zones. */
  zones: number[] | null;
  workouts: HealthWorkout[];
  /** Half-hour blocks (up to 48) the stress curve is worked out from. Absent on days read before stress existed. */
  intraday?: IntradayBlock[] | null;
  /** Average wrist temperature while asleep, in °C (Apple Watch only). The screens show how far it sits from the person's own average. */
  wristTemp?: number | null;
  source: 'healthkit';
};

/** A field of a day that a read can fail to deliver. */
export type HealthField = Exclude<keyof HealthDay, 'date' | 'source'>;

/** One day as just read, with the fields whose query failed (as opposed to having no data). */
export type HealthRead = { day: HealthDay; failed: HealthField[] };

export type HealthState = 'unavailable' | 'needs-permission' | 'ready';
