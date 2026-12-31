import { validRemoteActivity, validRemoteTrack } from './validation';
import { chooseDisplayTrack, needsDisplayTrackRefresh } from './map-geometry';
import { supabase } from '@/features/auth/client';
import { db, getSettings, notify, pointsFor, transaction } from './store';
import type { Activity, TrackPoint } from './model';
import { classifySyncError, type SyncFailure } from './sync-error';
import { noteFailure } from '../diagnostics/note';
import { backend } from '../backend';
import type { PutActivity } from '../backend/types';
import { PullError, pullChanges, sameDocument, type PulledRow } from '../sync/pull';
import { strings } from '@/i18n';

const s = strings({
  pt: {
    offline: 'Sem ligação à conta. O treino está guardado neste telemóvel e volta a sincronizar automaticamente.', session: 'A tua sessão expirou. Inicia sessão outra vez para sincronizar. O treino está neste telemóvel.', notReady: 'A sincronização da conta ainda não está configurada. Os teus treinos continuam guardados neste telemóvel.', server: 'O servidor não respondeu. O treino está guardado e volta a sincronizar automaticamente.',
    failed: 'Não foi possível sincronizar a tua conta.', goalKept: 'O objetivo está guardado neste telemóvel. A sincronização será retomada.', history: 'Não foi possível atualizar o histórico. Os treinos locais continuam disponíveis.', preferences: 'Não foi possível atualizar as tuas preferências.', download: 'Liga-te à internet para descarregar o percurso desta atividade.', badTrack: 'Não foi possível ler este percurso.',
    pending: (n: number) => n === 1 ? 'Há 1 treino que ainda não foi aceite. Fica guardado neste telemóvel; o resto foi sincronizado.' : `Há ${n} treinos que ainda não foram aceites. Ficam guardados neste telemóvel; o resto foi sincronizado.`,
  },
  en: {
    offline: 'No connection to your account. The workout is saved on this phone and will sync automatically.', session: 'Your session has expired. Sign in again to sync. The workout is on this phone.', notReady: 'Account sync is not set up yet. Your workouts stay saved on this phone.', server: 'The server did not respond. The workout is saved and will sync automatically.',
    failed: 'Could not sync your account.', goalKept: 'Your goal is saved on this phone. Sync will resume.', history: 'Could not update your history. Workouts on this phone are still available.', preferences: 'Could not update your preferences.', download: 'Connect to the internet to download the route of this activity.', badTrack: 'Could not read this route.',
    pending: (n: number) => n === 1 ? '1 workout has not been accepted yet. It stays on this phone; the rest was synced.' : `${n} workouts have not been accepted yet. They stay on this phone; the rest was synced.`,
  },
  es: {
    offline: 'Sin conexión con tu cuenta. El entrenamiento está guardado en este teléfono y se sincronizará solo.', session: 'Tu sesión ha caducado. Vuelve a iniciar sesión para sincronizar. El entrenamiento está en este teléfono.', notReady: 'La sincronización de la cuenta aún no está configurada. Tus entrenamientos siguen guardados en este teléfono.', server: 'El servidor no ha respondido. El entrenamiento está guardado y se sincronizará solo.',
    failed: 'No se ha podido sincronizar tu cuenta.', goalKept: 'El objetivo está guardado en este teléfono. La sincronización se reanudará.', history: 'No se ha podido actualizar el historial. Los entrenamientos de este teléfono siguen disponibles.', preferences: 'No se han podido actualizar tus preferencias.', download: 'Conéctate a internet para descargar el recorrido de esta actividad.', badTrack: 'No se ha podido leer este recorrido.',
    pending: (n: number) => n === 1 ? 'Hay 1 entrenamiento que aún no se ha aceptado. Queda guardado en este teléfono; el resto se ha sincronizado.' : `Hay ${n} entrenamientos que aún no se han aceptado. Quedan guardados en este teléfono; el resto se ha sincronizado.`,
  },
  fr: {
    offline: 'Pas de connexion à ton compte. L’entraînement est enregistré sur ce téléphone et se synchronisera automatiquement.', session: 'Ta session a expiré. Connecte-toi à nouveau pour synchroniser. L’entraînement est sur ce téléphone.', notReady: 'La synchronisation du compte n’est pas encore configurée. Tes entraînements restent enregistrés sur ce téléphone.', server: 'Le serveur n’a pas répondu. L’entraînement est enregistré et se synchronisera automatiquement.',
    failed: 'Impossible de synchroniser ton compte.', goalKept: 'L’objectif est enregistré sur ce téléphone. La synchronisation reprendra.', history: 'Impossible de mettre à jour l’historique. Les entraînements de ce téléphone restent disponibles.', preferences: 'Impossible de mettre à jour tes préférences.', download: 'Connecte-toi à internet pour télécharger le parcours de cette activité.', badTrack: 'Impossible de lire ce parcours.',
    pending: (n: number) => n === 1 ? '1 entraînement n’a pas encore été accepté. Il reste sur ce téléphone ; le reste est synchronisé.' : `${n} entraînements n’ont pas encore été acceptés. Ils restent sur ce téléphone ; le reste est synchronisé.`,
  },
  de: {
    offline: 'Keine Verbindung zu deinem Konto. Das Training ist auf diesem Handy gespeichert und wird automatisch synchronisiert.', session: 'Deine Sitzung ist abgelaufen. Melde dich erneut an, um zu synchronisieren. Das Training ist auf diesem Handy.', notReady: 'Die Kontosynchronisierung ist noch nicht eingerichtet. Deine Trainings bleiben auf diesem Handy gespeichert.', server: 'Der Server hat nicht geantwortet. Das Training ist gespeichert und wird automatisch synchronisiert.',
    failed: 'Dein Konto konnte nicht synchronisiert werden.', goalKept: 'Dein Ziel ist auf diesem Handy gespeichert. Die Synchronisierung wird fortgesetzt.', history: 'Der Verlauf konnte nicht aktualisiert werden. Die Trainings auf diesem Handy sind weiter verfügbar.', preferences: 'Deine Einstellungen konnten nicht aktualisiert werden.', download: 'Verbinde dich mit dem Internet, um die Strecke dieser Aktivität zu laden.', badTrack: 'Diese Strecke konnte nicht gelesen werden.',
    pending: (n: number) => n === 1 ? '1 Training wurde noch nicht angenommen. Es bleibt auf diesem Handy; der Rest wurde synchronisiert.' : `${n} Trainings wurden noch nicht angenommen. Sie bleiben auf diesem Handy; der Rest wurde synchronisiert.`,
  },
  it: {
    offline: 'Nessuna connessione al tuo account. L’allenamento è salvato su questo telefono e si sincronizzerà da solo.', session: 'La tua sessione è scaduta. Accedi di nuovo per sincronizzare. L’allenamento è su questo telefono.', notReady: 'La sincronizzazione dell’account non è ancora configurata. I tuoi allenamenti restano salvati su questo telefono.', server: 'Il server non ha risposto. L’allenamento è salvato e si sincronizzerà da solo.',
    failed: 'Impossibile sincronizzare il tuo account.', goalKept: 'L’obiettivo è salvato su questo telefono. La sincronizzazione riprenderà.', history: 'Impossibile aggiornare la cronologia. Gli allenamenti su questo telefono restano disponibili.', preferences: 'Impossibile aggiornare le tue preferenze.', download: 'Collegati a internet per scaricare il percorso di questa attività.', badTrack: 'Impossibile leggere questo percorso.',
    pending: (n: number) => n === 1 ? 'C’è 1 allenamento non ancora accettato. Resta su questo telefono; il resto è stato sincronizzato.' : `Ci sono ${n} allenamenti non ancora accettati. Restano su questo telefono; il resto è stato sincronizzato.`,
  },
});
let tail: Promise<unknown> = Promise.resolve();
const UPLOAD_FAILURE: Record<Exclude<SyncFailure, 'rejected'>, string> = {
  offline: s.offline,
  session: s.session,
  'not-ready': s.notReady,
  server: s.server,
};
type Upload = { error: { code?: string } | null; status?: number; newer?: Activity };
/** Sends what is waiting and downloads what changed. Returns whether anything on this phone changed. */
export function syncActivities(owner: string): Promise<boolean> {
  const result = tail.then(() => synchronize(owner)).then(changed => {
    if (changed) notify('activities');
    return changed;
  }, error => {
    // Part of it may have been stored before it failed.
    notify('activities');
    throw error;
  });
  tail = result.catch(() => undefined);
  return result;
}
async function synchronize(owner: string): Promise<boolean> {
  if (!supabase) throw new Error(s.failed);
  const { data: auth } = await supabase.auth.getSession();
  if (auth.session?.user.id !== owner) return false;
  let changed = false;
  const dirty = await (await db()).getAllAsync<{ id: string; body: string }>("SELECT id,body FROM activities WHERE owner=? AND status='completed' AND dirty=1", owner);
  // A workout that cannot be sent stays on the phone and must not hold back the others.
  let pending = 0;
  for (const row of dirty) {
    let upload: Upload | null;
    try {
      upload = await uploadActivity(row.body, owner);
    } catch {
      // Unreadable row or route that cannot be completed yet: specific to this workout.
      upload = null;
    }
    if (!upload) { noteFailure('sync_activity', 'incomplete'); pending++; continue; }
    if (upload.error) {
      const failure = classifySyncError(upload.error, upload.status);
      if (failure !== 'offline') noteFailure('sync_activity', `${failure} ${upload.error.code || upload.status}`);
      if (failure === 'rejected') { pending++; continue; }
      throw new Error(UPLOAD_FAILURE[failure]);
    }
    const newer = upload.newer;
    if (newer) {
      // Another phone changed or deleted it later: that version stays, here too.
      if (!validRemoteActivity(newer, row.id, owner)) { noteFailure('sync_activity', 'invalid'); pending++; continue; }
      await transaction(async tx => { await tx.runAsync('UPDATE activities SET body=?,status=?,updated_at=?,dirty=0 WHERE id=? AND owner=? AND body=?', JSON.stringify(newer), newer.status, newer.updatedAt, row.id, owner, row.body); });
      changed = true;
    } else await transaction(async tx => { await tx.runAsync('UPDATE activities SET dirty=0 WHERE id=? AND owner=? AND body=?', row.id, owner, row.body); });
  }
  if (!(await sendSettings(owner))) throw new Error(s.goalKept);
  // Asked at the same time as the workouts, to wait for the connection once.
  const settings = backend.settings(owner);
  // Metadata only: large GPS tracks are downloaded on demand when opening a workout.
  let pulled: boolean | null;
  try {
    pulled = await pullChanges<PulledRow & { data: Activity }>(owner, 'within_activities', async (tx, row) => {
      const a = row.data;
      if (!validRemoteActivity(a, row.id, owner)) return 'same';
      const local = await tx.getFirstAsync<{ dirty: number; updated_at: number; body: string }>('SELECT dirty,updated_at,body FROM activities WHERE id=? AND owner=?', a.id, owner);
      // Two phones can give the same moment to different edits, when both follow one from a clock ahead: the account decides.
      if (local && (local.updated_at > a.updatedAt || (local.updated_at === a.updatedAt && (local.dirty || sameDocument(JSON.parse(local.body), a))))) return 'same';
      if (local?.dirty) return 'waiting';
      await tx.runAsync('INSERT INTO activities VALUES (?,?,?,?,0,?) ON CONFLICT(id) DO UPDATE SET body=excluded.body,status=excluded.status,updated_at=excluded.updated_at,dirty=0 WHERE activities.owner=excluded.owner AND activities.dirty=0', a.id, owner, a.status, a.updatedAt, JSON.stringify(a));
      return 'changed';
    });
  } catch (error) {
    if (!(error instanceof PullError)) throw error;
    if (error.code) noteFailure('sync_activity', `download ${error.code}`);
    throw new Error(s.history);
  }
  if (pulled === null) return changed;
  if (await receiveSettings(owner, await settings)) changed = true;
  if (pending) throw new Error(s.pending(pending));
  return changed || pulled;
}

const GOALS_SENT = 'goals-sent';
const number = (value: number | null) => value === null ? null : Number(value);

/** False when they could not be sent for a reason that also stops everything else. */
async function sendSettings(owner: string, force = false): Promise<boolean> {
  const settings = await getSettings(owner);
  if (!settings.dirty && !force) return true;
  const result = await backend.putSettings(owner, { goal: settings.goal, weight: settings.weight, time_h: settings.goalTimeH, energy_kcal: settings.goalEnergyKcal });
  if (result.error) {
    const failure = classifySyncError(result.error, result.status);
    if (failure !== 'offline') noteFailure('sync_goals', `${failure} ${result.error.code || result.status}`);
    return failure === 'rejected';
  }
  await transaction(async tx => {
    await tx.runAsync('UPDATE activity_settings SET dirty=0 WHERE owner=? AND updated_at=?', owner, settings.updated_at);
    await tx.runAsync('INSERT OR REPLACE INTO sync_state VALUES (?,?,?)', owner, GOALS_SENT, '1');
  });
  return true;
}

/** Takes the settings of the account, unless this phone has some to send. Returns whether anything changed. */
async function receiveSettings(owner: string, { data, error, status }: Awaited<ReturnType<typeof backend.settings>>): Promise<boolean> {
  if (error) { if (status) noteFailure('sync_goals', `download ${error.code || status}`); throw new Error(s.preferences); }
  const remote = data;
  if (!remote) return false;
  const local = await getSettings(owner);
  if (local.dirty) return false;
  const updatedAt = new Date(remote.updated_at).getTime();
  const emptyThere = remote.time_h === null && remote.energy_kcal === null;
  const sent = Boolean(await (await db()).getFirstAsync('SELECT 1 FROM sync_state WHERE owner=? AND name=?', owner, GOALS_SENT));
  // These two goals used to stay on the phone. An empty value on the account only means "removed" after they were sent once.
  const keepGoals = emptyThere && !sent;
  const timeH = keepGoals ? local.goalTimeH : number(remote.time_h), energyKcal = keepGoals ? local.goalEnergyKcal : number(remote.energy_kcal);
  // Not by date: this one is of the phone's clock, and ahead it would ignore for ever what was changed on another phone.
  const differs = local.goal !== number(remote.goal) || local.weight !== number(remote.weight) || local.goalTimeH !== timeH || local.goalEnergyKcal !== energyKcal;
  if (differs) await transaction(async tx => {
    await tx.runAsync('INSERT INTO activity_settings VALUES (?,?,?,?,0) ON CONFLICT(owner) DO UPDATE SET goal=excluded.goal,weight=excluded.weight,updated_at=excluded.updated_at WHERE activity_settings.dirty=0', owner, remote.goal, remote.weight, updatedAt);
    await tx.runAsync('INSERT INTO activity_goals SELECT ?,?,? WHERE EXISTS(SELECT 1 FROM activity_settings WHERE owner=? AND dirty=0) ON CONFLICT(owner) DO UPDATE SET time_h=excluded.time_h,energy_kcal=excluded.energy_kcal', owner, timeH, energyKcal, owner);
  }, owner);
  if (!sent) {
    if (emptyThere && (local.goalTimeH !== null || local.goalEnergyKcal !== null)) await sendSettings(owner, true);
    else await transaction(async tx => { await tx.runAsync('INSERT OR REPLACE INTO sync_state VALUES (?,?,?)', owner, GOALS_SENT, '1'); });
  }
  return differs;
}

/** Sends one workout. Fails when its route is not complete enough to send without losing points. */
async function uploadActivity(body: string, owner: string): Promise<Upload> {
  const a = JSON.parse(body) as Activity;
  const put = (track: TrackPoint[] | null) => backend.putActivity(a.id, a, track);
  // The route only goes when the account does not have it yet: an edit to the title does not send it again.
  let result = await put(null);
  if (!result.error && result.data?.status === 'need_track') {
    result = await put(await loadTrack(a.id, owner, a.pointCount));
  }
  const answer: PutActivity | null = result.data;
  return { error: result.error, status: result.status, newer: answer?.status === 'stale' ? answer.data as Activity : undefined };
}

async function loadTrack(id: string, owner: string, expectedCount: number): Promise<TrackPoint[]> {
  const local = await pointsFor(id, owner);
  if (local.length >= expectedCount || !supabase) return local;
  const { data, error } = await backend.track(owner, id);
  if (error) throw new Error(s.download);
  const track = data as TrackPoint[];
  if (!validRemoteTrack(track) || track.length < expectedCount) throw new Error(s.badTrack);
  await transaction(async tx => {
    for (const p of track) await tx.runAsync('INSERT OR IGNORE INTO activity_points VALUES (?,?,?)', id, p.timestamp, JSON.stringify(p));
  }, owner);
  return track;
}

/** Fetch a complete track for maps/cards without changing the upload or local persistence path. */
export async function loadDisplayTrack(id: string, owner: string, expectedCount: number, routeExpected: boolean): Promise<TrackPoint[]> {
  const local = await pointsFor(id, owner);
  if (!needsDisplayTrackRefresh(local.length, expectedCount, routeExpected) || !supabase) return local;
  try {
    const { data, error } = await backend.track(owner, id);
    if (error) return local;
    const track = data as TrackPoint[];
    if (!validRemoteTrack(track)) return local;
    return chooseDisplayTrack(local, track, expectedCount, routeExpected);
  } catch {
    // Keep rendering the available local route when the network is unavailable.
    return local;
  }
}
