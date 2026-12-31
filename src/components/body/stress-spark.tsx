import { View, Text } from 'react-native';
import { STRESS_COLORS, STRESS_LABELS, stressTone as tone, type StressDay } from '../../features/body/stress';
import { strings } from '@/i18n';

const s = strings({
  pt: { hourly: (max: number, min: number) => `Stress hora a hora, máximo ${max}, mínimo ${min}`, noReadings: 'Stress hora a hora, sem leituras' },
  en: { hourly: (max: number, min: number) => `Stress hour by hour, highest ${max}, lowest ${min}`, noReadings: 'Stress hour by hour, no readings' },
  es: { hourly: (max: number, min: number) => `Estrés hora a hora, máximo ${max}, mínimo ${min}`, noReadings: 'Estrés hora a hora, sin lecturas' },
  fr: { hourly: (max: number, min: number) => `Stress heure par heure, maximum ${max}, minimum ${min}`, noReadings: 'Stress heure par heure, aucune mesure' },
  de: { hourly: (max: number, min: number) => `Stress Stunde für Stunde, höchstens ${max}, mindestens ${min}`, noReadings: 'Stress Stunde für Stunde, keine Messungen' },
  it: { hourly: (max: number, min: number) => `Stress ora per ora, massimo ${max}, minimo ${min}`, noReadings: 'Stress ora per ora, nessuna lettura' },
});

/** Hour by hour bars for the home tab card (average of the half-hour blocks of each hour) with the colour legend underneath. */
export function StressSpark({ day, secondary, height = 96 }: { day: StressDay | null; secondary: string; height?: number }) {
  const hours = Array.from({ length: 24 }, (_, h) => {
    if (!day) return null;
    const v = day.points.filter(p => p.value != null && Math.floor(p.m / 60) === h).map(p => p.value as number);
    return v.length ? v.reduce((a, b) => a + b, 0) / v.length : null;
  });
  const bars = height - 38;
  const legend = (['low', 'mid', 'high'] as const).map(b => ({ b, text: STRESS_LABELS[b] }));
  return <View style={{ flex: 1, height }} accessible accessibilityLabel={day ? s.hourly(Math.round(day.max), Math.round(day.min)) : s.noReadings}>
    <View style={{ height: bars, flexDirection: 'row', alignItems: 'flex-end', gap: 2 }}>
      {hours.map((v, h) => <View key={h} style={{ flex: 1, height: v == null ? (day ? 4 : 4 + 22 * Math.abs(Math.sin(h * 0.7 + 1))) : Math.max(4, (v / 100) * bars), borderRadius: 3, backgroundColor: v == null ? 'rgba(128,136,150,0.25)' : tone(v) }} />)}
    </View>
    <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginTop: 3 }}>
      {['00h', '12h', '24h'].map(l => <Text key={l} style={{ fontSize: 10, color: secondary }}>{l}</Text>)}
    </View>
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: 7 }}>
      {legend.map(x => <View key={x.b} style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
        <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: day ? STRESS_COLORS[x.b] : 'rgba(128,136,150,0.35)' }} />
        <Text style={{ fontSize: 11, color: secondary }}>{x.text}</Text>
      </View>)}
    </View>
  </View>;
}
