import { Alert, Linking } from 'react-native';
import { randomUUID } from 'expo-crypto';
import { activeActivity, getActivity, getSettings, ingestLocations, insertActivity, updateActivity } from './store';
import { elapsedMs, withIndoorDistance, newActivity, transition, type Sport, type Fix } from './model';
import { syncRunLiveActivity } from './live-activity';
import type { LocationObject } from 'expo-location';
import { strings } from '@/i18n';

const s = strings({
  pt: { forgottenTitle: 'Pausámos a tua atividade', forgottenBody: 'Estás no mesmo sítio há 3 horas, por isso parámos o GPS para poupar bateria. Abre a Within para continuar ou guardar.', turnOnLocation: 'Ativa a localização do telemóvel para registar o percurso.', needPrecise: 'A Within precisa da localização precisa para registar o teu treino. Podes ativá-la nas Definições.', enablePrecise: 'Ativa a localização precisa nas Definições para medir o percurso.', backgroundTitle: 'O teu treino, mesmo com o ecrã bloqueado', backgroundBody: 'Permite a localização em segundo plano para a Within continuar a registar o percurso durante a atividade. A gravação termina quando guardas o treino.', notNow: 'Agora não', backgroundRequired: 'A gravação requer localização em segundo plano.', go: 'Continuar', always: 'Escolhe “Sempre” na localização da Within nas Definições para gravar com o ecrã bloqueado.', signIn: 'Inicia sessão novamente antes de começar.', busy: 'Já tens uma atividade em curso.', noGps: 'Não foi possível obter sinal GPS. Vai para um local aberto e tenta novamente.', weakGps: 'O sinal GPS ainda é fraco. Vai para um local aberto e tenta novamente.', nothingToResume: 'Não há uma atividade em pausa para retomar.', resumeToLap: 'Retoma a atividade para marcar uma volta.', waitLap: 'Aguarda um segundo antes de marcar outra volta.' },
  en: { forgottenTitle: 'We paused your activity', forgottenBody: 'You have been in the same place for 3 hours, so we stopped the GPS to save battery. Open Within to continue or save.', turnOnLocation: 'Turn on your phone’s location to record the route.', needPrecise: 'Within needs precise location to record your workout. You can turn it on in Settings.', enablePrecise: 'Turn on precise location in Settings to measure the route.', backgroundTitle: 'Your workout, even with the screen locked', backgroundBody: 'Allow background location so Within can keep recording your route during the activity. Recording ends when you save the workout.', notNow: 'Not now', backgroundRequired: 'Recording requires background location.', go: 'Continue', always: 'Choose “Always” for Within’s location in Settings to record with the screen locked.', signIn: 'Sign in again before you start.', busy: 'You already have an activity in progress.', noGps: 'Could not get a GPS signal. Move to an open area and try again.', weakGps: 'The GPS signal is still weak. Move to an open area and try again.', nothingToResume: 'There is no paused activity to resume.', resumeToLap: 'Resume the activity to mark a lap.', waitLap: 'Wait a second before marking another lap.' },
  es: { forgottenTitle: 'Hemos pausado tu actividad', forgottenBody: 'Llevas 3 horas en el mismo sitio, así que hemos parado el GPS para ahorrar batería. Abre Within para continuar o guardar.', turnOnLocation: 'Activa la ubicación del teléfono para registrar el recorrido.', needPrecise: 'Within necesita la ubicación precisa para registrar tu entrenamiento. Puedes activarla en Ajustes.', enablePrecise: 'Activa la ubicación precisa en Ajustes para medir el recorrido.', backgroundTitle: 'Tu entrenamiento, incluso con la pantalla bloqueada', backgroundBody: 'Permite la ubicación en segundo plano para que Within siga registrando el recorrido durante la actividad. La grabación termina cuando guardas el entrenamiento.', notNow: 'Ahora no', backgroundRequired: 'La grabación requiere la ubicación en segundo plano.', go: 'Continuar', always: 'Elige “Siempre” en la ubicación de Within en Ajustes para grabar con la pantalla bloqueada.', signIn: 'Vuelve a iniciar sesión antes de empezar.', busy: 'Ya tienes una actividad en curso.', noGps: 'No se ha podido obtener señal GPS. Ve a un lugar abierto e inténtalo de nuevo.', weakGps: 'La señal GPS aún es débil. Ve a un lugar abierto e inténtalo de nuevo.', nothingToResume: 'No hay ninguna actividad en pausa para reanudar.', resumeToLap: 'Reanuda la actividad para marcar una vuelta.', waitLap: 'Espera un segundo antes de marcar otra vuelta.' },
  fr: { forgottenTitle: 'Ton activité est en pause', forgottenBody: 'Tu es au même endroit depuis 3 heures : nous avons arrêté le GPS pour économiser la batterie. Ouvre Within pour continuer ou enregistrer.', turnOnLocation: 'Active la localisation du téléphone pour enregistrer le parcours.', needPrecise: 'Within a besoin de la localisation précise pour enregistrer ton entraînement. Tu peux l’activer dans les Réglages.', enablePrecise: 'Active la localisation précise dans les Réglages pour mesurer le parcours.', backgroundTitle: 'Ton entraînement, même écran verrouillé', backgroundBody: 'Autorise la localisation en arrière-plan pour que Within continue d’enregistrer le parcours pendant l’activité. L’enregistrement s’arrête quand tu enregistres l’entraînement.', notNow: 'Pas maintenant', backgroundRequired: 'L’enregistrement nécessite la localisation en arrière-plan.', go: 'Continuer', always: 'Choisis « Toujours » pour la localisation de Within dans les Réglages afin d’enregistrer écran verrouillé.', signIn: 'Connecte-toi à nouveau avant de commencer.', busy: 'Tu as déjà une activité en cours.', noGps: 'Impossible d’obtenir un signal GPS. Va dans un endroit dégagé et réessaie.', weakGps: 'Le signal GPS est encore faible. Va dans un endroit dégagé et réessaie.', nothingToResume: 'Aucune activité en pause à reprendre.', resumeToLap: 'Reprends l’activité pour marquer un tour.', waitLap: 'Attends une seconde avant de marquer un autre tour.' },
  de: { forgottenTitle: 'Deine Aktivität ist pausiert', forgottenBody: 'Du bist seit 3 Stunden am selben Ort. Wir haben das GPS gestoppt, um Akku zu sparen. Öffne Within, um weiterzumachen oder zu speichern.', turnOnLocation: 'Schalte den Standort deines Handys ein, um die Strecke aufzuzeichnen.', needPrecise: 'Within braucht den genauen Standort, um dein Training aufzuzeichnen. Du kannst ihn in den Einstellungen aktivieren.', enablePrecise: 'Aktiviere den genauen Standort in den Einstellungen, um die Strecke zu messen.', backgroundTitle: 'Dein Training, auch bei gesperrtem Bildschirm', backgroundBody: 'Erlaube den Standort im Hintergrund, damit Within die Strecke während der Aktivität weiter aufzeichnet. Die Aufzeichnung endet, wenn du das Training speicherst.', notNow: 'Nicht jetzt', backgroundRequired: 'Für die Aufzeichnung ist der Standort im Hintergrund nötig.', go: 'Weiter', always: 'Wähle in den Einstellungen für den Standort von Within „Immer“, um bei gesperrtem Bildschirm aufzuzeichnen.', signIn: 'Melde dich erneut an, bevor du startest.', busy: 'Du hast bereits eine laufende Aktivität.', noGps: 'Kein GPS-Signal. Geh an einen offenen Ort und versuch es noch einmal.', weakGps: 'Das GPS-Signal ist noch schwach. Geh an einen offenen Ort und versuch es noch einmal.', nothingToResume: 'Es gibt keine pausierte Aktivität zum Fortsetzen.', resumeToLap: 'Setz die Aktivität fort, um eine Runde zu markieren.', waitLap: 'Warte eine Sekunde, bevor du eine weitere Runde markierst.' },
  it: { forgottenTitle: 'Abbiamo messo in pausa la tua attività', forgottenBody: 'Sei nello stesso posto da 3 ore, quindi abbiamo fermato il GPS per risparmiare batteria. Apri Within per continuare o salvare.', turnOnLocation: 'Attiva la posizione del telefono per registrare il percorso.', needPrecise: 'Within ha bisogno della posizione precisa per registrare il tuo allenamento. Puoi attivarla nelle Impostazioni.', enablePrecise: 'Attiva la posizione precisa nelle Impostazioni per misurare il percorso.', backgroundTitle: 'Il tuo allenamento, anche a schermo bloccato', backgroundBody: 'Consenti la posizione in background perché Within continui a registrare il percorso durante l’attività. La registrazione termina quando salvi l’allenamento.', notNow: 'Non ora', backgroundRequired: 'La registrazione richiede la posizione in background.', go: 'Continua', always: 'Scegli “Sempre” per la posizione di Within nelle Impostazioni per registrare a schermo bloccato.', signIn: 'Accedi di nuovo prima di iniziare.', busy: 'Hai già un’attività in corso.', noGps: 'Impossibile ottenere il segnale GPS. Vai in un luogo aperto e riprova.', weakGps: 'Il segnale GPS è ancora debole. Vai in un luogo aperto e riprova.', nothingToResume: 'Non c’è un’attività in pausa da riprendere.', resumeToLap: 'Riprendi l’attività per segnare un giro.', waitLap: 'Aspetta un secondo prima di segnare un altro giro.' },
});
export const LOCATION_TASK = 'horus-activity-location-v1';
export function locationFix(location: LocationObject): Fix {
  return { latitude: location.coords.latitude, longitude: location.coords.longitude, altitude: location.coords.altitude, accuracy: location.coords.accuracy ?? Infinity, altitudeAccuracy: location.coords.altitudeAccuracy, speed: location.coords.speed, timestamp: location.timestamp };
}
let pending: Promise<unknown> = Promise.resolve();
function serial<T>(work: () => Promise<T>): Promise<T> {
  const next = pending.then(work, work); pending = next.catch(() => undefined); return next;
}
async function permissionsReady() {
  const location = await import('expo-location');
  if (!await location.hasServicesEnabledAsync()) throw new Error(s.turnOnLocation);
  let foreground = await location.getForegroundPermissionsAsync();
  if (!foreground.granted) foreground = await location.requestForegroundPermissionsAsync();
  if (!foreground.granted) throw new Error(s.needPrecise);
  const granted = foreground.ios?.accuracy !== 'reduced';
  if (!granted) throw new Error(s.enablePrecise);
  let background = await location.getBackgroundPermissionsAsync();
  if (!background.granted) {
    await new Promise<void>((resolve, reject) => Alert.alert(s.backgroundTitle, s.backgroundBody, [{ text: s.notNow, style: 'cancel', onPress: () => reject(new Error(s.backgroundRequired)) }, { text: s.go, onPress: () => resolve() }], { cancelable: false }));
    background = await location.requestBackgroundPermissionsAsync();
  }
  if (!background.granted) throw new Error(s.always);
}
async function beginUpdates() {
  const location = await import('expo-location');
  if (await location.hasStartedLocationUpdatesAsync(LOCATION_TASK)) return;
  await location.startLocationUpdatesAsync(LOCATION_TASK, {
    accuracy: location.Accuracy.BestForNavigation, activityType: location.ActivityType.Fitness,
    distanceInterval: 3, deferredUpdatesInterval: 0,
    pausesUpdatesAutomatically: false, showsBackgroundLocationIndicator: true,
  });
}
async function stopUpdates() {
  const location = await import('expo-location');
  if (await location.hasStartedLocationUpdatesAsync(LOCATION_TASK)) await location.stopLocationUpdatesAsync(LOCATION_TASK);
}
export function startActivity(owner: string, sport: Sport, stillSignedIn: () => boolean, environment: 'outdoor' | 'indoor' = 'outdoor') {
  return serial(async () => {
    if (environment === 'indoor') {
      if (!stillSignedIn()) throw new Error(s.signIn);
      const settings = await getSettings(owner);
      const a = { ...newActivity(randomUUID(), owner, sport, Date.now(), settings.weight), source: 'timer' as const, environment, distanceKnown: false };
      await insertActivity(a); await syncRunLiveActivity(a); return a.id;
    }
    await permissionsReady();
    if (!stillSignedIn()) throw new Error(s.signIn);
    if (await activeActivity(owner)) throw new Error(s.busy);
    const location = await import('expo-location');
    // A fresh accurate fix is required: no workout silently starts with an old cached coordinate.
    let timeout: ReturnType<typeof setTimeout> | undefined;
    const first = await Promise.race([location.getCurrentPositionAsync({ accuracy: location.Accuracy.BestForNavigation }), new Promise<never>((_, reject) => { timeout = setTimeout(() => reject(new Error(s.noGps)), 30000); })]).finally(() => clearTimeout(timeout));
    if ((first.coords.accuracy ?? Infinity) > 35) throw new Error(s.weakGps);
    if (!stillSignedIn()) throw new Error(s.signIn);
    const settings = await getSettings(owner);
    const a = { ...newActivity(randomUUID(), owner, sport, first.timestamp, settings.weight), source: 'gps' as const, environment };
    await insertActivity(a);
    await ingestLocations([locationFix(first)]);
    try { await beginUpdates(); }
    catch (error) { await updateActivity(a.id, owner, current => transition(current, 'pause')); throw error; }
    await syncRunLiveActivity(await getActivity(a.id, owner) ?? a);
    return a.id;
  });
}
export function pauseActivity(id: string, owner: string) {
  return serial(async () => {
    const result = await updateActivity(id, owner, a => transition(a, 'pause'));
    await syncRunLiveActivity(result); await stopUpdates(); return result;
  });
}
/** Pauses a recording left on in the same place, up to its last point, and says so if notifications are allowed. */
export async function stopForgotten(id: string, owner: string) {
  await serial(async () => {
    const result = await updateActivity(id, owner, a => transition(a, 'pause', Math.max(a.lastPoint?.timestamp ?? a.startedAt, a.laps?.at(-1)?.timestamp ?? 0, a.resumedAt ?? 0)));
    await syncRunLiveActivity(result); await stopUpdates();
  });
  try {
    const notifications = await import('expo-notifications');
    if ((await notifications.getPermissionsAsync()).granted) await notifications.scheduleNotificationAsync({ content: { title: s.forgottenTitle, body: s.forgottenBody }, trigger: null });
  } catch { /* the pause is what matters */ }
}
export function resumeActivity(id: string, owner: string) {
  return serial(async () => {
    const a = await getActivity(id, owner);
    if (!a || a.status !== 'paused') throw new Error(s.nothingToResume);
    if (a.environment !== 'indoor') { await permissionsReady(); await beginUpdates(); }
    try {
      const result = await updateActivity(id, owner, a => transition(a, 'resume'));
      await syncRunLiveActivity(result);
      return result;
    }
    catch (error) { await stopUpdates(); throw error; }
  });
}
export function finishActivity(id: string, owner: string, distanceKm?: number | null) {
  return serial(async () => {
    const result = await updateActivity(id, owner, a => { const ended = transition(a, 'finish'); return a.environment === 'indoor' ? withIndoorDistance(ended, distanceKm ?? null) : ended; });
    await syncRunLiveActivity(result); await stopUpdates(); return result;
  });
}
export function pauseForAccountChange(nextOwner: string | null) {
  return serial(async () => {
    const a = await activeActivity();
    if (a && a.owner !== nextOwner) {
      if (a.status === 'recording') await updateActivity(a.id, a.owner, current => transition(current, 'pause'));
      await syncRunLiveActivity(await getActivity(a.id, a.owner) ?? a);
      await stopUpdates();
    }
  });
}
export async function recoverTracking(owner: string) {
  // The app can be closed between saving a workout and turning the GPS off. In line with starting one, so it never stops a new one.
  await serial(async () => { if (!await activeActivity()) await stopUpdates(); });
  const a = await activeActivity(owner);
  if (!a || a.owner !== owner) return;
  await syncRunLiveActivity(a);
  if (a.environment === 'indoor' || a.status !== 'recording') return;
  const location = await import('expo-location');
  if (!await location.hasStartedLocationUpdatesAsync(LOCATION_TASK)) {
    // OS termination is not uninterrupted recording. Require an explicit resume after the last persisted fix.
    const paused = await updateActivity(a.id, owner, current => transition(current, 'pause', current.lastPoint?.timestamp ?? current.startedAt));
    await syncRunLiveActivity(paused);
  }
}
export function openLocationSettings() { return Linking.openSettings(); }

export function markLap(id: string, owner: string) {
  return serial(() => updateActivity(id, owner, a => {
    if (a.status !== 'recording') throw new Error(s.resumeToLap);
    const now = Date.now(), elapsed = elapsedMs(a, now);
    if (elapsed - (a.laps?.at(-1)?.elapsedMs ?? 0) < 1000) throw new Error(s.waitLap);
    return { ...a, laps: [...(a.laps ?? []), { elapsedMs: elapsed, distanceM: a.distanceM, timestamp: now }], updatedAt: now };
  }));
}
