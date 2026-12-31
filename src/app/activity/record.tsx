import { currentSpeed, manualLaps } from '@/features/activity/laps';
import { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Alert, LayoutAnimation, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router } from 'expo-router';
import { goBack } from '@/lib/go-back';
import { useAuth } from '@/features/auth/provider';
import { useActivities } from '@/features/activity/provider';
import { averageSpeed, duration, elapsedMs, kilometres, pace, SPORTS, type Sport, type TrackPoint } from '@/features/activity/model';
import { finishActivity, markLap, openLocationSettings, pauseActivity, resumeActivity, startActivity } from '@/features/activity/tracking';
import { extendTrack } from '@/features/activity/store';
import { ActivityHeader, Metric, PrimaryAction, activityStyles as sharedBase } from '@/components/activity/ui';
import { RouteMap } from '@/components/activity/route-map';
import { appTheme as theme, useAppTheme, useAppThemeStyles, softButton, softPrimary } from '@/theme/app-theme';
import { userMessage } from '@/lib/user-message';
import { locale, strings } from '@/i18n';

const s = strings({
  // `needsSettings` recognises the location messages of tracking.ts, to offer the Settings button.
  pt: { needsSettings: /localiza|Definições/, loadFailed: 'Não foi possível carregar o percurso. A gravação continua guardada.', failed: 'Não foi possível concluir. Tenta novamente.', saveTitle: 'Guardar atividade?', saveBody: 'O percurso e as métricas ficam no teu histórico.', keep: 'Continuar treino', save: 'Guardar', back: 'Voltar ao resumo da atividade', lessMetrics: 'Ocultar métricas adicionais', moreMetrics: 'Ver mais métricas', openSettings: 'Abrir Definições →', time: 'Tempo', avgPace: 'Ritmo médio', distance: 'Distância', currentPace: 'Ritmo atual', gain: 'Desnível positivo', lap: (n: number) => `Volta ${n}`, resume: 'Retomar', pauseNoun: 'Pausa', markLapN: (n: number) => `Marcar volta ${n}`, finish: 'Terminar e guardar', startActivity: 'Começar atividade', how: 'Como vais sair hoje?', outdoor: 'Exterior', indoorBike: 'Bicicleta interior', treadmill: 'Passadeira', noGps: 'O teu treino, sem GPS.', byGps: 'O teu percurso, pelo GPS do telemóvel.', indoorInfo: 'O cronómetro continua quando bloqueias o ecrã. No fim, podes indicar a distância apresentada pela máquina.', outdoorInfo: 'A distância, o ritmo e o tempo são registados mesmo com o ecrã bloqueado.', privacy: 'O percurso fica privado na tua conta. Sem rede, o treino é guardado neste telemóvel.', paused: 'Em pausa', waitingGps: 'À espera de sinal GPS', recording: 'A gravar', onPhone: 'Guardado no telemóvel', activeTime: 'TEMPO ATIVO', avgSpeed: 'Velocidade média', environment: 'Ambiente', indoor: 'Interior', markedLaps: 'Voltas marcadas', markLap: 'Marcar volta', machine: 'Distância da máquina', machineInfo: 'Opcional. Introduz o total em quilómetros antes de guardar. Sem esse valor, a distância fica por indicar.', machineLabel: 'Distância da máquina em quilómetros', example: 'Ex.: 5,2', wait: 'Aguarda…', pause: 'Pausar', starting: 'A começar…', gettingGps: 'A obter sinal GPS…', start: 'Começar' },
  en: { needsSettings: /location|Settings/i, loadFailed: 'Could not load the route. The recording is still saved.', failed: 'Could not complete that. Try again.', saveTitle: 'Save activity?', saveBody: 'The route and metrics go to your history.', keep: 'Keep training', save: 'Save', back: 'Back to the activity overview', lessMetrics: 'Hide extra metrics', moreMetrics: 'Show more metrics', openSettings: 'Open Settings →', time: 'Time', avgPace: 'Average pace', distance: 'Distance', currentPace: 'Current pace', gain: 'Elevation gain', lap: (n: number) => `Lap ${n}`, resume: 'Resume', pauseNoun: 'Pause', markLapN: (n: number) => `Mark lap ${n}`, finish: 'Finish and save', startActivity: 'Start activity', how: 'How are you heading out today?', outdoor: 'Outdoor', indoorBike: 'Indoor bike', treadmill: 'Treadmill', noGps: 'Your workout, without GPS.', byGps: 'Your route, using the phone’s GPS.', indoorInfo: 'The timer keeps going when you lock the screen. At the end, you can enter the distance shown by the machine.', outdoorInfo: 'Distance, pace and time are recorded even with the screen locked.', privacy: 'The route stays private in your account. Without a network, the workout is saved on this phone.', paused: 'Paused', waitingGps: 'Waiting for GPS signal', recording: 'Recording', onPhone: 'Saved on phone', activeTime: 'ACTIVE TIME', avgSpeed: 'Average speed', environment: 'Environment', indoor: 'Indoor', markedLaps: 'Laps marked', markLap: 'Mark lap', machine: 'Machine distance', machineInfo: 'Optional. Enter the total in kilometres before saving. Without it, the distance is left blank.', machineLabel: 'Machine distance in kilometres', example: 'E.g. 5.2', wait: 'Please wait…', pause: 'Pause', starting: 'Starting…', gettingGps: 'Getting GPS signal…', start: 'Start' },
  es: { needsSettings: /ubicación|Ajustes/i, loadFailed: 'No se ha podido cargar el recorrido. La grabación sigue guardada.', failed: 'No se ha podido completar. Inténtalo de nuevo.', saveTitle: '¿Guardar actividad?', saveBody: 'El recorrido y las métricas quedan en tu historial.', keep: 'Seguir entrenando', save: 'Guardar', back: 'Volver al resumen de la actividad', lessMetrics: 'Ocultar métricas adicionales', moreMetrics: 'Ver más métricas', openSettings: 'Abrir Ajustes →', time: 'Tiempo', avgPace: 'Ritmo medio', distance: 'Distancia', currentPace: 'Ritmo actual', gain: 'Desnivel positivo', lap: (n: number) => `Vuelta ${n}`, resume: 'Reanudar', pauseNoun: 'Pausa', markLapN: (n: number) => `Marcar vuelta ${n}`, finish: 'Terminar y guardar', startActivity: 'Empezar actividad', how: '¿Cómo vas a salir hoy?', outdoor: 'Exterior', indoorBike: 'Bicicleta estática', treadmill: 'Cinta', noGps: 'Tu entrenamiento, sin GPS.', byGps: 'Tu recorrido, con el GPS del teléfono.', indoorInfo: 'El cronómetro sigue cuando bloqueas la pantalla. Al final, puedes indicar la distancia que muestra la máquina.', outdoorInfo: 'La distancia, el ritmo y el tiempo se registran incluso con la pantalla bloqueada.', privacy: 'El recorrido es privado en tu cuenta. Sin red, el entrenamiento se guarda en este teléfono.', paused: 'En pausa', waitingGps: 'Esperando señal GPS', recording: 'Grabando', onPhone: 'Guardado en el teléfono', activeTime: 'TIEMPO ACTIVO', avgSpeed: 'Velocidad media', environment: 'Entorno', indoor: 'Interior', markedLaps: 'Vueltas marcadas', markLap: 'Marcar vuelta', machine: 'Distancia de la máquina', machineInfo: 'Opcional. Introduce el total en kilómetros antes de guardar. Sin ese valor, la distancia queda sin indicar.', machineLabel: 'Distancia de la máquina en kilómetros', example: 'Ej.: 5,2', wait: 'Espera…', pause: 'Pausar', starting: 'Empezando…', gettingGps: 'Buscando señal GPS…', start: 'Empezar' },
  fr: { needsSettings: /localisation|Réglages/i, loadFailed: 'Impossible de charger le parcours. L’enregistrement est toujours sauvegardé.', failed: 'Impossible de terminer. Réessaie.', saveTitle: 'Enregistrer l’activité ?', saveBody: 'Le parcours et les mesures vont dans ton historique.', keep: 'Continuer', save: 'Enregistrer', back: 'Revenir au résumé de l’activité', lessMetrics: 'Masquer les mesures supplémentaires', moreMetrics: 'Voir plus de mesures', openSettings: 'Ouvrir les Réglages →', time: 'Temps', avgPace: 'Allure moyenne', distance: 'Distance', currentPace: 'Allure actuelle', gain: 'Dénivelé positif', lap: (n: number) => `Tour ${n}`, resume: 'Reprendre', pauseNoun: 'Pause', markLapN: (n: number) => `Marquer le tour ${n}`, finish: 'Terminer et enregistrer', startActivity: 'Démarrer une activité', how: 'Comment sors-tu aujourd’hui ?', outdoor: 'Extérieur', indoorBike: 'Vélo d’intérieur', treadmill: 'Tapis', noGps: 'Ton entraînement, sans GPS.', byGps: 'Ton parcours, avec le GPS du téléphone.', indoorInfo: 'Le chrono continue quand tu verrouilles l’écran. À la fin, tu peux indiquer la distance affichée par la machine.', outdoorInfo: 'La distance, l’allure et le temps sont enregistrés même écran verrouillé.', privacy: 'Le parcours reste privé sur ton compte. Sans réseau, l’entraînement est enregistré sur ce téléphone.', paused: 'En pause', waitingGps: 'En attente du signal GPS', recording: 'Enregistrement', onPhone: 'Enregistré sur le téléphone', activeTime: 'TEMPS ACTIF', avgSpeed: 'Vitesse moyenne', environment: 'Environnement', indoor: 'Intérieur', markedLaps: 'Tours marqués', markLap: 'Marquer un tour', machine: 'Distance de la machine', machineInfo: 'Facultatif. Saisis le total en kilomètres avant d’enregistrer. Sans cette valeur, la distance reste vide.', machineLabel: 'Distance de la machine en kilomètres', example: 'Ex. : 5,2', wait: 'Patiente…', pause: 'Pause', starting: 'Démarrage…', gettingGps: 'Recherche du signal GPS…', start: 'Démarrer' },
  de: { needsSettings: /Standort|Einstellungen/i, loadFailed: 'Die Strecke konnte nicht geladen werden. Die Aufzeichnung bleibt gespeichert.', failed: 'Das hat nicht geklappt. Versuch es noch einmal.', saveTitle: 'Aktivität speichern?', saveBody: 'Strecke und Messwerte kommen in deinen Verlauf.', keep: 'Weiter trainieren', save: 'Speichern', back: 'Zurück zur Aktivitätsübersicht', lessMetrics: 'Zusätzliche Werte ausblenden', moreMetrics: 'Mehr Werte anzeigen', openSettings: 'Einstellungen öffnen →', time: 'Zeit', avgPace: 'Ø Pace', distance: 'Distanz', currentPace: 'Aktuelle Pace', gain: 'Anstieg', lap: (n: number) => `Runde ${n}`, resume: 'Fortsetzen', pauseNoun: 'Pause', markLapN: (n: number) => `Runde ${n} markieren`, finish: 'Beenden und speichern', startActivity: 'Aktivität starten', how: 'Wie bist du heute unterwegs?', outdoor: 'Draußen', indoorBike: 'Indoor-Bike', treadmill: 'Laufband', noGps: 'Dein Training, ohne GPS.', byGps: 'Deine Strecke, per GPS des Handys.', indoorInfo: 'Die Stoppuhr läuft weiter, wenn du den Bildschirm sperrst. Am Ende kannst du die Distanz vom Gerät eintragen.', outdoorInfo: 'Distanz, Pace und Zeit werden auch bei gesperrtem Bildschirm aufgezeichnet.', privacy: 'Die Strecke bleibt privat in deinem Konto. Ohne Netz wird das Training auf diesem Handy gespeichert.', paused: 'Pausiert', waitingGps: 'Warten auf GPS-Signal', recording: 'Aufzeichnung läuft', onPhone: 'Auf dem Handy gespeichert', activeTime: 'AKTIVE ZEIT', avgSpeed: 'Ø Geschwindigkeit', environment: 'Umgebung', indoor: 'Indoor', markedLaps: 'Markierte Runden', markLap: 'Runde markieren', machine: 'Distanz am Gerät', machineInfo: 'Optional. Trag vor dem Speichern die Gesamtstrecke in Kilometern ein. Ohne diesen Wert bleibt die Distanz offen.', machineLabel: 'Distanz am Gerät in Kilometern', example: 'z. B. 5,2', wait: 'Bitte warten…', pause: 'Pausieren', starting: 'Wird gestartet…', gettingGps: 'GPS-Signal wird gesucht…', start: 'Starten' },
  it: { needsSettings: /posizione|Impostazioni/i, loadFailed: 'Impossibile caricare il percorso. La registrazione resta salvata.', failed: 'Impossibile completare. Riprova.', saveTitle: 'Salvare l’attività?', saveBody: 'Percorso e metriche finiscono nella tua cronologia.', keep: 'Continua allenamento', save: 'Salva', back: 'Torna al riepilogo dell’attività', lessMetrics: 'Nascondi le metriche aggiuntive', moreMetrics: 'Mostra altre metriche', openSettings: 'Apri Impostazioni →', time: 'Tempo', avgPace: 'Passo medio', distance: 'Distanza', currentPace: 'Passo attuale', gain: 'Dislivello positivo', lap: (n: number) => `Giro ${n}`, resume: 'Riprendi', pauseNoun: 'Pausa', markLapN: (n: number) => `Segna il giro ${n}`, finish: 'Termina e salva', startActivity: 'Inizia attività', how: 'Come esci oggi?', outdoor: 'All’aperto', indoorBike: 'Cyclette', treadmill: 'Tapis roulant', noGps: 'Il tuo allenamento, senza GPS.', byGps: 'Il tuo percorso, con il GPS del telefono.', indoorInfo: 'Il cronometro continua quando blocchi lo schermo. Alla fine puoi indicare la distanza mostrata dalla macchina.', outdoorInfo: 'Distanza, passo e tempo vengono registrati anche a schermo bloccato.', privacy: 'Il percorso resta privato nel tuo account. Senza rete, l’allenamento viene salvato su questo telefono.', paused: 'In pausa', waitingGps: 'In attesa del segnale GPS', recording: 'Registrazione in corso', onPhone: 'Salvato sul telefono', activeTime: 'TEMPO ATTIVO', avgSpeed: 'Velocità media', environment: 'Ambiente', indoor: 'Indoor', markedLaps: 'Giri segnati', markLap: 'Segna giro', machine: 'Distanza della macchina', machineInfo: 'Facoltativo. Inserisci il totale in chilometri prima di salvare. Senza questo valore, la distanza resta vuota.', machineLabel: 'Distanza della macchina in chilometri', example: 'Es.: 5,2', wait: 'Attendi…', pause: 'Metti in pausa', starting: 'Avvio…', gettingGps: 'Ricerca del segnale GPS…', start: 'Inizia' },
});

export default function RecordActivity() {
  const theme = useAppTheme();
  const styles = useAppThemeStyles(baseStyles);
  const shared = useAppThemeStyles(sharedBase);
  const { session } = useAuth();
  const owner = session?.user.id;
  const currentOwner = useRef(owner);
  useEffect(() => { currentOwner.current = owner; }, [owner]);
  const data = useActivities();
  const active = data.activities.find(a => a.status !== 'completed');
  const [environment, setEnvironment] = useState<'outdoor' | 'indoor'>('outdoor');
  const [indoorDistance, setIndoorDistance] = useState('');
  const [sport, setSport] = useState<Sport>('run');
  const [busy, setBusy] = useState(false);
  const lock = useRef(false);
  const [error, setError] = useState('');
  const [now, setNow] = useState(() => Date.now());
  const [expandedMetrics, setExpandedMetrics] = useState(false);
  const [points, setPoints] = useState<TrackPoint[]>([]);
  const activeId = active?.id;
  const pointCount = active?.pointCount;
  const track = useRef<{ id: string; points: TrackPoint[] } | null>(null);
  useEffect(() => { const timer = setInterval(() => setNow(Date.now()), 1000); return () => clearInterval(timer); }, []);
  useEffect(() => {
    let alive = true;
    // Runs on every new GPS point and reads only those not loaded yet.
    if (activeId && owner) void extendTrack(activeId, owner, track.current?.id === activeId ? track.current.points : []).then(result => {
      if (!alive) return;
      track.current = { id: activeId, points: result };
      setPoints(result);
      setError(current => current === s.loadFailed ? '' : current);
    }).catch(() => { if (alive) setError(s.loadFailed); });
    return () => { alive = false; };
  }, [activeId, owner, pointCount]);
  async function action(work: () => Promise<unknown>) {
    if (lock.current) return;
    lock.current = true; setBusy(true); setError('');
    try { await work(); }
    catch (cause) { setError(userMessage(cause, s.failed)); }
    finally { await data.refresh(); setBusy(false); lock.current = false; }
  }
  function begin() {
    if (!owner) return;
    void action(async () => { await startActivity(owner, sport, () => currentOwner.current === owner, environment); });
  }
  function finish() {
    if (!active || !owner) return;
    Alert.alert(s.saveTitle, s.saveBody, [{ text: s.keep, style: 'cancel' }, { text: s.save, onPress: () => void action(async () => { await finishActivity(active.id, owner, indoorDistance.trim() ? Number(indoorDistance.replace(',', '.')) : null); await data.refresh(); void data.sync(); router.replace({ pathname: '/activity/[id]', params: { id: active.id } }); }) }]);
  }
  function toggleMetrics() {
    LayoutAnimation.configureNext({
      duration: 280,
      create: { type: LayoutAnimation.Types.easeInEaseOut, property: LayoutAnimation.Properties.opacity },
      update: { type: LayoutAnimation.Types.easeInEaseOut },
      delete: { type: LayoutAnimation.Types.easeInEaseOut, property: LayoutAnimation.Properties.opacity },
    });
    setExpandedMetrics(value => !value);
  }
  const elapsed = active ? elapsedMs(active, now) : 0;
  const speed = active?.status === 'recording' ? currentSpeed(points, now) : null;
  const lapRows = active ? manualLaps(active.laps ?? [], elapsed, active.distanceM) : [];
  const currentLap = lapRows.at(-1);
  const stale = active?.environment !== 'indoor' && active?.status === 'recording' && active.lastPoint && now - active.lastPoint.timestamp > 45000;
  if (active && active.environment !== 'indoor') return <View style={styles.liveRoot}>
    <RouteMap points={points} live fullScreen expandable={false} fullScreenControlsBottom={expandedMetrics ? 405 : 315} />
    <SafeAreaView style={styles.liveOverlay} edges={['top']} pointerEvents="box-none">
      <View style={styles.liveTop}>
        <Pressable accessibilityRole="button" accessibilityLabel={s.back} onPress={() => goBack()} style={({ pressed }) => [styles.liveBack, pressed && styles.livePressed]}>
          <Ionicons name="chevron-down-outline" size={23} color={theme.text} />
        </Pressable>
        <View style={styles.liveStatus} pointerEvents="none">
          <Text style={styles.liveSport}>{stale ? s.waitingGps : SPORTS[active.sport].label}</Text>
        </View>
      </View>

      <View style={styles.liveSpacer} pointerEvents="none" />

      <View style={styles.liveSheet}>
        <Pressable accessibilityRole="button" accessibilityLabel={expandedMetrics ? s.lessMetrics : s.moreMetrics} accessibilityState={{ expanded: expandedMetrics }} onPress={toggleMetrics} style={({ pressed }) => [styles.liveExpand, pressed && styles.livePressed]}>
          <View style={styles.liveHandle} />
          <Ionicons name={expandedMetrics ? 'chevron-down-outline' : 'chevron-up-outline'} size={18} color={theme.secondaryText} style={styles.liveExpandIcon} />
        </Pressable>
        {!!error && <View style={styles.liveError}><Text style={shared.error}>{error}</Text>{s.needsSettings.test(error) && <Pressable accessibilityRole="button" onPress={() => void openLocationSettings()} style={styles.settingsButton}><Text style={styles.label}>{s.openSettings}</Text></Pressable>}</View>}
        <View style={styles.liveMetrics}>
          <LiveMetric label={s.time} value={duration(elapsed)} />
          <LiveMetric label={s.avgPace} value={active.distanceKnown === false ? '—' : pace(elapsed, active.distanceM)} unit="/km" />
          <LiveMetric label={s.distance} value={active.distanceKnown === false ? '—' : kilometres(active.distanceM)} unit="km" />
        </View>
        {expandedMetrics && <View style={styles.liveMetrics}>
          <LiveMetric label={s.currentPace} value={active.distanceKnown === false || speed === null || speed <= 0 ? '—' : pace(3600000, speed * 1000)} unit="/km" />
          <LiveMetric label={s.gain} value={`${Math.round(active.ascentM)}`} unit="m" />
          <LiveMetric label={s.lap(currentLap?.number ?? 1)} value={duration(currentLap?.timeMs ?? 0)} />
        </View>}
        <View style={styles.liveActions}>
          <Pressable accessibilityRole="button" disabled={busy} onPress={() => { if (owner) void action(() => active.status === 'paused' ? resumeActivity(active.id, owner) : pauseActivity(active.id, owner)); }} style={({ pressed }) => [styles.livePrimary, busy && styles.liveDisabled, pressed && !busy && styles.livePressed]}>
            {busy ? <ActivityIndicator color={theme.onPrimary} /> : <><Ionicons name={active.status === 'paused' ? 'play' : 'pause'} size={23} color={theme.onPrimary} /><Text style={styles.livePrimaryText}>{active.status === 'paused' ? s.resume : s.pauseNoun}</Text></>}
          </Pressable>
          <Pressable accessibilityRole="button" accessibilityLabel={s.markLapN(currentLap?.number ?? 1)} disabled={busy || active.status !== 'recording'} onPress={() => { if (owner) void action(() => markLap(active.id, owner)); }} style={({ pressed }) => [styles.liveLap, (busy || active.status !== 'recording') && styles.liveDisabled, pressed && !busy && active.status === 'recording' && styles.livePressed]}>
            <Ionicons name="flag-outline" size={21} color={theme.text} />
          </Pressable>
        </View>
        <Pressable accessibilityRole="button" disabled={busy} onPress={finish} style={({ pressed }) => [styles.liveFinish, busy && styles.liveDisabled, pressed && !busy && styles.livePressed]}>
          <Text style={styles.finishText}>{s.finish}</Text>
        </Pressable>
      </View>
    </SafeAreaView>
  </View>;
  return <SafeAreaView style={shared.root} edges={['top', 'bottom']}>
    <ActivityHeader title={active ? SPORTS[active.sport].label : s.startActivity} back />
    <ScrollView keyboardShouldPersistTaps="handled" automaticallyAdjustKeyboardInsets contentContainerStyle={shared.content} showsVerticalScrollIndicator={false}>
      {!active ? <>
        <Text style={shared.section}>{s.how}</Text>
        <View style={styles.sports}>{(Object.keys(SPORTS) as Sport[]).map(id => <Pressable key={id} accessibilityRole="button" accessibilityState={{ selected: sport === id }} onPress={() => setSport(id)} style={[styles.sport, sport === id && styles.sportSelected]}><Ionicons name={SPORTS[id].icon} size={28} color={sport === id ? theme.onPrimary : theme.text} /><Text style={[styles.sportLabel, sport === id && styles.selectedText]}>{SPORTS[id].label}</Text></Pressable>)}</View>
        <View style={styles.sports}>{(['outdoor','indoor'] as const).map(mode => <Pressable key={mode} accessibilityRole="button" accessibilityState={{ selected: environment === mode }} onPress={() => setEnvironment(mode)} style={[styles.environment, environment === mode && styles.sportSelected]}><Ionicons name={mode === 'outdoor' ? 'sunny-outline' : 'home-outline'} size={20} color={environment === mode ? theme.onPrimary : theme.text} /><Text style={[styles.sportLabel, environment === mode && styles.selectedText]}>{mode === 'outdoor' ? s.outdoor : sport === 'ride' ? s.indoorBike : s.treadmill}</Text></Pressable>)}</View>
        <View style={shared.card}>
          <View style={shared.row}><Ionicons name="navigate-outline" size={21} color={theme.text} /><View style={styles.copy}><Text style={styles.label}>{environment === 'indoor' ? s.noGps : s.byGps}</Text><Text style={shared.secondary}>{environment === 'indoor' ? s.indoorInfo : s.outdoorInfo}</Text></View></View>
          <View style={styles.separator} />
          <View style={shared.row}><Ionicons name="lock-closed-outline" size={19} color={theme.secondaryText} /><Text style={[shared.secondary, styles.copy]}>{s.privacy}</Text></View>
        </View>
        {busy && <ActivityIndicator color={theme.text} />}
      </> : <>
        <View style={styles.stateRow}><View style={[styles.dot, active.status === 'paused' && styles.pausedDot]} /><Text style={styles.state}>{active.status === 'paused' ? s.paused : s.recording}</Text><Text style={styles.local}>{s.onPhone}</Text></View>
        <View style={styles.timerCard}><Text style={styles.timerLabel}>{s.activeTime}</Text><Text style={styles.timer}>{duration(elapsed)}</Text><Text style={styles.distance}>{active.distanceKnown === false ? '—' : kilometres(active.distanceM)}<Text style={styles.unit}> km</Text></Text></View>
        <View style={shared.card}><View style={shared.row}><Metric label={active.sport === 'ride' ? s.avgSpeed : s.avgPace} value={active.distanceKnown === false ? '—' : active.sport === 'ride' ? averageSpeed(active, now).toLocaleString(locale, { maximumFractionDigits: 1 }) : pace(elapsed, active.distanceM)} unit={active.sport === 'ride' ? 'km/h' : '/km'} /><Metric label={s.environment} value={s.indoor} /></View></View>
        <View style={shared.card}><View style={shared.row}><Metric label={s.markedLaps} value={`${active.laps?.length ?? 0}`} /><Metric label={s.lap(currentLap?.number ?? 1)} value={duration(currentLap?.timeMs ?? 0)} /></View>
          <Pressable accessibilityRole="button" disabled={busy || active.status !== 'recording'} accessibilityLabel={s.markLap} onPress={() => { if (owner) void action(() => markLap(active.id, owner)); }} style={[styles.finish, active.status !== 'recording' && { opacity: 0.4 }]}><Ionicons name="flag-outline" size={18} color={theme.text} /><Text style={styles.finishText}>{s.markLap}</Text></Pressable>
        </View>
        <View style={shared.card}><Text style={shared.section}>{s.machine}</Text><Text style={shared.secondary}>{s.machineInfo}</Text><TextInput accessibilityLabel={s.machineLabel} value={indoorDistance} onChangeText={setIndoorDistance} keyboardType="decimal-pad" style={shared.input} placeholder={s.example} placeholderTextColor={theme.placeholder} maxLength={7} /></View>
      </>}
      {!!error && <View style={styles.errorBox}><Text style={shared.error}>{error}</Text>{s.needsSettings.test(error) && <Pressable accessibilityRole="button" onPress={() => void openLocationSettings()} style={styles.settingsButton}><Text style={styles.label}>{s.openSettings}</Text></Pressable>}</View>}
    </ScrollView>
    <View style={styles.footer}>{active ? <>
        <PrimaryAction label={busy ? s.wait : active.status === 'paused' ? s.resume : s.pause} disabled={busy} icon={active.status === 'paused' ? 'play-outline' : 'pause-outline'} onPress={() => { if (owner) void action(() => active.status === 'paused' ? resumeActivity(active.id, owner) : pauseActivity(active.id, owner)); }} />
        <Pressable accessibilityRole="button" disabled={busy} onPress={finish} style={styles.finish}><Text style={styles.finishText}>{s.finish}</Text></Pressable>
    </> : <PrimaryAction label={busy ? environment === 'indoor' ? s.starting : s.gettingGps : s.start} disabled={busy || data.loading} icon="play-outline" onPress={begin} />}</View>
  </SafeAreaView>;
}
function LiveMetric({ label, value, unit }: { label: string; value: string; unit?: string }) {
  const styles = useAppThemeStyles(baseStyles);
  return <View style={styles.liveMetric}>
    <Text style={styles.liveMetricLabel}>{label}</Text>
    <Text numberOfLines={1} adjustsFontSizeToFit style={styles.liveMetricValue}>{value}{unit && <Text style={styles.liveMetricUnit}> {unit}</Text>}</Text>
  </View>;
}
const baseStyles = StyleSheet.create({
  environment: { flex: 1, minHeight: 48, borderRadius: 999, flexDirection: 'row', gap: 8, ...softButton, alignItems: 'center', justifyContent: 'center' },
  footer: { paddingHorizontal: 20, paddingTop: 12, paddingBottom: 12, gap: 10, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: theme.subtleBorder, backgroundColor: theme.background },
  liveRoot: { flex: 1, backgroundColor: '#F1F3F5' }, liveOverlay: { flex: 1, justifyContent: 'space-between', backgroundColor: 'transparent' }, liveTop: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 16, paddingTop: 8 }, liveBack: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center', backgroundColor: theme.surface, boxShadow: '0 2px 10px rgba(0,0,0,0.14)' }, liveStatus: { minHeight: 44, justifyContent: 'center', paddingHorizontal: 16, borderRadius: 22, backgroundColor: theme.surface, boxShadow: '0 2px 10px rgba(0,0,0,0.14)' }, liveSport: { color: theme.text, fontSize: 13, fontWeight: '600' }, liveSpacer: { flex: 1 }, liveSheet: { paddingHorizontal: 18, paddingTop: 4, paddingBottom: 28, gap: 13, borderTopLeftRadius: 28, borderTopRightRadius: 28, backgroundColor: theme.surface, boxShadow: '0 -3px 16px rgba(0,0,0,0.10)' }, liveExpand: { minHeight: 34, alignItems: 'center', justifyContent: 'center' }, liveHandle: { width: 36, height: 4, borderRadius: 2, backgroundColor: theme.border }, liveExpandIcon: { position: 'absolute', right: 4 }, liveMetrics: { flexDirection: 'row', gap: 8, paddingTop: 2, paddingBottom: 3 }, liveMetric: { flex: 1, minWidth: 0, gap: 6 }, liveMetricLabel: { color: theme.secondaryText, fontSize: 11, fontWeight: '500' }, liveMetricValue: { color: theme.text, fontSize: 23, fontWeight: '600', letterSpacing: -0.7, fontVariant: ['tabular-nums'] }, liveMetricUnit: { color: theme.secondaryText, fontSize: 11, fontWeight: '400', letterSpacing: 0 }, liveActions: { flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: 12 }, livePrimary: { flex: 1, minHeight: 58, borderRadius: 999, backgroundColor: theme.primary, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 10 }, livePrimaryText: { color: theme.onPrimary, fontSize: 16, fontWeight: '600' }, liveLap: { width: 58, height: 58, borderRadius: 29, ...softButton, alignItems: 'center', justifyContent: 'center' }, liveFinish: { minHeight: 58, ...softButton, borderRadius: 999, flexDirection: 'row', gap: 12, alignItems: 'center', justifyContent: 'center', backgroundColor: theme.surface }, liveDisabled: { opacity: 0.45 }, livePressed: { opacity: 0.72 }, liveError: { gap: 6 },
  sports: { flexDirection: 'row', gap: 10 }, sport: { flex: 1, minHeight: 100, borderRadius: 22, ...softButton, alignItems: 'center', justifyContent: 'center', gap: 12 }, sportSelected: { backgroundColor: theme.primary, ...softPrimary }, sportLabel: { color: theme.text, fontSize: 12, fontWeight: '500' }, selectedText: { color: theme.onPrimary }, copy: { flex: 1, gap: 7 }, label: { color: theme.text, fontSize: 14, fontWeight: '500', lineHeight: 20 }, separator: { height: 1, backgroundColor: theme.subtleBorder },
  stateRow: { flexDirection: 'row', gap: 7, alignItems: 'center' }, dot: { width: 5, height: 5, borderRadius: 3, backgroundColor: '#3E6B2E' }, pausedDot: { backgroundColor: theme.secondaryText }, state: { color: theme.text, fontSize: 12, fontWeight: '500' }, local: { flex: 1, textAlign: 'right', color: theme.secondaryText, fontSize: 10 },
  timerCard: { alignItems: 'center', gap: 6, paddingVertical: 10 }, timerLabel: { color: theme.secondaryText, fontSize: 9, letterSpacing: 1.5 }, timer: { color: theme.text, fontSize: 57, fontWeight: '500', letterSpacing: -2, fontVariant: ['tabular-nums'] }, distance: { fontSize: 27, color: theme.text, letterSpacing: -1 }, unit: { color: theme.secondaryText, fontSize: 17 },
  finish: { minHeight: 50, ...softButton, borderRadius: 999, flexDirection: 'row', gap: 12, alignItems: 'center', justifyContent: 'center' }, finishText: { color: theme.text, fontSize: 14, fontWeight: '500' }, errorBox: { gap: 10 }, settingsButton: { minHeight: 44, justifyContent: 'center' },
});
