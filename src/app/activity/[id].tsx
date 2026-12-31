import { RouteAnalysis } from '@/components/activity/route-analysis';
import { manualLaps } from '@/features/activity/laps';
import { useEffect, useState } from 'react';
import { ActivityIndicator, Alert, Pressable, StyleSheet, Text, View } from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router, useLocalSearchParams } from 'expo-router';
import { useAuth } from '@/features/auth/provider';
import { useActivities } from '@/features/activity/provider';
import { averageSpeed, calories, duration, gpx, kilometres, pace, splits, SPORTS, type TrackPoint } from '@/features/activity/model';
import { updateActivity } from '@/features/activity/store';
import { loadDisplayTrack } from '@/features/activity/sync';
import { RouteMap } from '@/components/activity/route-map';
import { ActivityHeader, Metric, PrimaryAction, activityStyles as sharedBase } from '@/components/activity/ui';
import { appTheme as theme, useAppTheme, useAppThemeStyles, softButton } from '@/theme/app-theme';
import { userMessage } from '@/lib/user-message';
import { ScribbleScrollView } from '@/components/scribble-scroll';
import { locale, strings } from '@/i18n';

const s = strings({
  pt: { noRoute: 'Não foi possível obter o percurso.', tooShort: 'O percurso é demasiado curto para esta exportação.', noSharing: 'A partilha de ficheiros não está disponível neste dispositivo.', exportDialog: 'Exportar percurso Within', exportFailed: 'Não foi possível exportar o percurso.', exportTitle: 'Exportar percurso', exportBody: 'O ficheiro GPX contém as coordenadas e horas do percurso. Podes ocultar os primeiros e últimos 200 metros.', cancel: 'Cancelar', hideEnds: 'Ocultar início e fim', fullRoute: 'Percurso completo', trashTitle: 'Eliminar atividade?', trashBody: 'A atividade deixa de aparecer nos teus totais.', remove: 'Eliminar', removeFailed: 'Não foi possível eliminar a atividade.', yourActivity: 'A tua atividade', edit: 'Editar', exportGpx: 'Exportar GPX', options: 'Opções da atividade', loading: 'A carregar…', notFound: 'Não foi possível encontrar esta atividade.', shareActivity: 'Partilhar atividade', distance: 'Distância', activeTime: 'Tempo ativo', avgSpeed: 'Velocidade média', avgPace: 'Ritmo médio', gain: 'Desnível positivo', elapsed: 'Tempo decorrido', energy: 'Energia estimada', yourLaps: 'As tuas voltas', lap: (n: number) => `Volta ${n}`, final: ' · final', speed: 'Velocidade', pace: 'Ritmo', editActivity: 'Editar atividade', wait: 'Aguarda…' },
  en: { noRoute: 'Could not get the route.', tooShort: 'The route is too short for this export.', noSharing: 'File sharing is not available on this device.', exportDialog: 'Export Within route', exportFailed: 'Could not export the route.', exportTitle: 'Export route', exportBody: 'The GPX file contains the coordinates and times of the route. You can hide the first and last 200 metres.', cancel: 'Cancel', hideEnds: 'Hide start and end', fullRoute: 'Full route', trashTitle: 'Delete activity?', trashBody: 'The activity will no longer count in your totals.', remove: 'Delete', removeFailed: 'Could not delete the activity.', yourActivity: 'Your activity', edit: 'Edit', exportGpx: 'Export GPX', options: 'Activity options', loading: 'Loading…', notFound: 'Could not find this activity.', shareActivity: 'Share activity', distance: 'Distance', activeTime: 'Active time', avgSpeed: 'Average speed', avgPace: 'Average pace', gain: 'Elevation gain', elapsed: 'Elapsed time', energy: 'Estimated energy', yourLaps: 'Your laps', lap: (n: number) => `Lap ${n}`, final: ' · final', speed: 'Speed', pace: 'Pace', editActivity: 'Edit activity', wait: 'Please wait…' },
  es: { noRoute: 'No se ha podido obtener el recorrido.', tooShort: 'El recorrido es demasiado corto para esta exportación.', noSharing: 'Compartir archivos no está disponible en este dispositivo.', exportDialog: 'Exportar recorrido de Within', exportFailed: 'No se ha podido exportar el recorrido.', exportTitle: 'Exportar recorrido', exportBody: 'El archivo GPX contiene las coordenadas y las horas del recorrido. Puedes ocultar los primeros y últimos 200 metros.', cancel: 'Cancelar', hideEnds: 'Ocultar inicio y final', fullRoute: 'Recorrido completo', trashTitle: '¿Eliminar actividad?', trashBody: 'La actividad dejará de contar en tus totales.', remove: 'Eliminar', removeFailed: 'No se ha podido eliminar la actividad.', yourActivity: 'Tu actividad', edit: 'Editar', exportGpx: 'Exportar GPX', options: 'Opciones de la actividad', loading: 'Cargando…', notFound: 'No se ha podido encontrar esta actividad.', shareActivity: 'Compartir actividad', distance: 'Distancia', activeTime: 'Tiempo activo', avgSpeed: 'Velocidad media', avgPace: 'Ritmo medio', gain: 'Desnivel positivo', elapsed: 'Tiempo transcurrido', energy: 'Energía estimada', yourLaps: 'Tus vueltas', lap: (n: number) => `Vuelta ${n}`, final: ' · final', speed: 'Velocidad', pace: 'Ritmo', editActivity: 'Editar actividad', wait: 'Espera…' },
  fr: { noRoute: 'Impossible d’obtenir le parcours.', tooShort: 'Le parcours est trop court pour cet export.', noSharing: 'Le partage de fichiers n’est pas disponible sur cet appareil.', exportDialog: 'Exporter le parcours Within', exportFailed: 'Impossible d’exporter le parcours.', exportTitle: 'Exporter le parcours', exportBody: 'Le fichier GPX contient les coordonnées et les heures du parcours. Tu peux masquer les 200 premiers et derniers mètres.', cancel: 'Annuler', hideEnds: 'Masquer le début et la fin', fullRoute: 'Parcours complet', trashTitle: 'Supprimer l’activité ?', trashBody: 'L’activité ne comptera plus dans tes totaux.', remove: 'Supprimer', removeFailed: 'Impossible de supprimer l’activité.', yourActivity: 'Ton activité', edit: 'Modifier', exportGpx: 'Exporter en GPX', options: 'Options de l’activité', loading: 'Chargement…', notFound: 'Impossible de trouver cette activité.', shareActivity: 'Partager l’activité', distance: 'Distance', activeTime: 'Temps actif', avgSpeed: 'Vitesse moyenne', avgPace: 'Allure moyenne', gain: 'Dénivelé positif', elapsed: 'Temps écoulé', energy: 'Énergie estimée', yourLaps: 'Tes tours', lap: (n: number) => `Tour ${n}`, final: ' · final', speed: 'Vitesse', pace: 'Allure', editActivity: 'Modifier l’activité', wait: 'Patiente…' },
  de: { noRoute: 'Die Strecke konnte nicht geladen werden.', tooShort: 'Die Strecke ist für diesen Export zu kurz.', noSharing: 'Das Teilen von Dateien ist auf diesem Gerät nicht verfügbar.', exportDialog: 'Within-Strecke exportieren', exportFailed: 'Die Strecke konnte nicht exportiert werden.', exportTitle: 'Strecke exportieren', exportBody: 'Die GPX-Datei enthält die Koordinaten und Uhrzeiten der Strecke. Du kannst die ersten und letzten 200 Meter ausblenden.', cancel: 'Abbrechen', hideEnds: 'Start und Ziel ausblenden', fullRoute: 'Ganze Strecke', trashTitle: 'Aktivität löschen?', trashBody: 'Die Aktivität zählt nicht mehr in deinen Summen.', remove: 'Löschen', removeFailed: 'Die Aktivität konnte nicht gelöscht werden.', yourActivity: 'Deine Aktivität', edit: 'Bearbeiten', exportGpx: 'GPX exportieren', options: 'Optionen der Aktivität', loading: 'Wird geladen…', notFound: 'Diese Aktivität wurde nicht gefunden.', shareActivity: 'Aktivität teilen', distance: 'Distanz', activeTime: 'Aktive Zeit', avgSpeed: 'Ø Geschwindigkeit', avgPace: 'Ø Pace', gain: 'Anstieg', elapsed: 'Gesamtzeit', energy: 'Geschätzte Energie', yourLaps: 'Deine Runden', lap: (n: number) => `Runde ${n}`, final: ' · letzte', speed: 'Geschwindigkeit', pace: 'Pace', editActivity: 'Aktivität bearbeiten', wait: 'Bitte warten…' },
  it: { noRoute: 'Impossibile ottenere il percorso.', tooShort: 'Il percorso è troppo corto per questa esportazione.', noSharing: 'La condivisione di file non è disponibile su questo dispositivo.', exportDialog: 'Esporta percorso Within', exportFailed: 'Impossibile esportare il percorso.', exportTitle: 'Esporta percorso', exportBody: 'Il file GPX contiene le coordinate e gli orari del percorso. Puoi nascondere i primi e gli ultimi 200 metri.', cancel: 'Annulla', hideEnds: 'Nascondi inizio e fine', fullRoute: 'Percorso completo', trashTitle: 'Eliminare l’attività?', trashBody: 'L’attività non conterà più nei tuoi totali.', remove: 'Elimina', removeFailed: 'Impossibile eliminare l’attività.', yourActivity: 'La tua attività', edit: 'Modifica', exportGpx: 'Esporta GPX', options: 'Opzioni dell’attività', loading: 'Caricamento…', notFound: 'Impossibile trovare questa attività.', shareActivity: 'Condividi attività', distance: 'Distanza', activeTime: 'Tempo attivo', avgSpeed: 'Velocità media', avgPace: 'Passo medio', gain: 'Dislivello positivo', elapsed: 'Tempo trascorso', energy: 'Energia stimata', yourLaps: 'I tuoi giri', lap: (n: number) => `Giro ${n}`, final: ' · finale', speed: 'Velocità', pace: 'Passo', editActivity: 'Modifica attività', wait: 'Attendi…' },
});

export default function ActivityDetail() {
  const theme = useAppTheme();
  const styles = useAppThemeStyles(baseStyles);
  const shared = useAppThemeStyles(sharedBase);
  const { id } = useLocalSearchParams<{ id: string }>();
  const { session } = useAuth();
  const data = useActivities();
  const activity = data.activities.find(a => a.id === id);
  const [points, setPoints] = useState<TrackPoint[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [version, setVersion] = useState(0);
  useEffect(() => {
    let alive = true;
    if (activity && session) void loadDisplayTrack(activity.id, session.user.id, activity.pointCount, activity.environment !== 'indoor' && activity.source !== 'manual' && activity.distanceM > 0).then(result => { if (alive) { setPoints(result); setError(''); } }).catch(cause => { if (alive) setError(userMessage(cause, s.noRoute)); }).finally(() => { if (alive) setLoading(false); });
    else if (!data.loading) queueMicrotask(() => { if (alive) setLoading(false); });
    return () => { alive = false; };
  }, [activity, session, version, data.loading]);
  async function share(trim: boolean) {
    if (!activity || !points.length || busy) return;
    setBusy(true); setError('');
    try {
      const chosen = trim ? points.filter(p => p.distanceM >= 200 && p.distanceM <= activity.distanceM - 200) : points;
      if (chosen.length < 2) throw new Error(s.tooShort);
      const [{ File, Paths }, sharing] = await Promise.all([import('expo-file-system'), import('expo-sharing')]);
      if (!await sharing.isAvailableAsync()) throw new Error(s.noSharing);
      const file = new File(Paths.cache, `within-${activity.id}.gpx`);
      file.create({ overwrite: true }); file.write(gpx(activity, chosen));
      await sharing.shareAsync(file.uri, { mimeType: 'application/gpx+xml', UTI: 'com.topografix.gpx', dialogTitle: s.exportDialog });
    } catch (cause) { setError(userMessage(cause, s.exportFailed)); }
    finally { setBusy(false); }
  }
  function exportRoute() {
    Alert.alert(s.exportTitle, s.exportBody, [{ text: s.cancel, style: 'cancel' }, { text: s.hideEnds, onPress: () => void share(true) }, { text: s.fullRoute, onPress: () => void share(false) }]);
  }
  function remove() {
    if (!activity || !session || busy) return;
    Alert.alert(s.trashTitle, s.trashBody, [{ text: s.cancel, style: 'cancel' }, { text: s.remove, style: 'destructive', onPress: () => {
      setBusy(true);
      void updateActivity(activity.id, session.user.id, a => ({ ...a, deletedAt: Date.now(), updatedAt: Date.now() })).then(async () => { await data.refresh(); void data.sync(); router.replace('/(tabs)/activity'); }).catch(() => { setError(s.removeFailed); setBusy(false); });
    } }]);
  }
  function options() {
    Alert.alert(s.yourActivity, undefined, [{ text: s.edit, onPress: () => router.push({ pathname: '/activity/edit', params: { id } }) }, { text: s.exportGpx, onPress: exportRoute }, { text: s.remove, style: 'destructive', onPress: remove }, { text: s.cancel, style: 'cancel' }]);
  }
  const laps = splits(points, activity?.activeMs);
  const markedLaps = activity?.laps?.length ? manualLaps(activity.laps, activity.activeMs, activity.distanceM) : [];
  const elapsed = activity ? Math.max(activity.activeMs, (activity.endedAt ?? activity.startedAt) - activity.startedAt) : 0;
  return <SafeAreaView style={shared.root} edges={['top', 'bottom', 'left', 'right']}>
    <ActivityHeader title={s.yourActivity} back action={activity ? { icon: 'ellipsis-horizontal', label: s.options, onPress: options } : undefined} />
    <ScribbleScrollView contentContainerStyle={shared.content} showsVerticalScrollIndicator={false}>
      {!activity ? <Text style={shared.secondary}>{data.loading ? s.loading : s.notFound}</Text> : <>
        <View style={styles.titleRow}><Ionicons name={SPORTS[activity.sport].icon} size={25} color={theme.text} /><View style={{ flex: 1, gap: 5 }}><Text accessibilityRole="header" style={styles.title}>{activity.title}</Text><Text style={shared.secondary}>{new Date(activity.startedAt).toLocaleDateString(locale, { day: 'numeric', month: 'long', year: 'numeric', hour: '2-digit', minute: '2-digit' })}</Text></View><Pressable accessibilityRole="button" accessibilityLabel={s.shareActivity} onPress={() => router.push({ pathname: '/activity/share/[id]', params: { id } })} style={styles.shareIcon}><Ionicons name="share-outline" size={19} color={theme.text} /></Pressable></View>
        {activity.environment !== 'indoor' && activity.source !== 'manual' && (loading ? <ActivityIndicator color={theme.text} /> : <RouteMap points={points} height={300} />)}
        {!!error && <Pressable accessibilityRole="button" onPress={() => setVersion(version + 1)}><Text style={shared.error}>{error}</Text></Pressable>}
        <View style={shared.card}>
          <View style={styles.metrics}><Metric label={s.distance} value={activity.distanceKnown === false ? '—' : kilometres(activity.distanceM)} unit="km" /><Metric label={s.activeTime} value={duration(activity.activeMs)} /></View>
          <View style={styles.divider} />
          <View style={styles.metrics}><Metric label={activity.sport === 'ride' ? s.avgSpeed : s.avgPace} value={activity.distanceKnown === false ? '—' : activity.sport === 'ride' ? averageSpeed(activity).toLocaleString(locale, { maximumFractionDigits: 1 }) : pace(activity.activeMs, activity.distanceM)} unit={activity.sport === 'ride' ? 'km/h' : '/km'} /><Metric label={s.gain} value={activity.environment === 'indoor' ? '—' : `${Math.round(activity.ascentM)}`} unit="m" /></View>
          <View style={styles.divider} />
          <View style={styles.metrics}><Metric label={s.elapsed} value={duration((activity.endedAt ?? activity.startedAt) - activity.startedAt)} /><Metric label={s.energy} value={`${calories(activity)}`} unit="kcal" /></View>
        </View>
        {!loading && <RouteAnalysis points={points} sport={activity.sport} splits={laps} activeMs={activity.activeMs} elapsedMs={elapsed} ascentM={activity.ascentM} />}
        {markedLaps.length > 0 && <><Text style={shared.section}>{s.yourLaps}</Text><View style={shared.card}>{markedLaps.map(lap => <View key={lap.number} style={styles.metrics}><Metric label={`${s.lap(lap.number)}${lap.partial ? s.final : ''}`} value={duration(lap.timeMs)} />{activity.environment !== 'indoor' && <Metric label={s.distance} value={kilometres(lap.distanceM)} unit="km" />}<Metric label={activity.sport === 'ride' ? s.speed : s.pace} value={activity.environment === 'indoor' ? '—' : activity.sport === 'ride' ? (lap.timeMs ? lap.distanceM / lap.timeMs * 3600 : 0).toLocaleString(locale, { maximumFractionDigits: 1 }) : pace(lap.timeMs, lap.distanceM)} unit={activity.sport === 'ride' ? 'km/h' : '/km'} /></View>)}</View></>}
        {!!activity.notes && <View style={shared.card}><Text style={shared.secondary}>{activity.notes}</Text></View>}
        <View style={styles.actions}>
          <PrimaryAction label={s.editActivity} onPress={() => router.push({ pathname: '/activity/edit', params: { id } })} icon="create-outline" />
          <Pressable accessibilityRole="button" disabled={busy || points.length < 2} accessibilityState={{ disabled: busy || points.length < 2 }} onPress={exportRoute} style={[styles.export, (busy || points.length < 2) && { opacity: 0.4 }]}><Ionicons name="share-outline" size={19} color={theme.text} /><Text style={styles.exportText}>{busy ? s.wait : s.exportGpx}</Text></Pressable>
        </View>
      </>}
    </ScribbleScrollView>
  </SafeAreaView>;
}
const baseStyles = StyleSheet.create({
  titleRow: { flexDirection: 'row', gap: 12, alignItems: 'center' }, title: { color: theme.text, fontSize: 22, fontWeight: '600', letterSpacing: -0.6 }, shareIcon: { width: 42, height: 42, alignItems: 'center', justifyContent: 'center', borderRadius: 21, ...softButton }, metrics: { flexDirection: 'row', gap: 12 }, divider: { height: 1, backgroundColor: theme.subtleBorder },
  actions: { gap: 8 },
  export: { flexDirection: 'row', gap: 9, minHeight: 48, alignItems: 'center', justifyContent: 'center', borderRadius: 999, ...softButton }, exportText: { color: theme.text, fontSize: 14, fontWeight: '500' },
});
