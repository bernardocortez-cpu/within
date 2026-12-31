import { distanceBetween, type Fix } from './model';

/** A recording that stays this long in the same place was forgotten: the GPS stops until the person comes back. */
export const FORGOTTEN_MS = 3 * 60 * 60_000;
const SAME_PLACE_M = 200;
export type Anchor = { activityId: string; latitude: number; longitude: number; since: number };

/** Follows where the person has been. Returns the place to remember and whether the recording looks forgotten. */
export function followPlace(anchor: Anchor | null, activityId: string, fix: Pick<Fix, 'latitude' | 'longitude' | 'timestamp' | 'accuracy'>): { anchor: Anchor; forgotten: boolean } {
  const here = { activityId, latitude: fix.latitude, longitude: fix.longitude, since: fix.timestamp };
  if (!anchor || anchor.activityId !== activityId || fix.timestamp < anchor.since) return { anchor: here, forgotten: false };
  // A bad fix can jump far away while the phone is still.
  if (fix.accuracy <= SAME_PLACE_M / 2 && distanceBetween(anchor, fix) > SAME_PLACE_M) return { anchor: here, forgotten: false };
  return { anchor, forgotten: fix.timestamp - anchor.since >= FORGOTTEN_MS };
}
