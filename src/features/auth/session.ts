import type { Session, SupabaseClient } from '@supabase/supabase-js';

export const SESSION_KEY = 'horus.auth.v1';
export const RECOVERY_KEY = 'horus.auth.recovery';
type Storage = { getItem(key: string): Promise<string | null>; setItem(key: string, value: string): Promise<void>; removeItem(key: string): Promise<void> };
type Screen = { session(session: Session | null): void; recovery(value: boolean): void; failed(): void; ready(): void };

/**
 * What Auth answers about sessions, before its library reads it.
 * - Too many requests, or a page of a proxy, does not say that the session ended: the library would sign the person out.
 * - The library compares the end of the session with the clock of this phone, so it is counted from that same clock. With
 *   the moment of the server, a phone one hour wrong renewed its session on every request, or not until long after it ended.
 */
export const authFetch = (send: typeof fetch): typeof fetch => async (input, init) => {
  const answer = await send(input, init), url = String(input);
  if (!url.includes('/auth/v1/token?')) return answer;
  if (!answer.ok) {
    if (url.includes('grant_type=refresh_token') && (answer.status === 429 || !answer.headers.get('content-type')?.includes('json'))) throw new TypeError('Auth is not available');
    return answer;
  }
  const { expires_at: _, ...session } = await answer.json() as Record<string, unknown>;
  return new Response(JSON.stringify(session), { status: answer.status, headers: { 'Content-Type': 'application/json' } });
};

/** The session kept on this phone, also when its hour has passed: without a connection nobody can renew it. */
async function savedSession(storage: Storage): Promise<Session | null> {
  const text = await storage.getItem(SESSION_KEY);
  try {
    const saved = JSON.parse(text ?? 'null') as Session | null;
    return saved?.user?.id && saved.access_token && saved.refresh_token ? saved : null;
  } catch { return null; }
}

/**
 * Tells the screens who is signed in, from the start and on every change. The session kept on the phone counts at once, so
 * the app opens without a connection. It only stops counting when Auth ends it (SIGNED_OUT).
 */
export function followSession(auth: SupabaseClient['auth'], storage: Storage, screen: Screen): () => void {
  let alive = true, changed = false;
  const { data: { subscription } } = auth.onAuthStateChange((event, next) => {
    // Null here also means "could not be renewed now". What was found is settled below.
    if (!alive || (event === 'INITIAL_SESSION' && !next)) return;
    if (event !== 'INITIAL_SESSION') changed = true;
    screen.session(next);
    if (event === 'PASSWORD_RECOVERY') {
      screen.recovery(true);
      void storage.setItem(RECOVERY_KEY, '1').catch(screen.failed);
    }
    if (event === 'SIGNED_OUT') {
      screen.recovery(false);
      void storage.removeItem(RECOVERY_KEY).catch(screen.failed);
    }
  });
  void (async () => {
    const [saved, recovering] = await Promise.all([savedSession(storage), storage.getItem(RECOVERY_KEY)]);
    const show = (session: Session | null) => {
      if (!alive || changed) return;
      screen.session(session);
      screen.recovery(Boolean(session && recovering === '1'));
    };
    if (saved) { show(saved); if (alive) screen.ready(); }
    const { data, error } = await auth.getSession();
    if (!error) show(data.session);
    else if (!saved) throw error;
  })().catch(() => { if (alive) screen.failed(); }).finally(() => { if (alive) screen.ready(); });
  return () => { alive = false; subscription.unsubscribe(); };
}
