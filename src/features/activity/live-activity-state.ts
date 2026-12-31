import type { Activity } from './model';
import { locale } from '@/i18n';

export function shouldEndActivityLiveActivity(activity: Pick<Activity, 'status'>) {
  return activity.status === 'completed';
}

/** Snapshot used by ActivityKit; elapsed time itself is rendered by SwiftUI's live timer. */
export function activityLiveSnapshot(activity: Activity, elapsed: number, now = Date.now()) {
  const paused = activity.status !== 'recording';

  return {
    timerStartMs: now - elapsed,
    timerPauseMs: paused ? now : null,
    distance: activity.distanceKnown === false
      ? '—'
      : (activity.distanceM / 1000).toLocaleString(locale, { minimumFractionDigits: 2, maximumFractionDigits: 2 }),
    sportSymbol: activity.sport === 'walk' ? 'figure.walk' as const : activity.sport === 'ride' ? 'bicycle' as const : 'figure.run' as const,
  };
}
