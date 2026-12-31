import { useMemo, useState } from 'react';
import { Text, View } from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';
import { BodyFrame, MetricCard, WeekBars, makeBodyStyles, useBodyLook, RING_COLORS } from '../components/body/frame';
import { StressChart } from '../components/body/stress-chart';
import { StressDial } from '../components/body/stress-dial';
import { lastDays, useBody } from '../features/body/data';
import { STRESS_COLORS, STRESS_LABELS, stressBand, stressTone, stressZone } from '../features/body/stress';
import { formatClock, formatDuration, weekdayInitial } from '@/features/sleep/summary';
import { Tween } from '@/components/tween';
import { strings } from '@/i18n';
import { common } from '../components/body/common.strings';

const txt = strings({
  pt: { title: 'Stress', hrvAverage: 'VFC média', hrAverage: 'FC média', noData: 'Sem dados de stress para este dia.', how: 'O stress calcula-se com a variabilidade e a frequência cardíaca ao longo do dia, comparadas com os teus últimos dias. Precisa de alguns dias de dados para conhecer a tua base.', throughDay: 'Stress ao longo do dia', lastReading: (time: string) => `Última leitura às ${time}.`, average: (n: number, level: string) => `Stress médio de ${n} esta semana (${level}).` },
  en: { title: 'Stress', hrvAverage: 'Average HRV', hrAverage: 'Average HR', noData: 'No stress data for this day.', how: 'Stress is worked out from your heart rate variability and heart rate through the day, compared with your recent days. It needs a few days of data to learn your baseline.', throughDay: 'Stress through the day', lastReading: (time: string) => `Last reading at ${time}.`, average: (n: number, level: string) => `Average stress of ${n} this week (${level}).` },
  es: { title: 'Estrés', hrvAverage: 'VFC media', hrAverage: 'FC media', noData: 'No hay datos de estrés de este día.', how: 'El estrés se calcula con la variabilidad y la frecuencia cardíaca a lo largo del día, comparadas con tus últimos días. Necesita algunos días de datos para conocer tu base.', throughDay: 'Estrés a lo largo del día', lastReading: (time: string) => `Última lectura a las ${time}.`, average: (n: number, level: string) => `Estrés medio de ${n} esta semana (${level}).` },
  fr: { title: 'Stress', hrvAverage: 'VFC moyenne', hrAverage: 'FC moyenne', noData: 'Aucune donnée de stress pour ce jour.', how: 'Le stress est calculé à partir de la variabilité et de la fréquence cardiaque au fil de la journée, comparées à tes derniers jours. Il faut quelques jours de données pour connaître ta base.', throughDay: 'Stress au fil de la journée', lastReading: (time: string) => `Dernière mesure à ${time}.`, average: (n: number, level: string) => `Stress moyen de ${n} cette semaine (${level}).` },
  de: { title: 'Stress', hrvAverage: 'Mittlere HFV', hrAverage: 'Mittlerer Puls', noData: 'Keine Stressdaten für diesen Tag.', how: 'Stress wird aus der Herzfrequenzvariabilität und der Herzfrequenz im Tagesverlauf berechnet, verglichen mit deinen letzten Tagen. Dafür braucht es ein paar Tage Daten, um deinen Grundwert zu kennen.', throughDay: 'Stress im Tagesverlauf', lastReading: (time: string) => `Letzte Messung um ${time}.`, average: (n: number, level: string) => `Diese Woche im Schnitt Stress ${n} (${level}).` },
  it: { title: 'Stress', hrvAverage: 'VFC media', hrAverage: 'FC media', noData: 'Nessun dato sullo stress per questo giorno.', how: 'Lo stress si calcola con la variabilità e la frequenza cardiaca durante la giornata, confrontate con i tuoi ultimi giorni. Servono alcuni giorni di dati per conoscere la tua base.', throughDay: 'Stress durante la giornata', lastReading: (time: string) => `Ultima lettura alle ${time}.`, average: (n: number, level: string) => `Stress medio di ${n} questa settimana (${level}).` },
});

export default function StressScreen() {
  const { p: P, image } = useBodyLook('stress');
  const { stressOf, dayOf } = useBody();
  const s = useMemo(() => makeBodyStyles(P), [P]);
  const [picked, setPicked] = useState(() => new Date());
  const [readout, setReadout] = useState<string | null>(null);
  const [scrubbing, setScrubbing] = useState(false);
  const day = dayOf(picked);
  const stress = stressOf(picked);
  const zone = stressZone(stress?.avg);

  const total = stress ? stress.minutes.low + stress.minutes.mid + stress.minutes.high : 0;
  const week = lastDays(picked, 7).map(date => ({ date, avg: stressOf(date)?.avg ?? null }));
  const present = week.filter(w => w.avg != null).map(w => w.avg as number);
  const weekAvg = present.length ? Math.round(present.reduce((a, b) => a + b, 0) / present.length) : null;
  const bars = week.map(w => ({ initial: weekdayInitial(w.date), ratio: w.avg == null ? null : w.avg / 100, color: w.avg == null ? null : STRESS_COLORS[stressBand(w.avg)] }));

  const hero = <StressDial size={240} value={stress ? stress.avg : null} text={P.text} secondary={P.secondaryText} face={P.light ? '#FBFCFE' : '#1A2036'} />;
  return <BodyFrame p={P} title={txt.title} image={image} ringValue={null} ringColor={RING_COLORS.recovery} ringLabel={txt.title} hero={hero} scrollEnabled={!scrubbing}
    picked={picked} onPick={setPicked} scoreFor={d => stressOf(d)?.avg ?? null} dayColor={stressTone}>
    <View style={s.metrics}>
      <MetricCard p={P} icon="pulse-outline" color="#2FB872" label={txt.hrvAverage} value={stress?.hrvAvg != null ? String(stress.hrvAvg) : day?.hrv != null ? String(day.hrv) : null} unit="ms" />
      <MetricCard p={P} icon="heart" color="#E5484D" label={txt.hrAverage} value={stress?.hrAvg != null ? String(stress.hrAvg) : null} unit="bpm" />
    </View>

    <View style={[s.card, s.softCard]}>
      <View style={s.cardHead}><Ionicons name="happy-outline" size={18} color={zone?.color ?? P.accent} /><Text style={[s.cardKicker, { color: zone?.color ?? P.accent }]}>{zone ? zone.label : txt.title}</Text></View>
      <Text style={s.cardTitle}>{zone ? zone.advice : txt.noData}</Text>
      {zone ? null : <Text style={s.body}>{txt.how}</Text>}
    </View>

    {stress ? <>
      <View style={[s.card, s.softCard]}>
        <View style={s.cardHead}><Ionicons name="analytics-outline" size={18} color={P.accent} /><Text style={[s.cardKicker, { color: P.accent }]}>{txt.throughDay}</Text></View>
        <Text style={s.cardTitle} numberOfLines={1}>{readout ?? txt.lastReading(formatClock(stress.lastMinute))}</Text>
        <StressChart p={P} day={stress} onReadout={setReadout} onTouching={setScrubbing} />
      </View>

      <View style={{ gap: 10 }}>
        {(['high', 'mid', 'low'] as const).map(b => {
          const mins = stress.minutes[b];
          const share = total ? mins / total : 0;
          return <View key={b} style={[s.softCard, { paddingVertical: 14, paddingHorizontal: 16, flexDirection: 'row', alignItems: 'center', gap: 12 }]}>
            <Text style={[s.rowLabel, { flex: 0, width: 78 }]}>{STRESS_LABELS[b]}</Text>
            <View style={[s.track, { flex: 1 }]}><Tween value={Math.max(share > 0 ? 4 : 0, share * 100)}>{shown => <View style={[s.fill, { width: `${shown}%`, backgroundColor: STRESS_COLORS[b] }]} />}</Tween></View>
            <Text style={[s.rowValue, { width: 44, textAlign: 'right' }]}>{Math.round(share * 100)}%</Text>
            <Text style={[s.small, { width: 62, textAlign: 'right' }]}>{formatDuration(mins)}</Text>
          </View>;
        })}
      </View>
    </> : null}

    <View style={[s.card, s.softCard]}>
      <View style={s.cardHead}><Ionicons name="stats-chart-outline" size={18} color={P.accent} /><Text style={[s.cardKicker, { color: P.accent }]}>{common.last7}</Text></View>
      <Text style={s.cardTitle}>{weekAvg == null ? common.noDaysThisWeek : txt.average(weekAvg, STRESS_LABELS[stressBand(weekAvg)].toLowerCase())}</Text>
      <View style={s.rule} />
      <WeekBars p={P} bars={bars} average={weekAvg} color={P.accent} />
      <View style={{ flexDirection: 'row', gap: 14 }}>
        {(['low', 'mid', 'high'] as const).map(b => <View key={b} style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}><View style={{ width: 9, height: 9, borderRadius: 5, backgroundColor: STRESS_COLORS[b] }} /><Text style={s.small}>{STRESS_LABELS[b]}</Text></View>)}
      </View>
    </View>

  </BodyFrame>;
}
