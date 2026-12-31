import { stableId } from '@/lib/stable-id';
import { documentsOf, type WellnessDocument } from '../wellness/model';
import { saveDocument } from '../wellness/store';
import { daysToRead, mergeRead, readFailed } from './days';
import { provider } from './provider';
import { noteFailure } from '../diagnostics/note';

/**
 * Reads the health app and stores what changed. Returns how many days were written. Days are written oldest first, so
 * the next read starts from the newest one that was stored.
 */
export async function syncBody(owner: string, existing: WellnessDocument[], full = false, todayOnly = false): Promise<number> {
  const stored = documentsOf(existing, 'body-day').map(d => d.data);
  const known = new Map(stored.map(d => [d.date, d]));
  const reads = await provider.readDays(daysToRead(stored, new Date(), full, todayOnly));
  let written = 0;
  for (const read of reads) {
    const before = known.get(read.day.date);
    // The health app stopped answering: going on would leave a hole behind a newer stored day.
    if (!before && readFailed(read)) { noteFailure('health_read', 'no_answer'); break; }
    const day = mergeRead(before, read);
    if (!day) continue;
    try {
      await saveDocument(owner, 'body-day', day, await stableId(`body-day:${owner}:${day.date}`));
      written += 1;
    } catch {
      noteFailure('health_read', 'day_refused');
      // One day that cannot be stored must not stop the others.
    }
  }
  return written;
}
