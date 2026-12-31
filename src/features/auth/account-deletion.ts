import * as AppleAuthentication from 'expo-apple-authentication';
import { appleCodeForDeletion } from './apple-revocation';
import { supabase } from './client';
import { backend } from '../backend';
import { pauseForAccountChange } from '../activity/tracking';
import { endRunLiveActivity } from '../activity/live-activity';
import { clearActivityAccountData } from '../activity/store';
import { clearLeftovers } from './leftovers';
import { cancelDailyReminders } from '../reminders/daily';

export async function deleteAccountAndData(userId: string, options: { withoutApple?: boolean } = {}) {
  if (!supabase) throw new Error('auth_not_configured');
  // Asked before anything is stopped, so closing the Apple sheet leaves everything as it was.
  let appleCode: string | null = null;
  if (!options.withoutApple) {
    const { data } = await supabase.auth.getSession();
    const apple = await appleCodeForDeletion({
      providers: data.session?.user.app_metadata.providers,
      signIn: () => AppleAuthentication.signInAsync(),
    });
    if (apple.status === 'cancelled') throw new Error('apple_confirmation_cancelled');
    if (apple.status === 'code') appleCode = apple.code;
  }
  // Paused and not only without GPS: if the account cannot be deleted now, the workout is there to be resumed.
  await pauseForAccountChange(null);
  const { error } = await backend.deleteAccount(appleCode);
  // The answer may have got lost after the account was gone, and then every new try is refused: Auth says which it is.
  if (error && (await supabase.auth.getUser()).error?.code !== 'user_not_found') throw new Error('deletion_failed');

  // Remote deletion has succeeded. Attempt every local cleanup before ending the
  // session; keep errors visible so the user can retry.
  const results = await Promise.allSettled([
    clearActivityAccountData(userId),
    cancelDailyReminders(),
    endRunLiveActivity(),
    clearLeftovers(userId),
  ]);
  const { error: signOutError } = await supabase.auth.signOut({ scope: 'local' });
  if (signOutError) throw signOutError;
  if (results.some(result => result.status === 'rejected')) throw new Error('remote_deleted_local_cleanup_failed');
}
