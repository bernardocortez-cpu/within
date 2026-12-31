import type { Activity, TrackPoint } from './model';
const finite = (n: unknown): n is number => typeof n === 'number' && Number.isFinite(n);
export function validRemoteActivity(value: unknown, id: string, owner: string): value is Activity {
  if (!value || typeof value !== 'object') return false;
  const a = value as Activity;
  if (a.id !== id || a.owner !== owner || a.status !== 'completed' || !['run','ride','walk'].includes(a.sport) || typeof a.title !== 'string' || a.title.length > 100 || typeof a.notes !== 'string' || a.notes.length > 2000 || !finite(a.distanceM) || a.distanceM < 0 || !finite(a.activeMs) || a.activeMs < 0 || !finite(a.ascentM) || a.ascentM < 0 || !finite(a.startedAt) || !finite(a.endedAt) || a.endedAt < a.startedAt || !finite(a.updatedAt) || !Number.isInteger(a.pointCount) || a.pointCount < 0 || a.pointCount > 500000 || (a.source !== undefined && !['gps','manual','timer'].includes(a.source)) || (a.effort !== null && (!finite(a.effort) || a.effort < 1 || a.effort > 10))) return false;
  if (a.environment !== undefined && !['indoor','outdoor'].includes(a.environment)) return false;
  if (a.distanceKnown !== undefined && typeof a.distanceKnown !== 'boolean') return false;
  if (a.environment === 'indoor' && (a.pointCount !== 0 || a.source === 'gps')) return false;
  if (a.weightKg !== null && (!finite(a.weightKg) || a.weightKg < 20 || a.weightKg > 400)) return false;
  if (a.deletedAt !== null && (!finite(a.deletedAt) || a.deletedAt < 0)) return false;
  if (a.laps !== undefined && (!Array.isArray(a.laps) || a.laps.length > 10000 || a.laps.some((lap, i) => !lap || typeof lap !== 'object' || !finite(lap.elapsedMs) || !finite(lap.distanceM) || !finite(lap.timestamp) || lap.elapsedMs < 0 || lap.elapsedMs > a.activeMs || lap.distanceM < 0 || lap.distanceM > a.distanceM || (i > 0 && (lap.elapsedMs <= a.laps![i-1].elapsedMs || lap.distanceM < a.laps![i-1].distanceM))))) return false;
  return true;
}
export function validRemoteTrack(value: unknown): value is TrackPoint[] {
  if (!Array.isArray(value) || value.length > 500000) return false;
  return value.every((p: TrackPoint, i: number) => p && finite(p.latitude) && Math.abs(p.latitude) <= 90 && finite(p.longitude) && Math.abs(p.longitude) <= 180 && finite(p.timestamp) && finite(p.distanceM) && p.distanceM >= 0 && finite(p.elapsedMs) && p.elapsedMs >= 0 && Number.isInteger(p.segment) && p.segment >= 0 && finite(p.accuracy) && p.accuracy >= 0 && (p.altitude === null || finite(p.altitude)) && (p.altitudeAccuracy === null || finite(p.altitudeAccuracy)) && (p.speed === null || finite(p.speed)) && (i === 0 || (p.timestamp > value[i-1].timestamp && p.distanceM >= value[i-1].distanceM && p.elapsedMs >= value[i-1].elapsedMs && p.segment >= value[i-1].segment)));
}
