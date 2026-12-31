import type { Backend, Reply } from './types';

/** How long the app leaves the server alone after it failed, before trying it again. */
export const REST_MS = 10 * 60_000;

/** The server did not do what was asked, and asking it again now would not help. Refusals and expired sessions are answers. */
export const unavailable = (reply: Reply<unknown>) =>
  Boolean(reply.error) && reply.error?.code !== 'account_changed' && (reply.status === 0 || reply.status === 408 || reply.status >= 500 || (reply.status === 404 && reply.error?.code !== 'not_found'));

/**
 * Asks the server, and goes the way before it when the server is not there. Both ways end in the same database functions,
 * and every request but one can be repeated safely, so switching the server off is enough to go back: no new version of the app.
 */
export function withFallback(server: Backend, direct: Backend, now: () => number = Date.now, account: () => Promise<string | null> = async () => null): Backend & { usesServer(): boolean } {
  let restUntil = 0;
  const usesServer = () => now() >= restUntil;
  const both = (name: keyof Backend) => async (...args: unknown[]) => {
    const ask = (backend: Backend) => (backend[name] as (...values: unknown[]) => Promise<Reply<unknown>>)(...args);
    if (!usesServer()) return ask(direct);
    const asking = await account(), first = await ask(server);
    if (!unavailable(first)) return first;
    if (name === 'shareAccept' && first.status !== 404 && first.status !== 503) {
      // A code works once. It may have been used before the answer got lost, so the person tries again, the other way.
      if (first.status !== 0) restUntil = now() + REST_MS;
      return first;
    }
    // The server can take a minute to fail. Whoever signed in meanwhile did not ask for this, such as deleting the account.
    if (await account() !== asking) return { data: null, error: { code: 'account_changed' }, status: 0 };
    const second = await ask(direct);
    // Neither got through: it is this phone that has no connection, and the server is not to blame.
    if (second.status !== 0) restUntil = now() + REST_MS;
    return second;
  };
  const names = Object.keys(direct) as (keyof Backend)[];
  return { ...Object.fromEntries(names.map(name => [name, both(name)])) as unknown as Backend, usesServer };
}
