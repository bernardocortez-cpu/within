import { type TrackPoint } from './model';
export type Sample = { distanceM: number; value: number; segment: number };
export function speedSamples(points: TrackPoint[]): Sample[] {
  const result: Sample[] = [];
  let anchor = 0;
  for (let i = 1; i < points.length; i++) {
    const p = points[i];
    if (p.segment !== points[i - 1].segment) { anchor = i; continue; }
    while (anchor < i - 1 && p.timestamp - points[anchor].timestamp > 15000) anchor++;
    const a = points[anchor], delta = p.timestamp - a.timestamp;
    if (delta >= 3000 && delta <= 45000 && p.distanceM >= a.distanceM) result.push({ distanceM: p.distanceM, value: (p.distanceM - a.distanceM) / delta * 3600, segment: p.segment });
  }
  return result;
}
function elevationSamples(points: TrackPoint[]): Sample[] {
  return points.filter(p => p.altitude !== null && Number.isFinite(p.altitude) && (p.altitudeAccuracy === null ? p.accuracy === 0 : p.altitudeAccuracy >= 0 && p.altitudeAccuracy <= 15)).map(p => ({ distanceM: p.distanceM, value: p.altitude!, segment: p.segment }));
}
export function routeAnalysis(points: TrackPoint[]) {
  const elevation = elevationSamples(points), speed = speedSamples(points);
  let descentM = 0, anchor = elevation[0];
  let minAltitude: number | null = null, maxAltitude: number | null = null, maxSpeed: number | null = null;
  for (const p of elevation) {
    minAltitude = Math.min(minAltitude ?? p.value, p.value); maxAltitude = Math.max(maxAltitude ?? p.value, p.value);
    if (p.segment !== anchor.segment) { anchor = p; continue; }
    if (Math.abs(p.value - anchor.value) >= 3) {
      const fall = anchor.value - p.value;
      if (fall > 0 && fall <= Math.max(5, (p.distanceM - anchor.distanceM) * 0.5)) descentM += fall;
      anchor = p;
    }
  }
  for (const p of speed) maxSpeed = Math.max(maxSpeed ?? 0, p.value);
  return { descentM, minAltitude, maxAltitude, maxSpeed, elevation, speed };
}

/**
 * The vertical scale of the pace chart, fastest at the top: minutes per kilometre on foot, km/h by bike. Round steps, and
 * at most seven lines. The slowest and fastest tenth (standing still, GPS jumps) do not stretch it; they stay at the edge.
 */
export function paceScale(speeds: number[], ride: boolean) {
  const valueOf = (kmh: number) => ride ? kmh : 60 / Math.max(0.1, kmh);
  const values = speeds.map(valueOf).sort((a, b) => a - b);
  const at = (share: number) => values[Math.round((values.length - 1) * share)] ?? 0;
  const unit = ride ? 5 : 1;
  const low = Math.max(0, Math.floor(at(0.1) / unit)) * unit;
  const lines = Math.max(3, Math.ceil((at(0.9) - low) / unit));
  const step = Math.ceil(lines / 6) * unit;
  const count = Math.ceil(lines * unit / step);
  const ticks = Array.from({ length: count + 1 }, (_, i) => low + (ride ? count - i : i) * step);
  const first = ticks[0], last = ticks[count];
  return { ticks, position: (kmh: number) => Math.max(0, Math.min(1, (valueOf(kmh) - first) / (last - first))) };
}
