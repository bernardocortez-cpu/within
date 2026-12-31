import * as TaskManager from 'expo-task-manager';
import type { LocationObject } from 'expo-location';
import { LOCATION_TASK, locationFix, stopForgotten } from './tracking';
import { followPlace, type Anchor } from './forgotten';
import { noteFailure } from '../diagnostics/note';
import { activeActivity, ingestLocations } from './store';

let anchor: Anchor | null = null;

// Registered at module scope so iOS can load it without mounting React.
if (!TaskManager.isTaskDefined(LOCATION_TASK)) TaskManager.defineTask<{ locations: LocationObject[] }>(LOCATION_TASK, async ({ data, error }) => {
  if (error) { console.warn('Within GPS task:', error.code); noteFailure('gps_task', String(error.code)); return; }
  if (data?.locations?.length) {
    await ingestLocations(data.locations.map(locationFix));
    const activity = await activeActivity();
    if (activity) {
      const place = followPlace(anchor, activity.id, locationFix(data.locations[data.locations.length - 1]));
      anchor = place.anchor;
      if (place.forgotten) { anchor = null; await stopForgotten(activity.id, activity.owner); return; }
      const { syncRunLiveActivity } = await import('./live-activity');
      await syncRunLiveActivity(activity);
    }
  }
});
