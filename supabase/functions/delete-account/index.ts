import { createClient } from 'npm:@supabase/supabase-js@2.117.2';
import { appleConfig, revokeAppleAuthorization } from './apple-revoke.ts';

// Newer projects may only have the new API keys; the legacy ones are used when present.
function envKey(legacyName: string, newName: string) {
  const legacy = Deno.env.get(legacyName);
  if (legacy) return legacy;
  try {
    const keys = JSON.parse(Deno.env.get(newName) ?? '{}');
    if (typeof keys.default === 'string') return keys.default;
    const first = Object.values(keys).find(value => typeof value === 'string');
    return typeof first === 'string' ? first : null;
  } catch { return null; }
}

type Bucket = ReturnType<ReturnType<typeof createClient>['storage']['from']>;
// Lists every file under a folder, including sub-folders.
async function listAll(bucket: Bucket, folder: string, depth = 0): Promise<string[] | null> {
  const paths: string[] = [];
  for (let offset = 0; ; offset += 1000) {
    const { data, error } = await bucket.list(folder, { limit: 1000, offset });
    if (error) return null;
    for (const entry of data) {
      const path = `${folder}/${entry.name}`;
      if (entry.id) paths.push(path);
      else if (depth < 4) {
        const nested = await listAll(bucket, path, depth + 1);
        if (!nested) return null;
        paths.push(...nested);
      }
    }
    if (data.length < 1000) return paths;
  }
}

async function removeAll(bucket: Bucket, folder: string) {
  const paths = await listAll(bucket, folder);
  if (!paths) return false;
  for (let start = 0; start < paths.length; start += 500) {
    const { error } = await bucket.remove(paths.slice(start, start + 500));
    if (error) return false;
  }
  return true;
}

function json(body: Record<string, unknown>, status = 200) {
  return new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' } });
}

Deno.serve(async (request: Request) => {
  // Only the app calls this. Without CORS headers, a web page in someone's browser cannot.
  if (request.method !== 'POST') return json({ error: 'method_not_allowed' }, 405);

  const authorization = request.headers.get('Authorization');
  if (!authorization?.startsWith('Bearer ')) return json({ error: 'unauthorized' }, 401);
  const url = Deno.env.get('SUPABASE_URL');
  const anonKey = envKey('SUPABASE_ANON_KEY', 'SUPABASE_PUBLISHABLE_KEYS');
  const serviceRoleKey = envKey('SUPABASE_SERVICE_ROLE_KEY', 'SUPABASE_SECRET_KEYS');
  if (!url || !anonKey || !serviceRoleKey) return json({ error: 'server_not_configured' }, 500);

  const token = authorization.slice('Bearer '.length);
  const userClient = createClient(url, anonKey, { global: { headers: { Authorization: `Bearer ${token}` } }, auth: { persistSession: false, autoRefreshToken: false } });
  const { data: { user }, error: authError } = await userClient.auth.getUser(token);
  if (authError || !user) return json({ error: 'unauthorized' }, 401);

  const admin = createClient(url, serviceRoleKey, { auth: { persistSession: false, autoRefreshToken: false } });
  if (!await removeAll(admin.storage.from('horus-profile-photos'), user.id)) return json({ error: 'avatar_cleanup_failed' }, 500);
  // Sign in with Apple: revoke the authorization too. Older app versions send no body, and a failure never stops the deletion.
  const apple = user.identities?.find(identity => identity.provider === 'apple');
  if (apple) {
    const body = await request.json().catch(() => null);
    const outcome = await revokeAppleAuthorization({
      config: appleConfig(name => Deno.env.get(name)),
      code: body?.apple_authorization_code,
      appleSubject: apple.identity_data?.sub as string | undefined,
    });
    console.log('delete-account apple revocation', outcome);
  }
  const { error } = await admin.auth.admin.deleteUser(user.id);
  if (error) return json({ error: 'deletion_failed' }, 500);
  // A photo sent while this ran would have no owner left to delete it. The account is already gone, so a failure is only logged.
  if (!await removeAll(admin.storage.from('horus-profile-photos'), user.id)) console.error('delete-account photo clean-up failed');
  return json({ deleted: true });
});
