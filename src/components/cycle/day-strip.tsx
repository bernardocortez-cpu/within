import { StyleSheet, Text, View } from 'react-native';
import { locale } from '@/i18n';
import { addDays, daysBetween } from '@/features/cycle/logic';
import { fromKey } from '@/lib/day-key';
import { useCycleLook } from './palette';

/** A short run of days with the ones from `from` to `to` ringed in dashes, like the calendar does for predictions. */
export function DayStrip({ from, to, color, fill, ink }: { from: string; to: string; color: string; fill: string; ink: string }) {
  const { p } = useCycleLook();
  const window = daysBetween(from, to) + 1;
  // Nine days, so that the period and the fertile window look the same size; a wider window adds a day on each side.
  const count = Math.max(9, window + 2);
  // A wide window needs smaller circles to stay on one line.
  const size = count > 9 ? 26 : 30;
  const first = addDays(from, -Math.floor((count - window) / 2));
  return <View accessibilityElementsHidden style={styles.strip}>
    {Array.from({ length: count }, (_, i) => {
      const date = addDays(first, i), marked = date >= from && date <= to;
      return <View key={date} style={styles.day}>
        <Text maxFontSizeMultiplier={1.2} style={[styles.weekday, { color: p.secondaryText }]}>{fromKey(date).toLocaleDateString(locale, { weekday: 'narrow' })}</Text>
        <View style={[styles.circle, { width: size, height: size, borderRadius: size / 2 }, marked && { borderColor: color, borderStyle: 'dashed', backgroundColor: fill }]}>
          <Text maxFontSizeMultiplier={1.2} style={[styles.number, { color: marked ? ink : p.secondaryText }, marked && styles.strong]}>{fromKey(date).getDate()}</Text>
        </View>
      </View>;
    })}
  </View>;
}

const styles = StyleSheet.create({
  strip: { flexDirection: 'row', marginVertical: 2 },
  day: { flex: 1, alignItems: 'center', gap: 6 },
  weekday: { fontSize: 12, fontWeight: '500' },
  circle: { alignItems: 'center', justifyContent: 'center', borderWidth: 2, borderColor: 'transparent' },
  number: { fontSize: 15, fontVariant: ['tabular-nums'] },
  strong: { fontWeight: '700' },
});
