import { supabase } from '../auth/client';
import { eraseDeleted, notify, transaction } from '../activity/store';
import { backend } from '../backend';
import { syncWellness } from './sync';
import type { WellnessKind } from './model';

/**
 * Deletes every record of these kinds for good, on the server first and then on the phone. Fails (keeping both) without a
 * connection. The account remembers when, so other phones delete theirs too and cannot send old records again.
 */
export async function purgeKinds(owner: string, kinds: WellnessKind[]): Promise<void> {
  if (!supabase || !kinds.length) return;
  // Lets an upload already on its way finish, so it cannot land after the delete.
  await syncWellness(owner).catch(() => undefined);
  // Both ways delete from whoever is signed in now, which may have changed while waiting.
  if ((await supabase.auth.getSession()).data.session?.user.id !== owner) throw new Error('account_changed');
  const { error } = await backend.purge(kinds, Date.now());
  if (error) throw new Error(error.code || 'purge_failed');
  await transaction(async tx => { await tx.runAsync(`DELETE FROM wellness_documents WHERE owner=? AND kind IN (${kinds.map(() => '?').join(',')})`, owner, ...kinds); });
  await eraseDeleted();
  notify('wellness');
}
