/**
 * The system's health permission belongs to the phone, not to a Within account. So the app only reads the health app for
 * an account after that person connected it here. Pure rules, no native modules.
 */
import type { HealthState } from './types';

export type KeyStore = {
  get(key: string): Promise<string | null>;
  set(key: string, value: string): Promise<void>;
  remove(key: string): Promise<void>;
};
/** Accounts with records on this phone, and whether each one already has days read from the health app. */
export type LocalOwner = { owner: string; hasHealthDays: boolean };

const onKey = (owner: string) => `horus.health.on.${owner}`;
const DECIDED_KEY = 'horus.health.per-account';
/** The single switch used before the choice was per account. Only read, to respect who had turned it off. */
const LEGACY_OFF_KEY = 'horus.health.off';

export async function isHealthOn(store: KeyStore, owner: string): Promise<boolean> {
  // Not being able to read the choice counts as "no".
  return (await store.get(onKey(owner)).catch(() => null)) === '1';
}

export async function setHealthOn(store: KeyStore, owner: string, on: boolean): Promise<void> {
  if (on) await store.set(onKey(owner), '1');
  else await store.remove(onKey(owner));
}

/**
 * Once per phone, the first time the app opens with the per-account choice: keeps the integration of who already had it,
 * so they do not have to connect again. Only when there is no doubt it was them: they are the session that was already
 * open, the only account with records on this phone, have health days stored and had not turned it off. Anyone else
 * connects with one tap.
 */
export async function adoptExistingConnection(input: {
  store: KeyStore;
  /** The session restored at startup; null when nobody is signed in. */
  owner: string | null;
  systemState: () => Promise<HealthState>;
  localOwners: () => Promise<LocalOwner[]>;
}): Promise<void> {
  const { store, owner } = input;
  if (await store.get(DECIDED_KEY)) return;
  if (owner && (await store.get(LEGACY_OFF_KEY)) !== '1') {
    const state = await input.systemState();
    // The health app is not answering: decide another time.
    if (state === 'unavailable') return;
    if (state === 'ready') {
      const owners = await input.localOwners();
      if (owners.length === 1 && owners[0].owner === owner && owners[0].hasHealthDays) await setHealthOn(store, owner, true);
    }
  }
  await store.set(DECIDED_KEY, '1');
}

/** One refresh for one account: the health app is only read when this account connected it. */
export async function readHealthFor(input: {
  store: KeyStore;
  owner: string;
  systemState: () => Promise<HealthState>;
  sync: () => Promise<unknown>;
}): Promise<HealthState> {
  const state = await input.systemState();
  if (state !== 'ready') return state;
  if (!(await isHealthOn(input.store, input.owner))) return 'needs-permission';
  await input.sync();
  return state;
}
