import { withIndoorDistance, type Activity } from '@/features/activity/model';
import { NumberField } from '@/components/wellness/ui';
import { useState } from 'react';
import { KeyboardAvoidingView, Pressable, ScrollView, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useLocalSearchParams } from 'expo-router';
import { goBack } from '@/lib/go-back';
import { useAuth } from '@/features/auth/provider';
import { useActivities } from '@/features/activity/provider';
import { updateActivity } from '@/features/activity/store';
import { ActivityHeader, PrimaryAction, activityStyles as activityStylesBase } from '@/components/activity/ui';
import { useAppTheme, useAppThemeStyles } from '@/theme/app-theme';
import { userMessage } from '@/lib/user-message';
import { strings } from '@/i18n';

const s = strings({
  pt: { title: 'Editar atividade', loading: 'A carregar…', notFound: 'Atividade não encontrada.', nameIt: 'Dá um nome à tua atividade.', saveFailed: 'Não foi possível guardar as alterações.', name: 'Nome', nameLabel: 'Nome da atividade', machine: 'Distância da máquina · km (opcional)', how: 'Como correu?', note: 'Uma nota para mais tarde.', notes: 'Notas da atividade', effort: 'O esforço que sentiste', scale: 'De 1 (muito fácil) a 10 (máximo).', effortOf: (n: number) => `Esforço ${n} de 10`, saving: 'A guardar…', save: 'Guardar alterações' },
  en: { title: 'Edit activity', loading: 'Loading…', notFound: 'Activity not found.', nameIt: 'Give your activity a name.', saveFailed: 'Could not save the changes.', name: 'Name', nameLabel: 'Activity name', machine: 'Machine distance · km (optional)', how: 'How did it go?', note: 'A note for later.', notes: 'Activity notes', effort: 'How hard it felt', scale: 'From 1 (very easy) to 10 (maximum).', effortOf: (n: number) => `Effort ${n} of 10`, saving: 'Saving…', save: 'Save changes' },
  es: { title: 'Editar actividad', loading: 'Cargando…', notFound: 'Actividad no encontrada.', nameIt: 'Ponle un nombre a tu actividad.', saveFailed: 'No se han podido guardar los cambios.', name: 'Nombre', nameLabel: 'Nombre de la actividad', machine: 'Distancia de la máquina · km (opcional)', how: '¿Qué tal ha ido?', note: 'Una nota para más tarde.', notes: 'Notas de la actividad', effort: 'El esfuerzo que has sentido', scale: 'De 1 (muy fácil) a 10 (máximo).', effortOf: (n: number) => `Esfuerzo ${n} de 10`, saving: 'Guardando…', save: 'Guardar cambios' },
  fr: { title: 'Modifier l’activité', loading: 'Chargement…', notFound: 'Activité introuvable.', nameIt: 'Donne un nom à ton activité.', saveFailed: 'Impossible d’enregistrer les modifications.', name: 'Nom', nameLabel: 'Nom de l’activité', machine: 'Distance de la machine · km (facultatif)', how: 'Comment ça s’est passé ?', note: 'Une note pour plus tard.', notes: 'Notes sur l’activité', effort: 'L’effort que tu as ressenti', scale: 'De 1 (très facile) à 10 (maximum).', effortOf: (n: number) => `Effort ${n} sur 10`, saving: 'Enregistrement…', save: 'Enregistrer les modifications' },
  de: { title: 'Aktivität bearbeiten', loading: 'Wird geladen…', notFound: 'Aktivität nicht gefunden.', nameIt: 'Gib deiner Aktivität einen Namen.', saveFailed: 'Die Änderungen konnten nicht gespeichert werden.', name: 'Name', nameLabel: 'Name der Aktivität', machine: 'Distanz am Gerät · km (optional)', how: 'Wie lief es?', note: 'Eine Notiz für später.', notes: 'Notizen zur Aktivität', effort: 'Deine gefühlte Anstrengung', scale: 'Von 1 (sehr leicht) bis 10 (maximal).', effortOf: (n: number) => `Anstrengung ${n} von 10`, saving: 'Wird gespeichert…', save: 'Änderungen speichern' },
  it: { title: 'Modifica attività', loading: 'Caricamento…', notFound: 'Attività non trovata.', nameIt: 'Dai un nome alla tua attività.', saveFailed: 'Impossibile salvare le modifiche.', name: 'Nome', nameLabel: 'Nome dell’attività', machine: 'Distanza della macchina · km (facoltativo)', how: 'Com’è andata?', note: 'Una nota per dopo.', notes: 'Note sull’attività', effort: 'Lo sforzo che hai percepito', scale: 'Da 1 (molto facile) a 10 (massimo).', effortOf: (n: number) => `Sforzo ${n} su 10`, saving: 'Salvataggio…', save: 'Salva modifiche' },
});

export default function EditActivity() {
  const styles = useAppThemeStyles(activityStylesBase);
  const { id } = useLocalSearchParams<{ id: string }>();
  const data = useActivities();
  const activity = data.activities.find(a => a.id === id);
  if (!activity) return <SafeAreaView style={styles.root} edges={['top','bottom']}><ActivityHeader title={s.title} back /><Text style={[styles.secondary, { padding: 20 }]}>{data.loading ? s.loading : s.notFound}</Text></SafeAreaView>;
  return <EditActivityForm key={activity.id} activity={activity} />;
}
function EditActivityForm({ activity }: { activity: Activity }) {
  const theme = useAppTheme();
  const styles = useAppThemeStyles(activityStylesBase);
  const id = activity.id;
  const { session } = useAuth();
  const data = useActivities();
  const [title, setTitle] = useState(activity.title);
  const [notes, setNotes] = useState(activity.notes);
  const [effort, setEffort] = useState<number | null>(activity.effort);
  const [indoorKm, setIndoorKm] = useState<number | null>(activity.distanceKnown === false ? null : activity.distanceM / 1000);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  async function save() {
    if (!session || busy) return;
    if (!title.trim()) { setError(s.nameIt); return; }
    setBusy(true); setError('');
    try { await updateActivity(id, session.user.id, a => ({ ...(a.environment === 'indoor' ? withIndoorDistance(a, indoorKm) : a), title: title.trim(), notes: notes.trim(), effort, updatedAt: Date.now() })); await data.refresh(); void data.sync(); goBack(); }
    catch (e) { setError(userMessage(e, s.saveFailed)); setBusy(false); }
  }
  return <SafeAreaView style={styles.root} edges={['top','bottom']}><ActivityHeader title={s.title} back /><KeyboardAvoidingView style={{ flex: 1 }} behavior="padding"><ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={styles.content}>
    <View><Text style={styles.label}>{s.name}</Text><TextInput style={styles.input} value={title} onChangeText={setTitle} maxLength={100} accessibilityLabel={s.nameLabel} /></View>
    {activity.environment === 'indoor' && <NumberField label={s.machine} value={indoorKm} onChange={setIndoorKm} />}
    <View><Text style={styles.label}>{s.how}</Text><TextInput style={[styles.input, { minHeight: 120 }]} multiline value={notes} onChangeText={setNotes} maxLength={2000} placeholder={s.note} placeholderTextColor={theme.placeholder} accessibilityLabel={s.notes} /></View>
    <View style={styles.card}><Text style={styles.section}>{s.effort}</Text><Text style={styles.secondary}>{s.scale}</Text><View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>{Array.from({ length: 10 }, (_, i) => i + 1).map(n => <Pressable key={n} accessibilityRole="button" accessibilityLabel={s.effortOf(n)} accessibilityState={{ selected: effort === n }} onPress={() => setEffort(effort === n ? null : n)} style={{ width: 44, height: 44, borderRadius: 22, borderWidth: 1, borderColor: theme.border, backgroundColor: effort === n ? theme.primary : theme.surface, justifyContent: 'center', alignItems: 'center' }}><Text style={{ color: effort === n ? theme.onPrimary : theme.text }}>{n}</Text></Pressable>)}</View></View>
    {!!error && <Text style={styles.error}>{error}</Text>}<PrimaryAction label={busy ? s.saving : s.save} disabled={busy} onPress={() => void save()} icon={null} />
  </ScrollView></KeyboardAvoidingView></SafeAreaView>;
}
