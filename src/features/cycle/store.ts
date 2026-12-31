import { stableId } from '@/lib/stable-id';
import { saveDocument } from '../wellness/store';
import { purgeKinds } from '../wellness/purge';
import type { CycleDay, CycleSettings } from '../wellness/model';

/** One document per person and day (and one for the settings), so saving again updates it on every phone. */
export async function saveCycleDay(owner: string, day: CycleDay) {
  await saveDocument(owner, 'cycle-day', day, await stableId(`cycle-day:${owner}:${day.date}`));
}

export async function saveCycleSettings(owner: string, settings: CycleSettings) {
  await saveDocument(owner, 'cycle-settings', settings, await stableId(`cycle-settings:${owner}`));
}

export const deleteCycleData = (owner: string) => purgeKinds(owner, ['cycle-day', 'cycle-settings']);
