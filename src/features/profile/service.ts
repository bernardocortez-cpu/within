import { File } from 'expo-file-system';
import { supabase, authClient } from '@/features/auth/client';
import { normalizeProfileName, profileErrors } from './model';

const AVATAR_BUCKET = 'horus-profile-photos';
const MAX_AVATAR_BYTES = 5 * 1024 * 1024;
const SIGNED_URL_SECONDS = 7 * 24 * 60 * 60;

export type ProfilePhotoChange =
  | { kind: 'keep' }
  | { kind: 'remove' }
  | { kind: 'replace'; uri: string; mimeType?: string | null };

/** A new address each time would download the same photo again. Kept while the app is open, renewed a day before it ends. */
const signedUrls = new Map<string, { url: string; until: number }>();

function getOwnedAvatarPath(owner: string, metadata?: Record<string, unknown>): string | null {
  const path = metadata?.avatar_path;
  return typeof path === 'string' && path.startsWith(`${owner}/avatar-`) ? path : null;
}

export async function getProfileAvatarUrl(owner: string, metadata?: Record<string, unknown>): Promise<string | null> {
  const path = getOwnedAvatarPath(owner, metadata);
  if (path) {
    if (!supabase) throw new Error('auth_not_configured');
    const known = signedUrls.get(path);
    if (known && known.until > Date.now()) return known.url;
    const { data, error } = await supabase.storage.from(AVATAR_BUCKET).createSignedUrl(path, SIGNED_URL_SECONDS);
    if (error) throw error;
    signedUrls.set(path, { url: data.signedUrl, until: Date.now() + (SIGNED_URL_SECONDS - 86_400) * 1000 });
    return data.signedUrl;
  }

  for (const key of ['avatar_url', 'picture']) {
    const value = metadata?.[key];
    if (typeof value === 'string' && /^https?:\/\//u.test(value)) return value;
  }
  return null;
}

/** Removes every photo of the account but the current one, also those left behind by a clean-up that failed before. */
async function removeOldAvatars(owner: string, keep: string | null) {
  if (!supabase) return;
  try {
    const bucket = supabase.storage.from(AVATAR_BUCKET);
    const { data } = await bucket.list(owner);
    const old = (data ?? []).map(file => `${owner}/${file.name}`).filter(path => path !== keep);
    if (old.length) await bucket.remove(old);
  } catch {
    // The profile is already saved; the next change of photo tries again.
  }
}

async function discardUploadedAvatar(path: string | null | undefined) {
  if (!path || !supabase) return;
  try {
    await supabase.storage.from(AVATAR_BUCKET).remove([path]);
  } catch {
    // Keep the original save error if storage cleanup also fails.
  }
}

export async function saveProfile(owner: string, value: string, photo: ProfilePhotoChange = { kind: 'keep' }) {
  const name = normalizeProfileName(value);
  const auth = authClient();
  const { data: current, error: sessionError } = await auth.getSession();
  if (sessionError) throw sessionError;
  const user = current.session?.user;
  if (!user || user.id !== owner) throw new Error(profileErrors.sessionChanged);

  let nextPath: string | null | undefined;
  if (photo.kind === 'replace') {
    if (!supabase) throw new Error('auth_not_configured');
    const contentType = photo.mimeType ?? 'image/jpeg';
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(contentType)) {
      throw new Error(profileErrors.photoType);
    }
    const photoData = await new File(photo.uri).arrayBuffer();
    const photoSize = photoData.byteLength;
    if (photoSize === 0 || photoSize > MAX_AVATAR_BYTES) {
      throw new Error(profileErrors.photoSize);
    }
    const extension = contentType === 'image/png' ? 'png' : contentType === 'image/webp' ? 'webp' : 'jpg';
    nextPath = `${owner}/avatar-${Date.now()}.${extension}`;
    const { error: uploadError } = await supabase.storage.from(AVATAR_BUCKET).upload(nextPath, photoData, {
      cacheControl: '3600',
      contentType,
      upsert: false,
    });
    if (uploadError) throw uploadError;
  } else if (photo.kind === 'remove') {
    nextPath = null;
  }

  const photoMetadata = photo.kind === 'keep'
    ? {}
    : photo.kind === 'remove'
      ? { avatar_path: null, avatar_url: null, picture: null }
      : { avatar_path: nextPath, avatar_url: null, picture: null };
  const { data, error } = await auth.updateUser({ data: { full_name: name, ...photoMetadata } });
  if (error || data.user.id !== owner) {
    await discardUploadedAvatar(nextPath);
    if (error) throw error;
    throw new Error(profileErrors.sessionChanged);
  }

  if (photo.kind !== 'keep') await removeOldAvatars(owner, nextPath ?? null);
}
