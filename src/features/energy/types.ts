/** Estimated energy of one day, 0 to 100. Worked out when read, from the stored health days; nothing new is stored. */
export type EnergyFactorKey = 'sleep' | 'rest' | 'stress' | 'activity' | 'awake';

/** One half-hour block: `m` is the minute of the day, `value` is null where there was nothing to go on yet. */
export type EnergyPoint = { m: number; value: number | null; asleep: boolean };

/** A stretch of the day that moved the level. `from` is negative when the night began the evening before; `delta` is null when there is no previous day to charge from. */
export type EnergyEvent = { key: 'sleep' | 'stress' | 'activity' | 'rest'; from: number; to: number; delta: number | null };

export type EnergyDay = {
  points: EnergyPoint[];
  /** Level on waking, and at the last block with data. */
  wake: number;
  current: number;
  max: number;
  min: number;
  /** Points gained and spent over the day (both positive). */
  charged: number;
  drained: number;
  /** What moved the level, signed. */
  factors: { key: EnergyFactorKey; delta: number }[];
  lastMinute: number;
  events: EnergyEvent[];
  /** When the night ended, or the assumed waking time without one. */
  wakeMinute: number;
};
