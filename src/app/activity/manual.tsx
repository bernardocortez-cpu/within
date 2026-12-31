import { useEffect, useRef, useState } from 'react';
import { KeyboardAvoidingView, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router } from 'expo-router';
import { randomUUID } from 'expo-crypto';
import { useAuth } from '@/features/auth/provider';
import { useActivities } from '@/features/activity/provider';
import { manualActivity, SPORTS, type Sport } from '@/features/activity/model';
import { insertActivity } from '@/features/activity/store';
import { ActivityHeader, PrimaryAction, activityStyles as activityStylesBase } from '@/components/activity/ui';
import { appTheme as theme, useAppTheme, useAppThemeStyles, softButton, softPrimary } from '@/theme/app-theme';
import { userMessage } from '@/lib/user-message';
import { locale, strings } from '@/i18n';

const txt = strings({
  pt: { format: 'Usa a data DD/MM/AAAA e a hora HH:MM.', invalidDate: 'Indica uma data e hora válidas.', fill: 'Preenche a duração e a distância. Para uma sessão sem distância, indica 0.', manual: (sport: string) => `${sport} manual`, signIn: 'Inicia sessão novamente antes de guardar.', saveFailed: 'Não foi possível guardar esta sessão.', title: 'Registar sessão', how: 'Que atividade fizeste?', outdoor: 'Exterior', indoorBike: 'Bicicleta interior', treadmill: 'Passadeira', name: 'Nome', nameLabel: 'Nome da sessão manual', date: 'Data · DD/MM/AAAA', dateLabel: 'Data da sessão', time: 'Hora · HH:MM', timeLabel: 'Hora da sessão', duration: 'Duração · min', durationLabel: 'Duração em minutos', distance: 'Distância · km', distanceLabel: 'Distância em quilómetros', example: 'Ex.: 5', gain: 'Desnível positivo · m', gainLabel: 'Desnível positivo em metros', notes: 'Notas', notesLabel: 'Notas da sessão manual', saving: 'A guardar…', save: 'Guardar sessão' },
  en: { format: 'Use the date DD/MM/YYYY and the time HH:MM.', invalidDate: 'Enter a valid date and time.', fill: 'Fill in the duration and distance. For a session without distance, enter 0.', manual: (sport: string) => `${sport} (manual)`, signIn: 'Sign in again before saving.', saveFailed: 'Could not save this session.', title: 'Log session', how: 'What activity did you do?', outdoor: 'Outdoor', indoorBike: 'Indoor bike', treadmill: 'Treadmill', name: 'Name', nameLabel: 'Manual session name', date: 'Date · DD/MM/YYYY', dateLabel: 'Session date', time: 'Time · HH:MM', timeLabel: 'Session time', duration: 'Duration · min', durationLabel: 'Duration in minutes', distance: 'Distance · km', distanceLabel: 'Distance in kilometres', example: 'E.g. 5', gain: 'Elevation gain · m', gainLabel: 'Elevation gain in metres', notes: 'Notes', notesLabel: 'Manual session notes', saving: 'Saving…', save: 'Save session' },
  es: { format: 'Usa la fecha DD/MM/AAAA y la hora HH:MM.', invalidDate: 'Indica una fecha y hora válidas.', fill: 'Rellena la duración y la distancia. Para una sesión sin distancia, indica 0.', manual: (sport: string) => `${sport} manual`, signIn: 'Vuelve a iniciar sesión antes de guardar.', saveFailed: 'No se ha podido guardar esta sesión.', title: 'Registrar sesión', how: '¿Qué actividad hiciste?', outdoor: 'Exterior', indoorBike: 'Bicicleta estática', treadmill: 'Cinta', name: 'Nombre', nameLabel: 'Nombre de la sesión manual', date: 'Fecha · DD/MM/AAAA', dateLabel: 'Fecha de la sesión', time: 'Hora · HH:MM', timeLabel: 'Hora de la sesión', duration: 'Duración · min', durationLabel: 'Duración en minutos', distance: 'Distancia · km', distanceLabel: 'Distancia en kilómetros', example: 'Ej.: 5', gain: 'Desnivel positivo · m', gainLabel: 'Desnivel positivo en metros', notes: 'Notas', notesLabel: 'Notas de la sesión manual', saving: 'Guardando…', save: 'Guardar sesión' },
  fr: { format: 'Utilise la date JJ/MM/AAAA et l’heure HH:MM.', invalidDate: 'Indique une date et une heure valides.', fill: 'Remplis la durée et la distance. Pour une séance sans distance, indique 0.', manual: (sport: string) => `${sport} (saisie manuelle)`, signIn: 'Connecte-toi à nouveau avant d’enregistrer.', saveFailed: 'Impossible d’enregistrer cette séance.', title: 'Ajouter une séance', how: 'Quelle activité as-tu faite ?', outdoor: 'Extérieur', indoorBike: 'Vélo d’intérieur', treadmill: 'Tapis', name: 'Nom', nameLabel: 'Nom de la séance manuelle', date: 'Date · JJ/MM/AAAA', dateLabel: 'Date de la séance', time: 'Heure · HH:MM', timeLabel: 'Heure de la séance', duration: 'Durée · min', durationLabel: 'Durée en minutes', distance: 'Distance · km', distanceLabel: 'Distance en kilomètres', example: 'Ex. : 5', gain: 'Dénivelé positif · m', gainLabel: 'Dénivelé positif en mètres', notes: 'Notes', notesLabel: 'Notes de la séance manuelle', saving: 'Enregistrement…', save: 'Enregistrer la séance' },
  de: { format: 'Nutze das Datum TT.MM.JJJJ und die Uhrzeit HH:MM.', invalidDate: 'Gib ein gültiges Datum und eine gültige Uhrzeit an.', fill: 'Gib Dauer und Distanz an. Bei einer Einheit ohne Distanz gib 0 ein.', manual: (sport: string) => `${sport} (manuell)`, signIn: 'Melde dich erneut an, bevor du speicherst.', saveFailed: 'Diese Einheit konnte nicht gespeichert werden.', title: 'Einheit eintragen', how: 'Welche Aktivität hast du gemacht?', outdoor: 'Draußen', indoorBike: 'Indoor-Bike', treadmill: 'Laufband', name: 'Name', nameLabel: 'Name der manuellen Einheit', date: 'Datum · TT.MM.JJJJ', dateLabel: 'Datum der Einheit', time: 'Uhrzeit · HH:MM', timeLabel: 'Uhrzeit der Einheit', duration: 'Dauer · Min.', durationLabel: 'Dauer in Minuten', distance: 'Distanz · km', distanceLabel: 'Distanz in Kilometern', example: 'z. B. 5', gain: 'Anstieg · m', gainLabel: 'Anstieg in Metern', notes: 'Notizen', notesLabel: 'Notizen zur manuellen Einheit', saving: 'Wird gespeichert…', save: 'Einheit speichern' },
  it: { format: 'Usa la data GG/MM/AAAA e l’ora HH:MM.', invalidDate: 'Indica una data e un’ora valide.', fill: 'Compila durata e distanza. Per una sessione senza distanza, indica 0.', manual: (sport: string) => `${sport} (manuale)`, signIn: 'Accedi di nuovo prima di salvare.', saveFailed: 'Impossibile salvare questa sessione.', title: 'Registra sessione', how: 'Che attività hai fatto?', outdoor: 'All’aperto', indoorBike: 'Cyclette', treadmill: 'Tapis roulant', name: 'Nome', nameLabel: 'Nome della sessione manuale', date: 'Data · GG/MM/AAAA', dateLabel: 'Data della sessione', time: 'Ora · HH:MM', timeLabel: 'Ora della sessione', duration: 'Durata · min', durationLabel: 'Durata in minuti', distance: 'Distanza · km', distanceLabel: 'Distanza in chilometri', example: 'Es.: 5', gain: 'Dislivello positivo · m', gainLabel: 'Dislivello positivo in metri', notes: 'Note', notesLabel: 'Note della sessione manuale', saving: 'Salvataggio…', save: 'Salva sessione' },
});

export default function ManualActivity() {
  const theme = useAppTheme();
  const styles = useAppThemeStyles(activityStylesBase);
  const setup = useAppThemeStyles(setupStyles);
  const { session } = useAuth(), data = useActivities();
  const owner = session?.user.id;
  const currentOwner = useRef(owner);
  useEffect(() => { currentOwner.current = owner; }, [owner]);
  const [sport, setSport] = useState<Sport>('run');
  const [environment,setEnvironment]=useState<'outdoor'|'indoor'>('outdoor');
  const [title, setTitle] = useState('');
  const [date, setDate] = useState(() => new Date(Date.now() - 1800000).toLocaleDateString(locale));
  const [time, setTime] = useState(() => new Date(Date.now() - 1800000).toLocaleTimeString(locale, { hour: '2-digit', minute: '2-digit' }));
  const [minutes, setMinutes] = useState('30'), [distance, setDistance] = useState(''), [ascent, setAscent] = useState('0'), [notes, setNotes] = useState('');
  const [busy, setBusy] = useState(false), [error, setError] = useState('');
  const lock = useRef(false);
  async function save() {
    if (!owner || lock.current) return;
    lock.current = true; setBusy(true); setError('');
    try {
      const day = /^(\d{1,2})[/.](\d{1,2})[/.](\d{4})$/.exec(date), clock = /^(\d{1,2}):(\d{2})$/.exec(time);
      if (!day || !clock) throw new Error(txt.format);
      const started = new Date(+day[3], +day[2] - 1, +day[1], +clock[1], +clock[2]);
      if (started.getDate() !== +day[1] || started.getMonth() !== +day[2] - 1 || +clock[1] > 23 || +clock[2] > 59) throw new Error(txt.invalidDate);
      const n = (s: string) => Number(s.replace(',', '.'));
      if (!minutes.trim() || (environment === 'outdoor' && !distance.trim())) throw new Error(txt.fill);
      const a = manualActivity({ id: randomUUID(), owner, sport, title: title.trim() || txt.manual(SPORTS[sport].label), startedAt: +started, environment, distanceKnown: Boolean(distance.trim()), durationMin: n(minutes), distanceKm: distance.trim() ? n(distance) : 0, ascentM: environment === 'indoor' ? 0 : n(ascent), weightKg: data.settings.weight, notes });
      if (currentOwner.current !== owner) throw new Error(txt.signIn);
      await insertActivity(a); await data.refresh(); void data.sync(); router.replace({ pathname: '/activity/[id]', params: { id: a.id } });
    } catch (cause) { setError(userMessage(cause, txt.saveFailed)); }
    finally { lock.current = false; setBusy(false); }
  }
  return <SafeAreaView style={styles.root} edges={['top','bottom']}><ActivityHeader title={txt.title} back /><KeyboardAvoidingView style={{ flex: 1 }} behavior="padding"><ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
    <Text style={styles.section}>{txt.how}</Text>
    <View style={setup.sports}>{(Object.keys(SPORTS) as Sport[]).map(id => <Pressable key={id} accessibilityRole="button" accessibilityState={{ selected: sport === id }} onPress={() => setSport(id)} style={[setup.sport, sport === id && setup.sportSelected]}><Ionicons name={SPORTS[id].icon} size={28} color={sport === id ? theme.onPrimary : theme.text} /><Text style={[setup.sportLabel, sport === id && setup.selectedText]}>{SPORTS[id].label}</Text></Pressable>)}</View>
    <View style={setup.sports}>{(['outdoor','indoor'] as const).map(mode => <Pressable key={mode} accessibilityRole="button" accessibilityState={{ selected: environment === mode }} onPress={() => setEnvironment(mode)} style={[setup.environment, environment === mode && setup.sportSelected]}><Ionicons name={mode === 'outdoor' ? 'sunny-outline' : 'home-outline'} size={20} color={environment === mode ? theme.onPrimary : theme.text} /><Text style={[setup.environmentLabel, environment === mode && setup.selectedText]}>{mode === 'outdoor' ? txt.outdoor : sport === 'ride' ? txt.indoorBike : txt.treadmill}</Text></Pressable>)}</View>
    <View><Text style={styles.label}>{txt.name}</Text><TextInput accessibilityLabel={txt.nameLabel} style={styles.input} value={title} onChangeText={setTitle} maxLength={100} placeholder={SPORTS[sport].label} placeholderTextColor={theme.placeholder} /></View>
    <View style={styles.row}><View style={{ flex: 1 }}><Text style={styles.label}>{txt.date}</Text><TextInput accessibilityLabel={txt.dateLabel} style={styles.input} value={date} onChangeText={setDate} maxLength={10} keyboardType="numbers-and-punctuation" /></View><View style={{ flex: 1 }}><Text style={styles.label}>{txt.time}</Text><TextInput accessibilityLabel={txt.timeLabel} style={styles.input} value={time} onChangeText={setTime} maxLength={5} keyboardType="numbers-and-punctuation" /></View></View>
    <View style={styles.row}><View style={{ flex: 1 }}><Text style={styles.label}>{txt.duration}</Text><TextInput accessibilityLabel={txt.durationLabel} style={styles.input} value={minutes} onChangeText={setMinutes} keyboardType="decimal-pad" maxLength={7} /></View><View style={{ flex: 1 }}><Text style={styles.label}>{txt.distance}</Text><TextInput accessibilityLabel={txt.distanceLabel} style={styles.input} value={distance} onChangeText={setDistance} keyboardType="decimal-pad" maxLength={7} placeholder={txt.example} placeholderTextColor={theme.placeholder} /></View></View>
    {environment==='outdoor'&&<View><Text style={styles.label}>{txt.gain}</Text><TextInput accessibilityLabel={txt.gainLabel} style={styles.input} value={ascent} onChangeText={setAscent} keyboardType="decimal-pad" maxLength={6} /></View>}
    <View><Text style={styles.label}>{txt.notes}</Text><TextInput accessibilityLabel={txt.notesLabel} style={[styles.input, { minHeight: 90 }]} multiline value={notes} onChangeText={setNotes} maxLength={2000} /></View>
    {!!error && <Text style={styles.error}>{error}</Text>}
    <PrimaryAction label={busy ? txt.saving : txt.save} disabled={busy} onPress={() => void save()} icon={null} />
  </ScrollView></KeyboardAvoidingView></SafeAreaView>;
}
const setupStyles = StyleSheet.create({
  sports: { flexDirection: 'row', gap: 10 },
  sport: { flex: 1, minHeight: 100, borderRadius: 22, ...softButton, alignItems: 'center', justifyContent: 'center', gap: 12 },
  environment: { flex: 1, minHeight: 48, borderRadius: 999, flexDirection: 'row', gap: 8, ...softButton, alignItems: 'center', justifyContent: 'center' },
  sportSelected: { backgroundColor: theme.primary, ...softPrimary },
  sportLabel: { color: theme.text, fontSize: 12, fontWeight: '500' },
  environmentLabel: { color: theme.text, fontSize: 12, fontWeight: '500' },
  selectedText: { color: theme.onPrimary },
});
