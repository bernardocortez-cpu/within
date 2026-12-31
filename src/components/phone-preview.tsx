import Ionicons from '@expo/vector-icons/Ionicons';
import { LinearGradient } from 'expo-linear-gradient';
import { StyleSheet, Text, View } from 'react-native';
import Svg, { Circle, Path } from 'react-native-svg';
import { activityStyles, Metric } from '@/components/activity/ui';
import { BrandHeader } from '@/components/brand-header';
import { RoutineCard } from '@/components/wellness/routine-card';
import { SPORTS } from '@/features/activity/model';
import { localExercise, REPDB_EXERCISES } from '@/features/strength/repdb';
import { softButton, softFinish, useAppTheme, useAppThemeStyles } from '@/theme/app-theme';
import { locale, strings } from '@/i18n';

const s = strings({
  pt: { morningRun: 'Corrida da manhã', chest: 'Peito', legs: 'Pernas', yourActivity: 'A tua atividade', distance: 'Distância', activeTime: 'Tempo ativo', pace: 'Ritmo médio', elevation: 'Desnível positivo', yourWorkouts: 'Os teus treinos' },
  en: { morningRun: 'Morning run', chest: 'Chest', legs: 'Legs', yourActivity: 'Your activity', distance: 'Distance', activeTime: 'Active time', pace: 'Average pace', elevation: 'Elevation gain', yourWorkouts: 'Your workouts' },
  es: { morningRun: 'Carrera matutina', chest: 'Pecho', legs: 'Piernas', yourActivity: 'Tu actividad', distance: 'Distancia', activeTime: 'Tiempo activo', pace: 'Ritmo medio', elevation: 'Desnivel positivo', yourWorkouts: 'Tus entrenamientos' },
  fr: { morningRun: 'Course du matin', chest: 'Pectoraux', legs: 'Jambes', yourActivity: 'Ton activité', distance: 'Distance', activeTime: 'Temps actif', pace: 'Allure moyenne', elevation: 'Dénivelé positif', yourWorkouts: 'Tes entraînements' },
  de: { morningRun: 'Morgenlauf', chest: 'Brust', legs: 'Beine', yourActivity: 'Deine Aktivität', distance: 'Distanz', activeTime: 'Aktive Zeit', pace: 'Ø Tempo', elevation: 'Höhenmeter', yourWorkouts: 'Deine Trainings' },
  it: { morningRun: 'Corsa del mattino', chest: 'Petto', legs: 'Gambe', yourActivity: 'La tua attività', distance: 'Distanza', activeTime: 'Tempo attivo', pace: 'Ritmo medio', elevation: 'Dislivello positivo', yourWorkouts: 'I tuoi allenamenti' },
});

// The example content shown inside the phone. Nothing here is saved or counted.
const day = (ago: number) => Date.now() - ago * 86_400_000;
const SESSION = { title: s.morningRun, startedAt: day(1) };
const lifts = (pattern: RegExp, count: number) => REPDB_EXERCISES.filter(e => pattern.test(e.name)).slice(0, count).map(localExercise);
const routine = (name: string, exercises: typeof REPDB_EXERCISES) => ({
  data: { name, exercises: exercises.map(exercise => ({ id: exercise.id, exercise, sets: [1, 2, 3] })) },
});
const ROUTINES = [routine(s.chest, lifts(/bench press|supino|chest press/i, 4)), routine(s.legs, lifts(/squat|agachamento|leg press/i, 4))];

/** The width the screen inside is laid out at, before being shrunk into the phone. */
const SCREEN = 360;
const PHONE = 200;
const BORDER = 4;
const SCALE = (PHONE - BORDER * 2) / SCREEN;

/** The top of a phone showing how a screen looks once it has something in it, built from the app's own pieces. */
export function PhonePreview({ screen }: { screen: 'sessions' | 'strength' }) {
  const theme = useAppTheme();
  const shared = useAppThemeStyles(activityStyles);
  const title = (text: string) => <Text allowFontScaling={false} style={[styles.title, { color: theme.text }]}>{text}</Text>;
  const section = (text: string) => <Text allowFontScaling={false} style={[styles.section, { color: theme.text }]}>{text}</Text>;

  return <View pointerEvents="none" accessibilityElementsHidden style={styles.root}>
    <View style={[styles.phone, { borderColor: theme.text, backgroundColor: theme.background }]}>
      <View style={[styles.island, { backgroundColor: theme.text }]} />
      <View style={styles.screen}>
        <BrandHeader />
        {screen === 'sessions' ? <>
          <View style={styles.heading}><Ionicons name="chevron-back-outline" size={24} color={theme.text} />{title(s.yourActivity)}</View>
          <View style={styles.sessionTitle}>
            <Ionicons name={SPORTS.run.icon} size={25} color={theme.text} />
            <View style={{ flex: 1, gap: 5 }}>
              <Text allowFontScaling={false} style={[styles.name, { color: theme.text }]}>{SESSION.title}</Text>
              <Text allowFontScaling={false} style={{ fontSize: 13, color: theme.secondaryText }}>{new Date(SESSION.startedAt).toLocaleDateString(locale, { day: 'numeric', month: 'long', year: 'numeric' })}</Text>
            </View>
            <View style={[styles.share, softFinish(theme, softButton)]}><Ionicons name="share-outline" size={19} color={theme.text} /></View>
          </View>
          {/* A drawn map: the real one is far too heavy for a picture this small. */}
          <View style={[styles.map, { backgroundColor: theme.subtleSurface }]}>
            <Svg width="100%" height="100%" viewBox="0 0 320 170">
              <Path d="M-10 46L330 20M-10 128L330 150M70 -10L52 180M214 -10L236 180M140 -10L150 180" stroke={theme.surface} strokeWidth={9} />
              <Path d="M48 128C60 92 92 108 104 80C116 50 150 44 176 62C204 82 196 116 228 118C262 120 250 62 282 44" fill="none" stroke="#FC4C02" strokeWidth={5} strokeLinecap="round" />
              <Circle cx={48} cy={128} r={7} fill={theme.text} />
              <Circle cx={282} cy={44} r={7} fill="#FC4C02" />
            </Svg>
          </View>
          <View style={shared.card}>
            <View style={styles.metrics}><Metric label={s.distance} value={(5.04).toLocaleString(locale)} unit="km" /><Metric label={s.activeTime} value="36:09" /></View>
            <View style={{ height: 1, backgroundColor: theme.subtleBorder }} />
            <View style={styles.metrics}><Metric label={s.pace} value="7:10" unit="/km" /><Metric label={s.elevation} value="38" unit="m" /></View>
          </View>
        </> : <>
          {section(s.yourWorkouts)}
          <View>{ROUTINES.map(item => <RoutineCard key={item.data.name} routine={item} />)}</View>
        </>}
      </View>
    </View>
    {/* The phone runs off into the page. */}
    <LinearGradient colors={[`${theme.background}00`, theme.background]} style={styles.fade} />
  </View>;
}

const styles = StyleSheet.create({
  root: { width: PHONE + 16, height: 175, alignItems: 'center', overflow: 'hidden' },
  heading: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  sessionTitle: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  name: { fontSize: 22, fontWeight: '600', letterSpacing: -0.6 },
  share: { width: 42, height: 42, borderRadius: 21, alignItems: 'center', justifyContent: 'center' },
  map: { height: 170, borderRadius: 20, overflow: 'hidden' },
  metrics: { flexDirection: 'row', gap: 12 },
  phone: { width: PHONE, height: 340, borderWidth: BORDER, borderRadius: 34, overflow: 'hidden' },
  island: { alignSelf: 'center', width: 54, height: 14, borderRadius: 7, marginTop: 7, marginBottom: 4 },
  screen: { width: SCREEN, paddingHorizontal: 20, gap: 14, transform: [{ scale: SCALE }], transformOrigin: 'top left' },
  title: { fontSize: 31, fontWeight: '600', letterSpacing: -1 },
  section: { fontSize: 19, fontWeight: '600', letterSpacing: -0.5 },
  fade: { position: 'absolute', left: 0, right: 0, bottom: 0, height: 45 },
});
