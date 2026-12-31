import { Pressable, StyleSheet, Text, View } from 'react-native';
import Svg, { Circle } from 'react-native-svg';
import { duration, kilometres } from '@/features/activity/model';
import { useAppTheme, GLASS_RIM, DARK_CARD } from '@/theme/app-theme';
import { Tween } from '@/components/tween';
import { useToday } from '@/hooks/use-today';
import { fromKey } from '@/lib/day-key';
import { strings } from '@/i18n';

const s = strings({
  pt: { distance: 'Distância', time: 'Tempo', energy: 'Energia', ascent: 'Desnível', weekdays: ['S', 'T', 'Q', 'Q', 'S', 'S', 'D'] },
  en: { distance: 'Distance', time: 'Time', energy: 'Energy', ascent: 'Elevation', weekdays: ['M', 'T', 'W', 'T', 'F', 'S', 'S'] },
  es: { distance: 'Distancia', time: 'Tiempo', energy: 'Energía', ascent: 'Desnivel', weekdays: ['L', 'M', 'X', 'J', 'V', 'S', 'D'] },
  fr: { distance: 'Distance', time: 'Temps', energy: 'Énergie', ascent: 'Dénivelé', weekdays: ['L', 'M', 'M', 'J', 'V', 'S', 'D'] },
  de: { distance: 'Distanz', time: 'Zeit', energy: 'Energie', ascent: 'Anstieg', weekdays: ['M', 'D', 'M', 'D', 'F', 'S', 'S'] },
  it: { distance: 'Distanza', time: 'Tempo', energy: 'Energia', ascent: 'Dislivello', weekdays: ['L', 'M', 'M', 'G', 'V', 'S', 'D'] },
});

type ChartBucket = {
  label: string; title: string; start: number; end: number;
  distanceM: number; timeMs: number; calories: number;
};
type Totals = { distanceM: number; timeMs: number; calories: number; ascentM: number };
type Goals = { distanceM: number | null; timeMs: number | null; calories: number | null };
type Metric = 'distance' | 'time' | 'energy';
type Rhythm = { title: string; total: string; unit: string };
type Period = 'week' | 'month' | 'year';

// Goals are monthly; the visible period gets its share (a week is 12/52 of a month's goal, a year is twelve of them).
const SHARE: Record<Period, number> = { week: 12 / 52, month: 1, year: 12 };
const METRICS: { id: Metric; label: string; color: string }[] = [
  { id: 'distance', label: s.distance, color: '#FF4D6D' },
  { id: 'time', label: s.time, color: '#FFB020' },
  { id: 'energy', label: s.energy, color: '#7B61FF' },
];
const WEEKDAYS = s.weekdays;
// What the centre of the big ring and the day labels report.
const HEADLINE: Metric = 'distance';
const TAU = Math.PI * 2;

const bucketAmount = (metric: Metric, b: ChartBucket) => metric === 'distance' ? b.distanceM : metric === 'time' ? b.timeMs : b.calories;
const totalAmount = (metric: Metric, t: Totals) => metric === 'distance' ? t.distanceM : metric === 'time' ? t.timeMs : t.calories;
function show(metric: Metric, amount: number) {
  if (metric === 'distance') return { text: kilometres(amount), unit: 'km' };
  if (metric === 'time') return { text: duration(amount), unit: '' };
  return { text: `${Math.round(amount)}`, unit: 'kcal' };
}

export function Ring({ size, stroke, fraction, color, track }: { size: number; stroke: number; fraction: number; color: string; track?: string }) {
  const r = (size - stroke) / 2, c = TAU * r, f = Math.max(0, Math.min(1, fraction));
  return <Svg width={size} height={size} style={StyleSheet.absoluteFill}>
    <Circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke={track ?? color} strokeOpacity={track ? 1 : 0.16} strokeWidth={stroke} />
    {f > 0 && <Tween value={f}>{shown => <Circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke={color} strokeWidth={stroke} strokeLinecap="round" strokeDasharray={`${c * shown} ${c}`} transform={`rotate(-90 ${size / 2} ${size / 2})`} />}</Tween>}
  </Svg>;
}

/**
 * Cardio statistics as activity rings: three concentric rings (distance, time, energy) against a reference, with the
 * number in the middle, and one small ring per day below. Tapping a day changes what the centre shows.
 */
export function CardioChart({ period, buckets, selected, onSelect, totals, goals, sessions, rhythm, note }: {
  period: Period; buckets: ChartBucket[]; selected: number | null; onSelect: (index: number | null) => void;
  totals: Totals; goals: Goals; sessions: number; rhythm: Rhythm; note?: string;
}) {
  const theme = useAppTheme();
  const today = fromKey(useToday()).getTime();
  const bucket = selected === null ? null : buckets[selected] ?? null;
  const values = buckets.map(b => bucketAmount(HEADLINE, b));
  const maxOf = (m: Metric) => Math.max(...buckets.map(b => bucketAmount(m, b)), 0);
  const maxes = { distance: maxOf('distance'), time: maxOf('time'), energy: maxOf('energy') };
  const goalOf = (m: Metric) => { const monthly = m === 'distance' ? goals.distanceM : m === 'time' ? goals.timeMs : goals.calories; return monthly ? monthly * SHARE[period] : null; };
  // With a goal the ring fills towards it (a selected day shows its share of the period's goal); without one it stays empty, as in nutrition.
  const fractionOf = (m: Metric) => { const goal = goalOf(m); return goal ? (bucket ? bucketAmount(m, bucket) : totalAmount(m, totals)) / goal : 0; };
  const headline = show(HEADLINE, bucket ? bucketAmount(HEADLINE, bucket) : totalAmount(HEADLINE, totals));
  const title = bucket ? bucket.title.replace('-feira', '') : METRICS.find(m => m.id === HEADLINE)?.label ?? '';

  const columns = period === 'year' ? 6 : 7;
  const offset = period === 'month' && buckets.length ? (new Date(buckets[0].start).getDay() + 6) % 7 : 0;
  const cells: (number | null)[] = [...Array.from({ length: offset }, () => null), ...buckets.map((_, i) => i)];
  const rows: (number | null)[][] = [];
  for (let i = 0; i < cells.length; i += columns) rows.push(cells.slice(i, i + columns));
  if (rows.length) while (rows[rows.length - 1].length < columns) rows[rows.length - 1].push(null);

  const SIZE = 204, STEP = 15;
  const MINI = 38;
  const light = theme.statusBar === 'dark';
  const cardLook = light ? { backgroundColor: 'rgba(255,255,255,0.62)', ...GLASS_RIM } : DARK_CARD;
  return <View style={styles.root}>
    <View style={[styles.ringCard, cardLook, { width: SIZE + 28, height: SIZE + 28, borderRadius: (SIZE + 28) / 2 }]}>
    <View style={[styles.big, { width: SIZE, height: SIZE }]} accessibilityLabel={`${title}: ${headline.text} ${headline.unit}`}>
      {METRICS.map((m, i) => <View key={m.id} style={{ position: 'absolute', left: i * STEP, top: i * STEP, width: SIZE - i * STEP * 2, height: SIZE - i * STEP * 2 }}>
        <Ring size={SIZE - i * STEP * 2} stroke={12} fraction={fractionOf(m.id)} color={m.color} />
      </View>)}
      <View style={styles.center} pointerEvents="none">
        <Text numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.7} style={[styles.eyebrow, { color: theme.secondaryText }]}>{title.toUpperCase()}</Text>
        <View style={styles.heroRow}>
          <Text numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.4} style={[styles.hero, { color: theme.text }]}>{headline.text}</Text>
          {!!headline.unit && <Text style={[styles.unit, { color: theme.secondaryText }]}>{headline.unit}</Text>}
        </View>
      </View>
    </View>
    </View>

    <View style={styles.legend}>
      {METRICS.map(m => <View key={m.id} style={styles.legendItem}>
        <View style={[styles.legendDot, { backgroundColor: m.color }]} />
        <Text style={[styles.legendText, { color: theme.text }]}>{m.label}</Text>
      </View>)}
    </View>

    <View style={[styles.calendar, cardLook]}>
      {period !== 'year' && <View style={styles.row}>{WEEKDAYS.map((d, i) => <Text key={i} style={[styles.weekday, { color: theme.secondaryText }]}>{d}</Text>)}</View>}
      {rows.map((row, r) => <View key={r} style={styles.row}>
        {row.map((index, c) => {
          if (index === null) return <View key={c} style={styles.slot} />;
          const item = buckets[index];
          const on = selected === index;
          const isToday = today >= item.start && today < item.end;
          const label = period === 'year' ? `${index + 1}` : item.label;
          const shown = show(HEADLINE, values[index]);
          return <View key={c} style={styles.slot}>
            <Pressable accessibilityRole="button" accessibilityState={{ selected: on }} accessibilityLabel={`${item.title}: ${shown.text} ${shown.unit}`} onPress={() => onSelect(on ? null : index)} style={{ width: MINI, height: MINI, alignItems: 'center', justifyContent: 'center' }}>
              {METRICS.map((m, k) => <View key={m.id} style={{ position: 'absolute', left: k * 4, top: k * 4, width: MINI - k * 8, height: MINI - k * 8 }}>
                <Ring size={MINI - k * 8} stroke={3} fraction={maxes[m.id] > 0 ? bucketAmount(m.id, item) / maxes[m.id] : 0} color={m.color} />
              </View>)}
              {on && <View style={[styles.pick, { width: MINI + 8, height: MINI + 8, borderRadius: (MINI + 8) / 2, borderColor: theme.primary }]} />}
              <Text style={[styles.miniText, { color: values[index] > 0 || isToday ? theme.text : theme.secondaryText, fontWeight: isToday ? '700' : '500', opacity: values[index] > 0 || isToday ? 1 : 0.7 }]}>{label}</Text>
            </Pressable>
          </View>;
        })}
      </View>)}
    </View>

    <View style={[styles.stats, cardLook]}>
      <Stat label={s.time} value={sessions ? duration(totals.timeMs) : '—'} />
      <Stat label={rhythm.title} value={rhythm.total} unit={rhythm.total === '—' ? '' : rhythm.unit} />
      <Stat label={s.energy} value={sessions ? `${Math.round(totals.calories)}` : '—'} unit={sessions ? 'kcal' : ''} />
      <Stat label={s.ascent} value={sessions ? `${Math.round(totals.ascentM)}` : '—'} unit={sessions ? 'm' : ''} />
    </View>

    {!!note && <Text style={[styles.note, { color: theme.secondaryText }]}>{note}</Text>}
  </View>;
}

function Stat({ label, value, unit }: { label: string; value: string; unit?: string }) {
  const theme = useAppTheme();
  return <View style={styles.stat}>
    <Text numberOfLines={1} style={[styles.statLabel, { color: theme.secondaryText }]}>{label}</Text>
    <View style={styles.statLine}>
      <Text numberOfLines={1} style={[styles.statValue, { color: theme.text }]}>{value}</Text>
      {!!unit && <Text style={[styles.statUnit, { color: theme.secondaryText }]}>{unit}</Text>}
    </View>
  </View>;
}

const styles = StyleSheet.create({
  root: { gap: 16 },
  ringCard: { alignSelf: 'center', borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
  big: { alignSelf: 'center' },
  center: { position: 'absolute', left: 0, right: 0, top: 0, bottom: 0, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 0 },
  eyebrow: { fontSize: 9, letterSpacing: 1, fontWeight: '500', width: 100, textAlign: 'center' },
  heroRow: { flexDirection: 'row', alignItems: 'baseline', justifyContent: 'center', gap: 3, width: 96 },
  hero: { flexShrink: 1, fontSize: 28, lineHeight: 34, fontWeight: '500', letterSpacing: -1.6 },
  unit: { fontSize: 12, fontWeight: '400', letterSpacing: 0 },
  legend: { flexDirection: 'row', justifyContent: 'center', gap: 18, marginTop: -4 },
  legendItem: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  legendDot: { width: 9, height: 9, borderRadius: 5 },
  legendText: { fontSize: 13 },
  calendar: { gap: 6, borderRadius: 22, borderWidth: 1, paddingVertical: 18, paddingHorizontal: 6, overflow: 'hidden' },
  row: { flexDirection: 'row' },
  weekday: { flex: 1, textAlign: 'center', fontSize: 10, fontWeight: '500', marginBottom: 2 },
  slot: { flex: 1, alignItems: 'center' },
  pick: { position: 'absolute', borderWidth: 1.5 },
  miniText: { fontSize: 10 },
  stats: { flexDirection: 'row', borderRadius: 22, borderWidth: 1 },
  stat: { flex: 1, gap: 4, alignItems: 'center', paddingVertical: 14, paddingHorizontal: 2 },
  statLabel: { fontSize: 12, fontWeight: '500' },
  statValue: { fontSize: 16, fontWeight: '600', letterSpacing: -0.3 },
  statLine: { flexDirection: 'row', alignItems: 'baseline', justifyContent: 'center', gap: 3 },
  statUnit: { fontSize: 10, fontWeight: '400' },
  note: { fontSize: 12, lineHeight: 17 },
});
