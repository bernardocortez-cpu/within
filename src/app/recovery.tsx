import { useMemo, useState } from 'react';
import { Text, View } from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';
import { BodyFrame, WeekBars, makeBodyStyles, MetricCard, useBodyLook, RING_COLORS } from '../components/body/frame';
import { baselineDelta, deltaText, recoveryZone, weekTrend } from '../features/body/recovery';
import { lastDays, useBody } from '../features/body/data';
import { formatDuration } from '../features/sleep/summary';
import { strings } from '@/i18n';
import { common } from '../components/body/common.strings';

const txt = strings({
  pt: { title: 'Recuperação', noData: 'Sem dados de recuperação para este dia.', hrv: 'Variabilidade (VFC)', restingHr: 'FC em repouso', breathing: 'Respiração', breathUnit: 'resp/min', asleep: 'Tempo a dormir', average: (n: number) => `Recuperação média de ${n}% esta semana.`, high: 'Alta', medium: 'Média', low: 'Baixa' },
  en: { title: 'Recovery', noData: 'No recovery data for this day.', hrv: 'Variability (HRV)', restingHr: 'Resting HR', breathing: 'Breathing', breathUnit: 'br/min', asleep: 'Time asleep', average: (n: number) => `Average recovery of ${n}% this week.`, high: 'High', medium: 'Medium', low: 'Low' },
  es: { title: 'Recuperación', noData: 'No hay datos de recuperación de este día.', hrv: 'Variabilidad (VFC)', restingHr: 'FC en reposo', breathing: 'Respiración', breathUnit: 'resp/min', asleep: 'Tiempo dormido', average: (n: number) => `Recuperación media del ${n}% esta semana.`, high: 'Alta', medium: 'Media', low: 'Baja' },
  fr: { title: 'Récupération', noData: 'Aucune donnée de récupération pour ce jour.', hrv: 'Variabilité (VFC)', restingHr: 'FC au repos', breathing: 'Respiration', breathUnit: 'resp/min', asleep: 'Temps de sommeil', average: (n: number) => `Récupération moyenne de ${n} % cette semaine.`, high: 'Élevée', medium: 'Moyenne', low: 'Faible' },
  de: { title: 'Erholung', noData: 'Keine Erholungsdaten für diesen Tag.', hrv: 'Variabilität (HFV)', restingHr: 'Ruhepuls', breathing: 'Atmung', breathUnit: '/min', asleep: 'Schlafzeit', average: (n: number) => `Diese Woche im Schnitt ${n} % Erholung.`, high: 'Hoch', medium: 'Mittel', low: 'Niedrig' },
  it: { title: 'Recupero', noData: 'Nessun dato sul recupero per questo giorno.', hrv: 'Variabilità (VFC)', restingHr: 'FC a riposo', breathing: 'Respirazione', breathUnit: 'atti/min', asleep: 'Tempo di sonno', average: (n: number) => `Recupero medio del ${n}% questa settimana.`, high: 'Alto', medium: 'Medio', low: 'Basso' },
});

const GOOD = '#2FB872';
const BAD = '#E5484D';

export default function RecoveryScreen() {
  const { p: P, image } = useBodyLook('recovery');
  const { recoveryOf } = useBody();
  const s = useMemo(() => makeBodyStyles(P), [P]);
  const [picked, setPicked] = useState(() => new Date());
  const day = recoveryOf(picked);
  const zone = recoveryZone(day?.score);
  const history = lastDays(new Date(picked.getFullYear(), picked.getMonth(), picked.getDate() - 1), 14).map(recoveryOf);
  const trend = weekTrend(lastDays(picked, 7).map(date => ({ date, score: recoveryOf(date)?.score ?? null })));
  const hrv = deltaText(baselineDelta(day?.hrv, history.map(h => h?.hrv)), 'ms');
  const rhr = deltaText(baselineDelta(day?.restingHr, history.map(h => h?.restingHr)), 'bpm', true);
  const resp = deltaText(baselineDelta(day?.resp, history.map(h => h?.resp)), txt.breathUnit, true);
  const hintColor = (g: boolean | null | undefined) => (g == null ? undefined : g ? GOOD : BAD);
  return <BodyFrame p={P} title={txt.title} image={image} ringValue={zone ? day!.score : null} ringColor={RING_COLORS.recovery} ringLabel={txt.title}
    picked={picked} onPick={setPicked} scoreFor={d => recoveryZone(recoveryOf(d)?.score) ? recoveryOf(d)!.score : null}>
    <View style={[s.card, s.softCard]}>
      <View style={s.cardHead}><Ionicons name="leaf-outline" size={18} color={zone?.color ?? P.accent} /><Text style={[s.cardKicker, { color: zone?.color ?? P.accent }]}>{zone ? zone.label : txt.title}</Text></View>
      <Text style={s.cardTitle}>{zone ? zone.advice : txt.noData}</Text>
      {zone ? null : <Text style={s.body}>{common.wearableHint}</Text>}
    </View>

    <View style={s.metrics}>
      <MetricCard p={P} icon="pulse-outline" color="#2FB872" label={txt.hrv} value={day?.hrv != null ? String(Math.round(day.hrv)) : null} unit="ms" hint={hrv?.text} hintColor={hintColor(hrv?.good)} />
      <MetricCard p={P} icon="heart-outline" color="#E5484D" label={txt.restingHr} value={day?.restingHr != null ? String(Math.round(day.restingHr)) : null} unit="bpm" hint={rhr?.text} hintColor={hintColor(rhr?.good)} />
      <MetricCard p={P} icon="speedometer-outline" color="#6B5BE0" label={txt.breathing} value={day?.resp != null ? String(Math.round(day.resp)) : null} unit={txt.breathUnit} hint={resp?.text} hintColor={hintColor(resp?.good)} />
      <MetricCard p={P} icon="moon-outline" color="#3AA7E8" label={txt.asleep} value={day?.sleepMin != null ? formatDuration(day.sleepMin) : null} />
    </View>

    <View style={[s.card, s.softCard]}>
      <View style={s.cardHead}><Ionicons name="stats-chart-outline" size={18} color={P.accent} /><Text style={[s.cardKicker, { color: P.accent }]}>{common.last7}</Text></View>
      <Text style={s.cardTitle}>{trend.average == null ? common.noDaysThisWeek : txt.average(trend.average)}</Text>
      <View style={s.rule} />
      <WeekBars p={P} bars={trend.bars} average={trend.average} color={P.accent} />
      <View style={{ flexDirection: 'row', gap: 14 }}>
        {[['#2FB872', txt.high], ['#F2A516', txt.medium], ['#E5484D', txt.low]].map(([c, l]) => <View key={l} style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}><View style={{ width: 9, height: 9, borderRadius: 5, backgroundColor: c }} /><Text style={s.small}>{l}</Text></View>)}
      </View>
    </View>
  </BodyFrame>;
}
