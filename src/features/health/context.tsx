import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { AppState } from 'react-native';
import * as SecureStore from 'expo-secure-store';
import { useAuth } from '../auth/provider';
import { useWellness } from '../wellness/provider';
import { db } from '../activity/store';
import { adoptExistingConnection, readHealthFor, setHealthOn, type KeyStore, type LocalOwner } from './account-consent';
import { provider } from './provider';
import { syncBody } from './sync';
import { noteFailure } from '../diagnostics/note';
import type { HealthState } from './types';

type Value = {
  /** null while it is still being checked. */
  state: HealthState | null;
  busy: boolean;
  /** Shows the system permission sheet (first time) and reads the health app. */
  connect: () => Promise<void>;
  /** `full` reads the last two weeks again (what a pull to refresh does), instead of only the last three days. */
  refresh: (options?: { full?: boolean }) => Promise<void>;
  /** Stops reading until the person integrates again. The health app's own permission can only be removed in that app. */
  disconnect: () => Promise<void>;
  openSettings: () => void;
};

const store: KeyStore = {
  get: key => SecureStore.getItemAsync(key),
  set: (key, value) => SecureStore.setItemAsync(key, value),
  remove: key => SecureStore.deleteItemAsync(key),
};

async function localOwners(): Promise<LocalOwner[]> {
  const rows = await (await db()).getAllAsync<{ owner: string; health: number }>(
    "SELECT owner, MAX(health) AS health FROM (SELECT owner, kind='body-day' AS health FROM wellness_documents UNION ALL SELECT owner, 0 FROM activities) GROUP BY owner");
  return rows.map(row => ({ owner: row.owner, hasHealthDays: row.health === 1 }));
}

/** Reads nobody asked for: not twice within a minute, and the days before today only once an hour (they rarely change). */
const AUTO_GAP_MS = 60_000;
const PAST_DAYS_MS = 60 * 60_000;

const Context = createContext<Value>({ state: null, busy: false, connect: async () => {}, refresh: async () => {}, disconnect: async () => {}, openSettings: () => {} });

/** Keeps the daily numbers from the health app up to date while the app is open: on start and each time it comes back to the front. */
export function HealthProvider({ children }: { children: ReactNode }) {
  const { session, loading: authLoading } = useAuth();
  const owner = session?.user.id ?? null;
  const wellness = useWellness();
  // The state belongs to an account: after switching accounts the previous one is never shown.
  const [snapshot, setSnapshot] = useState<{ owner: string; state: HealthState } | null>(null);
  const [busy, setBusy] = useState(false);
  const running = useRef<string | null>(null);
  const again = useRef<{ full: boolean } | null>(null);
  const lastRead = useRef<{ owner: string; at: number; pastAt: number } | null>(null);
  const documents = useRef(wellness.documents);
  useEffect(() => { documents.current = wellness.documents; }, [wellness.documents]);
  const state = snapshot && snapshot.owner === owner ? snapshot.state : null;

  // Settled with the session restored at startup, so an account that signs in later never inherits the integration.
  const adoption = useRef<Promise<void> | null>(null);
  useEffect(() => {
    if (authLoading || adoption.current) return;
    adoption.current = adoptExistingConnection({ store, owner, systemState: () => provider.state(), localOwners }).catch(() => {});
  }, [authLoading, owner]);

  const refresh = useCallback(async (options?: { full?: boolean; auto?: boolean }) => {
    if (!owner) return;
    const last = options?.auto && lastRead.current?.owner === owner && Date.now() >= lastRead.current.at ? lastRead.current : null;
    if (last && Date.now() - last.at < AUTO_GAP_MS) return;
    let todayOnly = last !== null && Date.now() - last.pastAt < PAST_DAYS_MS;
    if (running.current === owner) {
      if (options?.auto) return;
      // Something changed while reading (connect or disconnect): run once more afterwards.
      again.current = { full: again.current?.full === true || options?.full === true };
      return;
    }
    running.current = owner;
    setBusy(true);
    try {
      await adoption.current;
      let full = options?.full === true;
      for (;;) {
        again.current = null;
        const now = await readHealthFor({ store, owner, systemState: () => provider.state(), sync: () => syncBody(owner, documents.current, full, todayOnly) });
        if (running.current !== owner) return;
        setSnapshot({ owner, state: now });
        const at = Date.now();
        lastRead.current = now === 'ready' ? { owner, at, pastAt: todayOnly ? lastRead.current?.pastAt ?? 0 : at } : null;
        const next = again.current as { full: boolean } | null;
        if (!next) break;
        full = next.full;
        todayOnly = false;
      }
    } catch {
      noteFailure('health_read', 'failed');
      // The health app can be slow or briefly unavailable; the stored days stay as they were and the next start tries again.
    } finally {
      if (running.current === owner) { running.current = null; setBusy(false); }
    }
  }, [owner]);

  const connect = useCallback(async () => {
    if (!owner) return;
    const result = await provider.request();
    if (result === 'ready') await setHealthOn(store, owner, true).catch(() => {});
    else setSnapshot({ owner, state: result });
    await refresh();
  }, [owner, refresh]);

  const disconnect = useCallback(async () => {
    if (!owner) return;
    await setHealthOn(store, owner, false).catch(() => {});
    setSnapshot({ owner, state: 'needs-permission' });
    await refresh();
  }, [owner, refresh]);

  useEffect(() => {
    if (!owner || wellness.loading) return;
    const first = setTimeout(() => void refresh(), 0);
    const sub = AppState.addEventListener('change', s => { if (s === 'active') void refresh({ auto: true }); });
    const timer = setInterval(() => { if (AppState.currentState === 'active') void refresh({ auto: true }); }, 5 * 60 * 1000);
    return () => { clearTimeout(first); clearInterval(timer); sub.remove(); };
  }, [owner, wellness.loading, refresh]);

  const value = useMemo<Value>(() => ({ state, busy, connect, refresh, disconnect, openSettings: () => provider.openSettings() }), [state, busy, connect, refresh, disconnect]);
  return <Context.Provider value={value}>{children}</Context.Provider>;
}

export const useHealth = () => useContext(Context);
