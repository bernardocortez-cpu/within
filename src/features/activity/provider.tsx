import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import { AppState } from 'react-native';
import { useAuth } from '@/features/auth/provider';
import type { Activity } from './model';
import { getSettings, listActivities, subscribe, type Settings } from './store';
import { pauseForAccountChange, recoverTracking } from './tracking';
import { syncActivities } from './sync';
import { syncIsDue } from '../sync/pull';
import { userMessage } from '@/lib/user-message';
import { strings } from '@/i18n';

const s = strings({
  pt: { readFailed: 'Não foi possível ler as atividades guardadas. Tenta novamente.', noConnection: 'Sem ligação à conta. Os teus treinos estão guardados neste telemóvel.', recoverFailed: 'Não foi possível recuperar a gravação. Verifica a atividade antes de continuares.' },
  en: { readFailed: 'Could not read your saved activities. Try again.', noConnection: 'No connection to your account. Your workouts are saved on this phone.', recoverFailed: 'Could not recover the recording. Check the activity before you continue.' },
  es: { readFailed: 'No se han podido leer las actividades guardadas. Inténtalo de nuevo.', noConnection: 'Sin conexión con tu cuenta. Tus entrenamientos están guardados en este teléfono.', recoverFailed: 'No se ha podido recuperar la grabación. Revisa la actividad antes de continuar.' },
  fr: { readFailed: 'Impossible de lire les activités enregistrées. Réessaie.', noConnection: 'Pas de connexion à ton compte. Tes entraînements sont enregistrés sur ce téléphone.', recoverFailed: 'Impossible de récupérer l’enregistrement. Vérifie l’activité avant de continuer.' },
  de: { readFailed: 'Die gespeicherten Aktivitäten konnten nicht gelesen werden. Versuch es noch einmal.', noConnection: 'Keine Verbindung zu deinem Konto. Deine Trainings sind auf diesem Handy gespeichert.', recoverFailed: 'Die Aufzeichnung konnte nicht wiederhergestellt werden. Prüfe die Aktivität, bevor du weitermachst.' },
  it: { readFailed: 'Impossibile leggere le attività salvate. Riprova.', noConnection: 'Nessuna connessione al tuo account. I tuoi allenamenti sono salvati su questo telefono.', recoverFailed: 'Impossibile recuperare la registrazione. Controlla l’attività prima di continuare.' },
});

type State = { activities: Activity[]; settings: Settings; loading: boolean; error: string; syncError: string; syncing: boolean; refresh: () => Promise<void>; sync: () => Promise<void> };
const Context = createContext<State | null>(null);
const initialSettings: Settings = { goal: null, weight: null, goalTimeH: null, goalEnergyKcal: null, updated_at: 0, dirty: 0 };
export function ActivityProvider({ children }: { children: ReactNode }) {
  const { session, loading: authLoading, error: authError } = useAuth();
  const owner = session?.user.id ?? null;
  // While the saved session is being read, or could not be, nobody has signed out: a recording must be left running.
  const ownerUnknown = !owner && (authLoading || authError);
  const current = useRef(owner);
  useEffect(() => { current.current = owner; }, [owner]);
  const [snapshot, setSnapshot] = useState<{ owner: string | null; activities: Activity[]; settings: Settings }>({ owner: null, activities: [], settings: initialSettings });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [syncError, setSyncError] = useState('');
  const [syncing, setSyncing] = useState(false);
  const refresh = useCallback(async () => {
    if (!owner) { setLoading(false); return; }
    try {
      const [activities, settings] = await Promise.all([listActivities(owner), getSettings(owner)]);
      if (current.current === owner) { setSnapshot({ owner, activities, settings }); setError(''); }
    } catch { if (current.current === owner) setError(s.readFailed); }
    finally { if (current.current === owner) setLoading(false); }
  }, [owner]);
  const lastSync = useRef(0);
  const sync = useCallback(async () => {
    if (!owner) return;
    lastSync.current = Date.now();
    setSyncing(true);
    let changed = true;
    try { changed = await syncActivities(owner); if (current.current === owner) setSyncError(''); }
    catch (cause) { if (current.current === owner) setSyncError(userMessage(cause, s.noConnection)); }
    finally { if (current.current === owner) setSyncing(false); }
    if (changed) await refresh();
  }, [owner, refresh]);
  useEffect(() => {
    let alive = true;
    let scheduled: ReturnType<typeof setTimeout> | undefined;
    const reload = () => { clearTimeout(scheduled); scheduled = setTimeout(() => { if (alive) void refresh(); }, 100); };
    const unsubscribe = subscribe('activities', reload);
    // Each GPS point only touches the activity being recorded. In the background nothing is drawn; coming back reads it all.
    const stopRecording = subscribe('recording', recording => {
      if (!recording || recording.owner !== owner || AppState.currentState === 'background') return;
      setSnapshot(current => current.owner !== owner ? current : { ...current, activities: current.activities.map(a => a.id === recording.id && a.status !== 'completed' ? recording : a) });
    });
    void (async () => {
      try { if (!ownerUnknown) { await pauseForAccountChange(owner); if (owner) await recoverTracking(owner); } }
      catch { if (alive) setError(s.recoverFailed); }
      if (alive) { await refresh(); if (owner) await sync(); }
    })();
    const listener = AppState.addEventListener('change', state => { if (state === 'active') { void refresh(); void sync(); } });
    const timer = setInterval(() => { if (owner && AppState.currentState === 'active') void syncIsDue(owner, 'activities', lastSync.current).then(due => { if (alive && due) void sync(); }).catch(() => undefined); }, 60000);
    return () => { alive = false; unsubscribe(); stopRecording(); listener.remove(); clearInterval(timer); clearTimeout(scheduled); };
  }, [owner, ownerUnknown, refresh, sync]);
  const sameOwner = snapshot.owner === owner;
  return <Context.Provider value={{ activities: sameOwner ? snapshot.activities : [], settings: sameOwner ? snapshot.settings : initialSettings, loading, error, syncError, syncing, refresh, sync }}>{children}</Context.Provider>;
}
export function useActivities() {
  const context = useContext(Context);
  if (!context) throw new Error('ActivityProvider missing');
  return context;
}
