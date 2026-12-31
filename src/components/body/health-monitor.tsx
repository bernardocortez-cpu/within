import { useMemo } from 'react';
import { Text, View } from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';
import { normalRange, rangeStatus, STATUS_LABELS, type Range } from '../../features/body/monitor';
import { formatDuration, nightSummary } from '../../features/sleep/summary';
import type { HealthDay } from '../../features/health/types';
import { makeBodyStyles, type BodyPalette } from './frame';
import { GLASS_CARD } from '@/theme/app-theme';
import { locale, strings } from '@/i18n';

const txt = strings({
  pt: { noDataSpoken: 'sem dados', noData: 'Sem dados', breathing: 'Respiração', breathUnit: 'resp/min', restingHr: 'FC em repouso', hrv: 'VFC', wristTemp: 'Temp. do pulso', sleep: 'Sono', sleepHr: 'FC a dormir', steps: 'Passos', calories: 'Calorias ativas', activeMinutes: 'Minutos ativos' },
  en: { noDataSpoken: 'no data', noData: 'No data', breathing: 'Breathing', breathUnit: 'br/min', restingHr: 'Resting HR', hrv: 'HRV', wristTemp: 'Wrist temp.', sleep: 'Sleep', sleepHr: 'Sleeping HR', steps: 'Steps', calories: 'Active calories', activeMinutes: 'Active minutes' },
  es: { noDataSpoken: 'sin datos', noData: 'Sin datos', breathing: 'Respiración', breathUnit: 'resp/min', restingHr: 'FC en reposo', hrv: 'VFC', wristTemp: 'Temp. muñeca', sleep: 'Sueño', sleepHr: 'FC al dormir', steps: 'Pasos', calories: 'Calorías activas', activeMinutes: 'Minutos activos' },
  fr: { noDataSpoken: 'aucune donnée', noData: 'Aucune donnée', breathing: 'Respiration', breathUnit: 'resp/min', restingHr: 'FC au repos', hrv: 'VFC', wristTemp: 'Temp. poignet', sleep: 'Sommeil', sleepHr: 'FC sommeil', steps: 'Pas', calories: 'Calories actives', activeMinutes: 'Minutes actives' },
  de: { noDataSpoken: 'keine Daten', noData: 'Keine Daten', breathing: 'Atmung', breathUnit: '/min', restingHr: 'Ruhepuls', hrv: 'HFV', wristTemp: 'Hauttemp.', sleep: 'Schlaf', sleepHr: 'Schlafpuls', steps: 'Schritte', calories: 'Aktivkalorien', activeMinutes: 'Aktive Minuten' },
  it: { noDataSpoken: 'nessun dato', noData: 'Nessun dato', breathing: 'Respirazione', breathUnit: 'atti/min', restingHr: 'FC a riposo', hrv: 'VFC', wristTemp: 'Temp. polso', sleep: 'Sonno', sleepHr: 'FC nel sonno', steps: 'Passi', calories: 'Calorie attive', activeMinutes: 'Minuti attivi' },
});

type MonitorItem = {
  icon: keyof typeof Ionicons.glyphMap;
  label: string;
  /** Text of the value ("57", "6 h 5 min", "+0,2"), or null when there is no data. */
  text: string | null;
  unit?: string;
  /** The number the range is checked against, and the range. Without them the card shows just the value. */
  value?: number | null;
  range?: Range | null;
};

const NORMAL = '#2FB872';
const OFF = '#F2A516';
/** Grid of small cards: icon, the number, and a "Normal / High / Low" pill against the person's own range. */
export function HealthMonitor({ p, items, glass = false }: { p: BodyPalette; items: MonitorItem[]; glass?: boolean }) {
  const s = useMemo(() => makeBodyStyles(p), [p]);
  return <View style={s.metrics}>
    {items.map(it => {
      const has = it.text != null;
      const status = has && it.value != null && it.range ? rangeStatus(it.value, it.range) : null;
      const color = status === 'normal' ? NORMAL : OFF;
      return <View key={it.label} accessible accessibilityLabel={`${it.label}: ${has ? `${it.text} ${it.unit ?? ''}${status ? `, ${STATUS_LABELS[status]}` : ''}` : txt.noDataSpoken}`}
        style={[s.metric, s.softCard, glass && GLASS_CARD, { gap: 10 }]}>
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
          <View style={s.statHead}><Ionicons name={it.icon} size={15} color={p.secondaryText} /><Text numberOfLines={1} style={s.statLabel}>{it.label}</Text></View>
        </View>
        <View style={{ flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between', gap: 6 }}>
        {has
          ? <Text style={[s.statValue, { fontSize: 26, flexShrink: 1 }]} numberOfLines={1} adjustsFontSizeToFit>{it.text}{it.unit ? <Text style={s.unit}> {it.unit}</Text> : null}</Text>
          : <Text style={[s.statValue, { fontSize: 19, color: p.secondaryText }]}>{txt.noData}</Text>}
          {status ? <Text style={{ color, fontSize: 13, fontWeight: '700' }}>{STATUS_LABELS[status]}</Text> : null}
        </View>
      </View>;
    })}
  </View>;
}

const dec = (v: number, d = 0) => v.toLocaleString(locale, { minimumFractionDigits: d, maximumFractionDigits: d });
const asleepMin = (d: HealthDay | null) => { const x = d?.sleep ? nightSummary(d.sleep.segments, d.sleep.startClock) : null; return x ? Math.round(x.asleep) : null; };
const mean3 = (xs: (number | null | undefined)[]) => { const v = xs.filter((x): x is number => x != null); return v.length >= 3 ? v.reduce((a, b) => a + b, 0) / v.length : null; };

/** The cards of one day, each checked against the person's own last days (or a general range while there are fewer than 3). */
export function monitorItems(day: HealthDay | null, earlier: HealthDay[]): MonitorItem[] {
  const sameKind = earlier.filter(d => d.hrvKind === day?.hrvKind);
  const tempBase = mean3(earlier.map(d => d.wristTemp));
  const tempDelta = day?.wristTemp != null && tempBase != null ? day.wristTemp - tempBase : null;
  const sleepMin = asleepMin(day);
  return [
    { icon: 'speedometer-outline', label: txt.breathing, text: day?.respRate != null ? dec(day.respRate, 1) : null, unit: txt.breathUnit, value: day?.respRate, range: normalRange(earlier.map(d => d.respRate), { lo: 12, hi: 20 }) },
    { icon: 'heart-outline', label: txt.restingHr, text: day?.restingHr != null ? dec(day.restingHr) : null, unit: 'bpm', value: day?.restingHr, range: normalRange(earlier.map(d => d.restingHr), { lo: 50, hi: 75 }) },
    { icon: 'pulse-outline', label: txt.hrv, text: day?.hrv != null ? dec(day.hrv) : null, unit: 'ms', value: day?.hrv, range: normalRange(sameKind.map(d => d.hrv), null) },
    { icon: 'water-outline', label: 'SpO2', text: day?.spo2 != null ? dec(day.spo2) : null, unit: '%', value: day?.spo2, range: normalRange([], { lo: 95, hi: 100 }, true) },
    tempDelta != null
      ? { icon: 'thermometer-outline', label: txt.wristTemp, text: `${tempDelta >= 0 ? '+' : '−'}${dec(Math.abs(tempDelta), 1)}`, unit: '°C', value: tempDelta, range: { lo: -0.5, hi: 0.5, personal: false } }
      : day?.wristTemp != null
        ? { icon: 'thermometer-outline', label: txt.wristTemp, text: dec(day.wristTemp, 1), unit: '°C' }
        : { icon: 'thermometer-outline', label: txt.wristTemp, text: null, range: null },
    { icon: 'bed-outline', label: txt.sleep, text: sleepMin != null ? formatDuration(sleepMin) : null, value: sleepMin, range: normalRange(earlier.map(asleepMin), { lo: 420, hi: 540 }, true) },
    { icon: 'moon-outline', label: txt.sleepHr, text: day?.sleepHr != null ? dec(day.sleepHr) : null, unit: 'bpm', value: day?.sleepHr, range: normalRange(earlier.map(d => d.sleepHr), null) },
    { icon: 'footsteps-outline', label: txt.steps, text: day?.steps != null ? dec(day.steps) : null },
    { icon: 'flame-outline', label: txt.calories, text: day?.activeKcal != null ? dec(day.activeKcal) : null, unit: 'kcal' },
    { icon: 'timer-outline', label: txt.activeMinutes, text: day?.activeMin != null ? dec(day.activeMin) : null, unit: 'min' },
  ];
}
