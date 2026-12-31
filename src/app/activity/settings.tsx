import { useState } from 'react';
import Ionicons from '@expo/vector-icons/Ionicons';
import { StyleSheet, Text, View } from 'react-native';
import { goBack } from '@/lib/go-back';
import { useAuth } from '@/features/auth/provider';
import { useActivities } from '@/features/activity/provider';
import { saveSettings } from '@/features/activity/store';
import { calories, elapsedMs, periodBounds } from '@/features/activity/model';
import { Ring } from '@/components/activity/cardio-chart';
import { GoalSlider } from '@/components/goal-slider';
import { PrimaryAction, activityStyles as activityStylesBase } from '@/components/activity/ui';
import { WellnessScreen } from '@/components/wellness/ui';
import { appTheme as theme, useAppTheme, useAppThemeStyles } from '@/theme/app-theme';
import { userMessage } from '@/lib/user-message';
import { strings } from '@/i18n';

const s = strings({
  pt: { failed: 'Não foi possível guardar.', title: 'O teu objetivo', saving: 'A guardar…', save: 'Guardar', monthly: 'Objetivos mensais', close: 'Fecha os teus anéis todos os meses.', distance: 'Distância', time: 'Tempo', energy: 'Energia' },
  en: { failed: 'Could not save.', title: 'Your goal', saving: 'Saving…', save: 'Save', monthly: 'Monthly goals', close: 'Close your rings every month.', distance: 'Distance', time: 'Time', energy: 'Energy' },
  es: { failed: 'No se ha podido guardar.', title: 'Tu objetivo', saving: 'Guardando…', save: 'Guardar', monthly: 'Objetivos mensuales', close: 'Cierra tus anillos cada mes.', distance: 'Distancia', time: 'Tiempo', energy: 'Energía' },
  fr: { failed: 'Impossible d’enregistrer.', title: 'Ton objectif', saving: 'Enregistrement…', save: 'Enregistrer', monthly: 'Objectifs mensuels', close: 'Ferme tes anneaux chaque mois.', distance: 'Distance', time: 'Temps', energy: 'Énergie' },
  de: { failed: 'Speichern nicht möglich.', title: 'Dein Ziel', saving: 'Wird gespeichert…', save: 'Speichern', monthly: 'Monatsziele', close: 'Schließe jeden Monat deine Ringe.', distance: 'Distanz', time: 'Zeit', energy: 'Energie' },
  it: { failed: 'Impossibile salvare.', title: 'Il tuo obiettivo', saving: 'Salvataggio…', save: 'Salva', monthly: 'Obiettivi mensili', close: 'Chiudi i tuoi anelli ogni mese.', distance: 'Distanza', time: 'Tempo', energy: 'Energia' },
});

const COLORS = { distance: '#FF4D6D', time: '#FFB020', energy: '#7B61FF' };
export default function ActivitySettings() {
  const t = useAppTheme();
  const styles = useAppThemeStyles(activityStylesBase);
  const pageStyles = useAppThemeStyles(baseStyles);
  const { session } = useAuth();
  const data = useActivities();
  const [goal, setGoal] = useState<number | null>(data.settings.goal);
  const [goalTime, setGoalTime] = useState<number | null>(data.settings.goalTimeH);
  const [goalEnergy, setGoalEnergy] = useState<number | null>(data.settings.goalEnergyKcal);
  const [dragging, setDragging] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [now] = useState(() => new Date());

  const month = periodBounds('month', now);
  const done = data.activities.filter(a => a.status === 'completed' && !a.deletedAt && a.startedAt >= month.start && a.startedAt < month.end);
  const monthKm = done.reduce((sum, a) => sum + a.distanceM, 0) / 1000;
  const monthHours = done.reduce((sum, a) => sum + elapsedMs(a), 0) / 3_600_000;
  const monthKcal = done.reduce((sum, a) => sum + calories(a), 0);
  const fractions = [goal ? monthKm / goal : 0, goalTime ? monthHours / goalTime : 0, goalEnergy ? monthKcal / goalEnergy : 0];
  const anyProgress = fractions.some(f => f > 0);
  const preview = anyProgress ? fractions : [goal ? 0.6 : 0, goalTime ? 0.6 : 0, goalEnergy ? 0.6 : 0];

  async function save() {
    if (!session || busy) return;
    setBusy(true); setError('');
    try {
      await saveSettings(session.user.id, goal, data.settings.weight, goalTime, goalEnergy);
      await data.refresh(); void data.sync(); goBack();
    } catch (cause) { setError(userMessage(cause, s.failed)); }
    finally { setBusy(false); }
  }

  const SIZE = 176, STEP = 15;
  const rings = [{ f: preview[0], c: COLORS.distance }, { f: preview[1], c: COLORS.time }, { f: preview[2], c: COLORS.energy }];
  return <WellnessScreen title={s.title} scrollEnabled={!dragging} footer={<PrimaryAction label={busy ? s.saving : s.save} disabled={busy} onPress={() => void save()} icon={null} />}>
    <View style={pageStyles.heading}><Ionicons name="flag-outline" size={18} color={t.secondaryText} /><Text style={pageStyles.sectionLabel}>{s.monthly}</Text></View>
    <Text style={pageStyles.title}>{s.close}</Text>

    <View style={[pageStyles.preview, { width: SIZE, height: SIZE }]}>
      {rings.map((ring, i) => <View key={i} style={{ position: 'absolute', left: i * STEP, top: i * STEP, width: SIZE - i * STEP * 2, height: SIZE - i * STEP * 2 }}>
        <Ring size={SIZE - i * STEP * 2} stroke={12} fraction={ring.f} color={ring.c} />
      </View>)}
    </View>

    <GoalSlider onDrag={setDragging} label={s.distance} color={COLORS.distance} value={goal} onChange={setGoal} min={5} max={300} step={5} unit="km" />
    <GoalSlider onDrag={setDragging} label={s.time} color={COLORS.time} value={goalTime} onChange={setGoalTime} min={1} max={60} step={1} unit="h" />
    <GoalSlider onDrag={setDragging} label={s.energy} color={COLORS.energy} value={goalEnergy} onChange={setGoalEnergy} min={500} max={20000} step={500} unit="kcal" />

    {!!error && <Text style={styles.error}>{error}</Text>}
  </WellnessScreen>;
}

const baseStyles = StyleSheet.create({
  heading: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  sectionLabel: { color: theme.secondaryText, fontSize: 14, fontWeight: '500' },
  title: { color: theme.text, fontSize: 23, lineHeight: 29, fontWeight: '600', letterSpacing: -0.6 },
  preview: { alignSelf: 'center', marginVertical: 6 },
});
