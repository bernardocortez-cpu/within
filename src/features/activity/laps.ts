import type { TrackPoint } from './model';

export type LapMark = { elapsedMs: number; distanceM: number; timestamp: number };
type LapResult = { number: number; timeMs: number; distanceM: number; partial: boolean };
export function manualLaps(marks: LapMark[], elapsedMs: number, distanceM: number): LapResult[] {
  const rows: LapResult[] = [];
  let previousTime = 0, previousDistance = 0;
  for (const mark of marks) {
    if (mark.elapsedMs <= previousTime || mark.distanceM < previousDistance || mark.elapsedMs > elapsedMs || mark.distanceM > distanceM) continue;
    rows.push({ number: rows.length + 1, timeMs: mark.elapsedMs - previousTime, distanceM: mark.distanceM - previousDistance, partial: false });
    previousTime = mark.elapsedMs; previousDistance = mark.distanceM;
  }
  if (elapsedMs > previousTime) rows.push({ number: rows.length + 1, timeMs: elapsedMs - previousTime, distanceM: Math.max(0, distanceM - previousDistance), partial: true });
  return rows;
}
/** Rate over a recent GPS window, never across a paused segment or stale GPS fix. */
export function currentSpeed(points: TrackPoint[], now: number): number | null {
  const last = points.at(-1);
  if (!last || now - last.timestamp > 15000) return null;
  let first = last;
  for (let i = points.length - 2; i >= 0; i--) {
    const p = points[i];
    if (p.segment !== last.segment || last.timestamp - p.timestamp > 20000) break;
    first = p;
  }
  const ms = last.timestamp - first.timestamp;
  return ms >= 3000 ? Math.max(0, (last.distanceM - first.distanceM) / ms * 3600) : null;
}
