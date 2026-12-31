import { useMemo, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';
import Svg, { Circle } from 'react-native-svg';
import { locale } from '@/i18n';
import type { BodyPalette } from '@/components/body/frame';
import { bleeds } from '@/features/cycle/logic';
import type { CycleDay } from '@/features/wellness/model';
import { CYCLE_COLOR, useCycleLook } from './palette';
import { longDate } from './ui';
import { t } from './strings';
import { dayKey, fromKey } from '@/lib/day-key';

// Weeks start on Monday in the six languages of the app (5 January 2026 is a Monday).
const WEEKDAYS = Array.from({ length: 7 }, (_, i) => new Date(2026, 0, 5 + i).toLocaleDateString(locale, { weekday: 'narrow' }));

/** A month of the log: filled = period recorded, dashed outline = predicted, dot = symptoms. */
export function CycleCalendar({ today, byDate, predicted, fertile, onDay }: { today: string; byDate: Map<string, CycleDay>; predicted: Set<string>; fertile: Set<string>; onDay: (date: string) => void }) {
  const { p } = useCycleLook();
  const styles = useMemo(() => makeStyles(p), [p]);
  const [month, setMonth] = useState(() => new Date(fromKey(today).getFullYear(), fromKey(today).getMonth(), 1));
  const offset = (month.getDay() + 6) % 7;
  const count = new Date(month.getFullYear(), month.getMonth() + 1, 0).getDate();
  const cells = [...Array<null>(offset).fill(null), ...Array.from({ length: count }, (_, i) => dayKey(new Date(month.getFullYear(), month.getMonth(), i + 1)))];
  const step = (n: number) => setMonth(new Date(month.getFullYear(), month.getMonth() + n, 1));
  const name = month.toLocaleDateString(locale, { month: 'long', year: 'numeric' });
  return <View style={styles.card}>
    <View style={styles.head}>
      <Pressable accessibilityRole="button" accessibilityLabel={t.previousMonth} onPress={() => step(-1)} style={styles.nav}><Ionicons name="chevron-back" size={20} color={p.text} /></Pressable>
      <Text accessibilityRole="header" style={styles.month}>{name.charAt(0).toUpperCase() + name.slice(1)}</Text>
      <Pressable accessibilityRole="button" accessibilityLabel={t.nextMonth} onPress={() => step(1)} style={styles.nav}><Ionicons name="chevron-forward" size={20} color={p.text} /></Pressable>
    </View>
    <View style={styles.grid} accessibilityElementsHidden>
      {WEEKDAYS.map((d, i) => <Text key={i} maxFontSizeMultiplier={1.3} style={styles.weekday}>{d}</Text>)}
    </View>
    <View style={styles.grid}>
      {cells.map((date, i) => {
        if (!date) return <View key={`empty-${i}`} style={styles.cell} />;
        const record = byDate.get(date);
        const filled = !!record && bleeds(record.flow), spot = record?.flow === 'spotting', expected = predicted.has(date);
        const symptoms = !!record && (record.symptoms.some(name => name !== 'fine') || !!record.moods?.length), sex = record?.sex === 'protected' || record?.sex === 'unprotected', future = date > today;
        const window = fertile.has(date) && !filled;
        const label = [longDate(date), date === today && t.today, filled && t.recorded, spot && t.spottingDay, expected && t.predicted, window && t.fertileTitle, symptoms && t.hasSymptoms, sex && t.sexNames[record!.sex!]].filter(Boolean).join(', ');
        return <Pressable key={date} disabled={future} accessibilityRole={future ? 'text' : 'button'} accessibilityLabel={label} onPress={() => onDay(date)} style={styles.cell}>
          <View style={[styles.day, window && styles.fertile, date === today && !filled && styles.today, filled && styles.filled, spot && styles.spot, expected && styles.expected]}>
            <Text maxFontSizeMultiplier={1.3} style={[styles.number, future && !expected && styles.later, date === today && styles.todayNumber, filled && styles.filledNumber]}>{fromKey(date).getDate()}</Text>
          </View>
          {/* Always the same height, so a mark never moves its day out of line with the others. */}
          <View style={styles.marks}>
            {symptoms && <View style={styles.dot} />}
            {sex && <Ionicons name="heart" size={9} color={p.accent} />}
          </View>
        </Pressable>;
      })}
    </View>
    {/* Two rows, each centred. */}
    <View style={styles.legend}>
      <View style={styles.legendRow}>
        <View style={styles.item}><View style={[styles.swatch, styles.filled]} /><Text numberOfLines={1} maxFontSizeMultiplier={1.2} style={styles.legendText}>{t.legendRecorded}</Text></View>
        <View style={styles.item}><Svg width={12} height={12}><Circle cx={6} cy={6} r={5} fill="none" stroke={CYCLE_COLOR} strokeWidth={2} strokeDasharray={[2.6, 2.6]} /></Svg><Text numberOfLines={1} maxFontSizeMultiplier={1.2} style={styles.legendText}>{t.legendPredicted}</Text></View>
        <View style={styles.item}><Ionicons name="heart" size={14} color={p.accent} style={styles.heart} /><Text numberOfLines={1} maxFontSizeMultiplier={1.2} style={styles.legendText}>{t.legendSex}</Text></View>
      </View>
      <View style={styles.legendRow}>
        <View style={styles.item}><View style={[styles.swatch, styles.symptomSwatch]} /><Text numberOfLines={1} maxFontSizeMultiplier={1.2} style={styles.legendText}>{t.legendSymptoms}</Text></View>
        <View style={styles.item}><View style={[styles.swatch, styles.fertileSwatch]} /><Text numberOfLines={1} maxFontSizeMultiplier={1.2} style={styles.legendText}>{t.legendFertile}</Text></View>
      </View>
    </View>
  </View>;
}

const makeStyles = (p: BodyPalette) => StyleSheet.create({
  card: { backgroundColor: p.glass, borderColor: p.glassBorder, borderWidth: 1, borderRadius: 22, padding: 10, gap: 6 },
  head: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  nav: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  month: { color: p.text, fontSize: 17, fontWeight: '600' },
  grid: { flexDirection: 'row', flexWrap: 'wrap' },
  weekday: { width: '14.28%', textAlign: 'center', color: p.secondaryText, fontSize: 12, fontWeight: '500' },
  cell: { width: '14.28%', alignItems: 'center', paddingVertical: 2, gap: 2 },
  day: { width: 36, height: 36, borderRadius: 18, alignItems: 'center', justifyContent: 'center', borderWidth: 2, borderColor: 'transparent' },
  filled: { backgroundColor: CYCLE_COLOR, borderColor: CYCLE_COLOR },
  spot: { borderColor: CYCLE_COLOR },
  expected: { borderColor: CYCLE_COLOR, borderStyle: 'dashed' },
  fertile: { backgroundColor: 'rgba(20,163,163,0.18)' },
  fertileSwatch: { borderWidth: 0, backgroundColor: 'rgba(20,163,163,0.55)' },
  today: { backgroundColor: 'rgba(226,92,123,0.14)', borderColor: CYCLE_COLOR },
  number: { color: p.text, fontSize: 15, fontVariant: ['tabular-nums'] },
  later: { color: p.secondaryText },
  filledNumber: { color: '#FFFFFF', fontWeight: '600' },
  todayNumber: { color: p.accent, fontWeight: '800' },
  marks: { height: 10, flexDirection: 'row', alignItems: 'center', gap: 3 },
  dot: { width: 5, height: 5, borderRadius: 3, backgroundColor: p.secondaryText },
  legend: { gap: 8, marginTop: 6, paddingTop: 12, paddingBottom: 4, paddingHorizontal: 8, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: p.border },
  legendRow: { flexDirection: 'row', justifyContent: 'center', alignItems: 'center', gap: 42 },
  item: { flexShrink: 1, flexDirection: 'row', alignItems: 'center', gap: 6 },
  swatch: { width: 12, height: 12, borderRadius: 6, borderWidth: 2 },
  symptomSwatch: { borderWidth: 0, backgroundColor: p.secondaryText },
  heart: { width: 12, height: 14, textAlign: 'center' },
  legendText: { flexShrink: 1, color: p.secondaryText, fontSize: 12 },
});
