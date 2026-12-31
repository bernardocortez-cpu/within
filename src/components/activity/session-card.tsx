import Ionicons from '@expo/vector-icons/Ionicons';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { activityStyles, Metric } from '@/components/activity/ui';
import { duration, kilometres, SPORTS, type Activity } from '@/features/activity/model';
import { appTheme as theme, useAppTheme, useAppThemeStyles } from '@/theme/app-theme';
import { locale, strings } from '@/i18n';

const s = strings({
  pt: { indoorRide: 'Ciclismo interior · ', treadmill: 'Passadeira · ', distance: 'Distância', time: 'Tempo' },
  en: { indoorRide: 'Indoor cycling · ', treadmill: 'Treadmill · ', distance: 'Distance', time: 'Time' },
  es: { indoorRide: 'Ciclismo en interior · ', treadmill: 'Cinta · ', distance: 'Distancia', time: 'Tiempo' },
  fr: { indoorRide: 'Vélo en intérieur · ', treadmill: 'Tapis · ', distance: 'Distance', time: 'Temps' },
  de: { indoorRide: 'Indoor-Radfahren · ', treadmill: 'Laufband · ', distance: 'Distanz', time: 'Zeit' },
  it: { indoorRide: 'Ciclismo indoor · ', treadmill: 'Tapis roulant · ', distance: 'Distanza', time: 'Tempo' },
});

type SessionSummary = Pick<Activity, 'sport' | 'title' | 'environment' | 'startedAt' | 'distanceKnown' | 'distanceM' | 'activeMs'>;

export function SessionCard({ activity: a, onPress }: { activity: SessionSummary; onPress?: () => void }) {
  const theme = useAppTheme();
  const shared = useAppThemeStyles(activityStyles);
  const styles = useAppThemeStyles(baseStyles);
  return <Pressable accessibilityRole="button" onPress={onPress} style={shared.card}>
    <View style={styles.between}><View style={styles.activityName}><Ionicons name={SPORTS[a.sport].icon} size={21} color={theme.text} /><View style={styles.activityTitle}><Text numberOfLines={1} style={styles.title}>{a.title}</Text><Text style={styles.date}>{`${a.environment === 'indoor' ? (a.sport === 'ride' ? s.indoorRide : s.treadmill) : ''}${new Date(a.startedAt).toLocaleDateString(locale, { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })}`}</Text></View></View><Ionicons name="arrow-forward-outline" size={18} color={theme.secondaryText} /></View>
    <View style={styles.metrics}><Metric label={s.distance} value={a.distanceKnown === false ? '—' : kilometres(a.distanceM)} unit="km" /><Metric label={s.time} value={duration(a.activeMs)} /></View>
  </Pressable>;
}

const baseStyles = StyleSheet.create({
  between: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 10 },
  activityName: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 12 },
  activityTitle: { flex: 1, gap: 4 },
  title: { fontSize: 15, fontWeight: '600', color: theme.text, letterSpacing: -0.3 },
  date: { color: theme.secondaryText, fontSize: 11 },
  metrics: { flexDirection: 'row', gap: 12 },
});
