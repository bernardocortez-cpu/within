import { useCallback, useRef, useState } from 'react';
import { useFocusEffect } from 'expo-router';
import { useAuth } from '../auth/provider';
import { ShareError } from './api';

/**
 * Asks the server again every time the screen is shown (and every minute while it stays open), so that ending a share
 * takes effect at once. The answer lives only in memory, and only for the account that asked.
 */
export function useServer<T>(read: () => Promise<T>) {
  const owner = useAuth().session?.user.id ?? null;
  const [state, setState] = useState<{ owner: string | null; data?: T; error: ShareError['reason'] | null }>({ owner: null, error: null });
  const latest = useRef(0);
  const refresh = useCallback(async () => {
    if (!owner) return;
    const turn = ++latest.current;
    try {
      const data = await read();
      if (turn === latest.current) setState({ owner, data, error: null });
    } catch (error) {
      // What could not be confirmed is not shown.
      if (turn === latest.current) setState({ owner, error: error instanceof ShareError ? error.reason : 'offline' });
    }
  }, [owner, read]);
  useFocusEffect(useCallback(() => {
    void refresh();
    const timer = setInterval(() => void refresh(), 60_000);
    return () => clearInterval(timer);
  }, [refresh]));
  const mine = state.owner === owner;
  return { owner, data: mine ? state.data : undefined, error: mine ? state.error : null, loading: Boolean(owner) && (!mine || (state.data === undefined && !state.error)), refresh };
}
