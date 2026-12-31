import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import { AppState } from 'react-native';
import type { Session } from '@supabase/supabase-js';
import { supabase } from './client';
import { followSession, RECOVERY_KEY } from './session';
import { authStorage } from './storage';

type AuthState = { session: Session | null; loading: boolean; recovery: boolean; error: boolean; setRecovery: (value: boolean) => Promise<void> };
const Context = createContext<AuthState | null>(null);
export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [loading, setLoading] = useState(true);
  const [recovery, updateRecovery] = useState(false);
  const [error, setError] = useState(false);
  async function setRecovery(value: boolean) {
    await authStorage.setItem(RECOVERY_KEY, value ? '1' : '0');
    updateRecovery(value);
  }
  useEffect(() => {
    if (!supabase) { queueMicrotask(() => { setLoading(false); setError(true); }); return; }
    const stop = followSession(supabase.auth, authStorage, {
      session: setSession, recovery: updateRecovery, failed: () => setError(true), ready: () => setLoading(false),
    });
    const onState = (state: string) => {
      if (state === 'active') void supabase?.auth.startAutoRefresh();
      else void supabase?.auth.stopAutoRefresh();
    };
    onState(AppState.currentState);
    const listener = AppState.addEventListener('change', onState);
    return () => { stop(); listener.remove(); void supabase?.auth.stopAutoRefresh(); };
  }, []);
  return <Context.Provider value={{ session, loading, recovery, error, setRecovery }}>{children}</Context.Provider>;
}
export function useAuth() {
  const value = useContext(Context);
  if (!value) throw new Error('AuthProvider missing');
  return value;
}
