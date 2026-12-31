import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { ApiError } from '../errors.ts';
import { revokeAppleAuthorization, type AppleConfig, type AppleRevocation } from './apple.ts';

const PHOTOS = 'horus-profile-photos';

export type DeleteAccount = (token: string, user: string, appleCode: string | undefined) => Promise<{ apple: AppleRevocation | null }>;

/** Lists every file of the account, including any in sub-folders. */
async function listAll(client: SupabaseClient, folder: string, depth = 0): Promise<string[]> {
  const paths: string[] = [];
  for (let offset = 0; ; offset += 1000) {
    const { data, error } = await client.storage.from(PHOTOS).list(folder, { limit: 1000, offset });
    if (error) throw error;
    for (const entry of data) {
      const path = `${folder}/${entry.name}`;
      if (entry.id) paths.push(path);
      else if (depth < 4) paths.push(...await listAll(client, path, depth + 1));
    }
    if (data.length < 1000) return paths;
  }
}

async function removePhotos(client: SupabaseClient, user: string) {
  const paths = await listAll(client, user);
  for (let start = 0; start < paths.length; start += 500) {
    const { error } = await client.storage.from(PHOTOS).remove(paths.slice(start, start + 500));
    if (error) throw error;
  }
}

/** The only part of the server with the key that manages accounts. Everything else goes through row level security. */
export function accountDeletion(options: { authUrl: string; adminKey: string; apple: AppleConfig | null; warn(message: string): void; fetcher?: typeof fetch }): DeleteAccount {
  const admin = createClient(options.authUrl, options.adminKey, {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
    // No step waits for ever. If all are slow the phone may give up first, and the account is deleted all the same.
    global: { fetch: (input, init) => (options.fetcher ?? fetch)(input, { ...init, signal: AbortSignal.any([AbortSignal.timeout(10_000), ...(init?.signal ? [init.signal] : [])]) }) },
  });
  return async (token, user, appleCode) => {
    // Asks Auth itself: unlike in every other request, a session that was closed must not be enough.
    const { data, error } = await admin.auth.getUser(token);
    if (error || data.user?.id !== user) {
      // Auth says 403 when a session is no longer good, and the library turns some of those into 400. A 401 is about the key
      // of this server, and 429 or 5xx about Auth itself.
      if (error && error.status !== 400 && error.status !== 403) throw new ApiError(503, 'auth_unreachable');
      throw new ApiError(401, 'unauthorized');
    }
    try { await removePhotos(admin, user); } catch { throw new ApiError(500, 'avatar_cleanup_failed'); }
    // A failure never stops the deletion.
    const identity = data.user.identities?.find(item => item.provider === 'apple');
    const apple = identity ? await revokeAppleAuthorization({
      config: options.apple,
      code: appleCode,
      appleSubject: identity.identity_data?.sub as string | undefined,
      ...(options.fetcher ? { fetcher: options.fetcher } : {}),
    }) : null;
    const { error: failed } = await admin.auth.admin.deleteUser(user);
    if (failed) throw new ApiError(500, 'deletion_failed');
    // A photo sent while this ran would have no owner left to delete it. The account is already gone, so it is only logged.
    await removePhotos(admin, user).catch(() => options.warn('photo clean-up after a deletion failed'));
    return { apple };
  };
}
