import type { WellnessDocument } from '../wellness/model';
import { saveCycleDay } from './store';
import { healthChanges, healthDays } from './logic';

// Apple Health, read only and only the menstrual flow. Its permission is asked for on its own, when the person turns
// the import on: it is not part of the list the rest of the app asks for.
const READ = ['HKCategoryTypeIdentifierMenstrualFlow'] as const;

type Lib = typeof import('@kingstinct/react-native-healthkit');

async function load(): Promise<Lib | null> {
  try {
    const lib = await import('@kingstinct/react-native-healthkit');
    return (await lib.isHealthDataAvailableAsync()) ? lib : null;
  } catch {
    return null;
  }
}

/** Shows the permission sheet. `false` only when this phone has no Health app data: HealthKit never says whether reading was allowed. */
export async function requestCycleHealth() {
  const hk = await load();
  if (!hk) return false;
  await hk.requestAuthorization({ toRead: READ });
  return true;
}

/** Copies the last year of period days. A day the person wrote or deleted is never touched. Returns how many days changed. */
export async function importCycleHealth(owner: string, documents: WellnessDocument[]) {
  const hk = await load();
  if (!hk) return 0;
  const endDate = new Date();
  const startDate = new Date(endDate.getFullYear() - 1, endDate.getMonth(), endDate.getDate());
  const samples = await hk.queryCategorySamples('HKCategoryTypeIdentifierMenstrualFlow', { filter: { date: { startDate, endDate } }, limit: -1 });
  // Not `documentsOf`: deleted days must be seen here, or the import would bring them back.
  const stored = documents.filter((d): d is WellnessDocument<'cycle-day'> => d.kind === 'cycle-day');
  const changes = healthChanges(healthDays(samples), stored);
  for (const { date, flow, previous } of changes) {
    await saveCycleDay(owner, { date, flow, symptoms: previous?.symptoms ?? [], note: previous?.note ?? '', source: 'healthkit' });
  }
  return changes.length;
}
