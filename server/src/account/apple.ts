/**
 * Revokes the Sign in with Apple authorization when an account is deleted (Apple TN3194). Best effort: it never
 * throws and never blocks the deletion. No tokens, codes or keys are logged or returned.
 */
export type AppleConfig = { teamId: string; keyId: string; privateKey: string; clientId: string };
export type AppleRevocation = 'revoked' | 'not_configured' | 'no_code' | 'other_apple_account' | 'failed';

export function appleConfig(env: (name: string) => string | undefined): AppleConfig | null {
  const teamId = env('APPLE_TEAM_ID')?.trim();
  const keyId = env('APPLE_KEY_ID')?.trim();
  const privateKey = env('APPLE_PRIVATE_KEY')?.trim();
  const clientId = env('APPLE_CLIENT_ID')?.trim() || 'com.bernardocortez.within';
  return teamId && keyId && privateKey ? { teamId, keyId, privateKey, clientId } : null;
}

const base64url = (bytes: Uint8Array) => btoa(String.fromCharCode(...bytes)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const encode = (value: unknown) => base64url(new TextEncoder().encode(JSON.stringify(value)));

/** The .p8 file Apple gives is a PKCS#8 key in PEM; a secret saved on one line with literal "\n" is accepted too. */
function derFromPem(pem: string) {
  const body = pem.replace(/\\n/g, '\n').replace(/-----(BEGIN|END) PRIVATE KEY-----/g, '').replace(/\s+/g, '');
  return Uint8Array.from(atob(body), char => char.charCodeAt(0));
}

async function appleClientSecret(config: AppleConfig, now = Date.now()) {
  const key = await crypto.subtle.importKey('pkcs8', derFromPem(config.privateKey), { name: 'ECDSA', namedCurve: 'P-256' }, false, ['sign']);
  const iat = Math.floor(now / 1000);
  const input = `${encode({ alg: 'ES256', kid: config.keyId })}.${encode({ iss: config.teamId, iat, exp: iat + 300, aud: 'https://appleid.apple.com', sub: config.clientId })}`;
  const signature = await crypto.subtle.sign({ name: 'ECDSA', hash: 'SHA-256' }, key, new TextEncoder().encode(input));
  return `${input}.${base64url(new Uint8Array(signature))}`;
}

function subjectOf(idToken: unknown) {
  try {
    const payload = String(idToken).split('.')[1]!.replace(/-/g, '+').replace(/_/g, '/');
    return JSON.parse(atob(payload + '='.repeat((4 - payload.length % 4) % 4))).sub as unknown;
  } catch { return undefined; }
}

export async function revokeAppleAuthorization(input: {
  config: AppleConfig | null;
  /** One-use code from a fresh Sign in with Apple on the phone, valid for five minutes. */
  code: unknown;
  /** The Apple user id linked to the account being deleted. */
  appleSubject: string | undefined;
  fetcher?: typeof fetch;
  timeoutMs?: number;
}): Promise<AppleRevocation> {
  const { config, code, appleSubject, fetcher = fetch, timeoutMs = 5000 } = input;
  if (!config) return 'not_configured';
  if (typeof code !== 'string' || !code || code.length > 2048) return 'no_code';
  try {
    const credentials = { client_id: config.clientId, client_secret: await appleClientSecret(config) };
    const post = (path: string, fields: Record<string, string>) => fetcher(`https://appleid.apple.com/auth/${path}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({ ...credentials, ...fields }).toString(),
      signal: AbortSignal.timeout(timeoutMs),
    });
    const exchange = await post('token', { grant_type: 'authorization_code', code });
    if (!exchange.ok) return 'failed';
    const tokens = await exchange.json() as Record<string, unknown>;
    // The phone's Apple ID may not be the one this account was created with: leave that one alone.
    if (!appleSubject || subjectOf(tokens.id_token) !== appleSubject) return 'other_apple_account';
    const [token, hint] = tokens.refresh_token ? [tokens.refresh_token, 'refresh_token'] : [tokens.access_token, 'access_token'];
    if (typeof token !== 'string') return 'failed';
    const revoke = await post('revoke', { token, token_type_hint: hint });
    return revoke.ok ? 'revoked' : 'failed';
  } catch { return 'failed'; }
}
