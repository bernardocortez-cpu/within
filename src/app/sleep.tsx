import { useState } from 'react';
import { Image, Pressable, StyleSheet, Text, View, ScrollView } from 'react-native';
import { LinearGradient as Fade } from 'expo-linear-gradient';
import { goBack } from '@/lib/go-back';
import { StatusBar } from 'expo-status-bar';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Ionicons from '@expo/vector-icons/Ionicons';
import { useBody, type NightData as Night } from '../features/body/data';
import { clampPercent, consistency, formatClock, formatDuration, nightSummary, stars, weekSummary, type NightSummary, type Stage } from '../features/sleep/summary';
import { HypnogramNative } from '../components/hypnogram-native';
import Svg, { Circle } from 'react-native-svg';
import { RingArc } from '../components/ring-arc';
import { Tween } from '@/components/tween';
import { locale, strings } from '@/i18n';
import { BodyCalendar, sameDay } from '../components/body/calendar';
import { common } from '../components/body/common.strings';
import { stageNames } from '../components/body/sleep-stages.strings';

const s = strings({
  pt: {
    title: 'Sono', heartRate: 'Frequência cardíaca', hrv: 'Variabilidade (VFC)', spo2: 'Oxigénio no sangue', breathing: 'Respiração', breathUnit: 'resp/min', latency: 'Tempo a adormecer', awakenings: 'Despertares', times: 'vezes', time: 'vez',
    noQuality: 'Sem dados de qualidade do sono', quality: 'Qualidade', sleptFrom: (from: string, to: string) => `Dormiste das ${from} às ${to}.`,
    inBed: 'Tempo na cama', asleep: 'Tempo a dormir', stages: 'Fases do sono', noNight: 'Sem dados de sono para esta noite.', points: 'pontos', scoreParts: 'O que conta na pontuação',
    consistency: 'Consistência', fewNights: 'Ainda não há noites suficientes para ver a tua consistência.', noBedtime: 'Sem registo da hora de deitar nesta noite.', averageBedtime: 'Hora média de deitar', lastNightBedtime: 'Hora de deitar de ontem', thatNightBedtime: 'Hora de deitar nessa noite',
    noNightsWeek: 'Ainda não há noites registadas esta semana.', asleepAverage: 'Tempo a dormir (média)',
  },
  en: {
    title: 'Sleep', heartRate: 'Heart rate', hrv: 'Variability (HRV)', spo2: 'Blood oxygen', breathing: 'Breathing', breathUnit: 'br/min', latency: 'Time to fall asleep', awakenings: 'Awakenings', times: 'times', time: 'time',
    noQuality: 'No sleep quality data', quality: 'Quality', sleptFrom: (from: string, to: string) => `You slept from ${from} to ${to}.`,
    inBed: 'Time in bed', asleep: 'Time asleep', stages: 'Sleep stages', noNight: 'No sleep data for this night.', points: 'points', scoreParts: 'What goes into your score',
    consistency: 'Consistency', fewNights: 'Not enough nights yet to see your consistency.', noBedtime: 'No bedtime recorded for this night.', averageBedtime: 'Average bedtime', lastNightBedtime: 'Last night’s bedtime', thatNightBedtime: 'Bedtime that night',
    noNightsWeek: 'No nights recorded this week yet.', asleepAverage: 'Time asleep (average)',
  },
  es: {
    title: 'Sueño', heartRate: 'Frecuencia cardíaca', hrv: 'Variabilidad (VFC)', spo2: 'Oxígeno en sangre', breathing: 'Respiración', breathUnit: 'resp/min', latency: 'Tiempo en dormirte', awakenings: 'Despertares', times: 'veces', time: 'vez',
    noQuality: 'Sin datos de calidad del sueño', quality: 'Calidad', sleptFrom: (from: string, to: string) => `Dormiste de ${from} a ${to}.`,
    inBed: 'Tiempo en cama', asleep: 'Tiempo dormido', stages: 'Fases del sueño', noNight: 'No hay datos de sueño de esta noche.', points: 'puntos', scoreParts: 'Qué cuenta en la puntuación',
    consistency: 'Regularidad', fewNights: 'Todavía no hay noches suficientes para ver tu regularidad.', noBedtime: 'No hay registro de la hora de acostarte esta noche.', averageBedtime: 'Hora media de acostarte', lastNightBedtime: 'Anoche te acostaste', thatNightBedtime: 'Te acostaste esa noche',
    noNightsWeek: 'Todavía no hay noches registradas esta semana.', asleepAverage: 'Tiempo dormido (media)',
  },
  fr: {
    title: 'Sommeil', heartRate: 'Fréquence cardiaque', hrv: 'Variabilité (VFC)', spo2: 'Oxygène dans le sang', breathing: 'Respiration', breathUnit: 'resp/min', latency: 'Endormissement', awakenings: 'Réveils', times: 'fois', time: 'fois',
    noQuality: 'Aucune donnée sur la qualité du sommeil', quality: 'Qualité', sleptFrom: (from: string, to: string) => `Tu as dormi de ${from} à ${to}.`,
    inBed: 'Temps au lit', asleep: 'Temps de sommeil', stages: 'Phases du sommeil', noNight: 'Aucune donnée de sommeil pour cette nuit.', points: 'points', scoreParts: 'Ce qui compte dans le score',
    consistency: 'Régularité', fewNights: 'Pas encore assez de nuits pour voir ta régularité.', noBedtime: 'Heure du coucher non enregistrée pour cette nuit.', averageBedtime: 'Coucher moyen', lastNightBedtime: 'Coucher d’hier soir', thatNightBedtime: 'Coucher cette nuit-là',
    noNightsWeek: 'Aucune nuit enregistrée cette semaine pour l’instant.', asleepAverage: 'Temps de sommeil (moyenne)',
  },
  de: {
    title: 'Schlaf', heartRate: 'Herzfrequenz', hrv: 'Variabilität (HFV)', spo2: 'Sauerstoff im Blut', breathing: 'Atmung', breathUnit: '/min', latency: 'Einschlafzeit', awakenings: 'Aufwachen', times: 'Mal', time: 'Mal',
    noQuality: 'Keine Daten zur Schlafqualität', quality: 'Qualität', sleptFrom: (from: string, to: string) => `Du hast von ${from} bis ${to} geschlafen.`,
    inBed: 'Zeit im Bett', asleep: 'Schlafzeit', stages: 'Schlafphasen', noNight: 'Keine Schlafdaten für diese Nacht.', points: 'Punkte', scoreParts: 'Was in die Wertung einfließt',
    consistency: 'Regelmäßigkeit', fewNights: 'Noch nicht genug Nächte, um deine Regelmäßigkeit zu sehen.', noBedtime: 'Für diese Nacht wurde keine Schlafenszeit erfasst.', averageBedtime: 'Mittlere Schlafenszeit', lastNightBedtime: 'Schlafenszeit gestern', thatNightBedtime: 'In dieser Nacht',
    noNightsWeek: 'Diese Woche sind noch keine Nächte erfasst.', asleepAverage: 'Schlafzeit (Schnitt)',
  },
  it: {
    title: 'Sonno', heartRate: 'Frequenza cardiaca', hrv: 'Variabilità (VFC)', spo2: 'Ossigeno nel sangue', breathing: 'Respirazione', breathUnit: 'atti/min', latency: 'Tempo per dormire', awakenings: 'Risvegli', times: 'volte', time: 'volta',
    noQuality: 'Nessun dato sulla qualità del sonno', quality: 'Qualità', sleptFrom: (from: string, to: string) => `Hai dormito dalle ${from} alle ${to}.`,
    inBed: 'Tempo a letto', asleep: 'Tempo di sonno', stages: 'Fasi del sonno', noNight: 'Nessun dato sul sonno per questa notte.', points: 'punti', scoreParts: 'Cosa conta nel punteggio',
    consistency: 'Regolarità', fewNights: 'Non ci sono ancora abbastanza notti per vedere la tua regolarità.', noBedtime: 'Nessun orario registrato per questa notte.', averageBedtime: 'Orario medio a letto', lastNightBedtime: 'A letto ieri sera', thatNightBedtime: 'A letto quella notte',
    noNightsWeek: 'Non ci sono ancora notti registrate questa settimana.', asleepAverage: 'Tempo di sonno (media)',
  },
});

/** The Sleep screen is always night-themed (photo background, glass cards), whatever the app theme is. */
const theme = {
  text: '#FFFFFF',
  secondaryText: 'rgba(255,255,255,0.64)',
  border: 'rgba(255,255,255,0.16)',
  subtleSurface: 'rgba(255,255,255,0.12)',
};
const glass = { backgroundColor: 'rgba(255,255,255,0.08)', borderWidth: 1, borderColor: 'rgba(255,255,255,0.13)' } as const;

const SLEEP = '#A99BFF';
const STAGES = {
  awake: { label: stageNames.awake, color: '#FFB020', row: 0 },
  rem: { label: stageNames.rem, color: '#FF7A90', row: 1 },
  light: { label: stageNames.light, color: '#9B8CFF', row: 2 },
  deep: { label: stageNames.deep, color: '#5B47E0', row: 3 },
} as const;
type MetricKey = 'hr' | 'hrv' | 'spo2' | 'resp' | 'latency' | 'awakenings';
const METRICS: { key: MetricKey; label: string; unit: string; icon: 'heart-outline' | 'pulse-outline' | 'water-outline' | 'speedometer-outline' | 'time-outline' | 'eye-outline'; color: string }[] = [
  { key: 'hr', label: s.heartRate, unit: 'bpm', icon: 'heart-outline', color: '#FF5C7A' },
  { key: 'hrv', label: s.hrv, unit: 'ms', icon: 'pulse-outline', color: '#34C77B' },
  { key: 'spo2', label: s.spo2, unit: '%', icon: 'water-outline', color: '#3AA7E8' },
  { key: 'resp', label: s.breathing, unit: s.breathUnit, icon: 'speedometer-outline', color: '#7C66FF' },
  { key: 'latency', label: s.latency, unit: 'min', icon: 'time-outline', color: '#FFB020' },
  { key: 'awakenings', label: s.awakenings, unit: s.times, icon: 'eye-outline', color: '#FF7A90' },
];

function ScoreRing({ value }: { value: number | null }) {
  const styles = baseStyles;
  const outer = 236;
  const size = 196;
  const stroke = 22;
  const r = (size - stroke) / 2;
  return <View style={[styles.disc, { width: outer, height: outer, borderRadius: outer / 2 }]}>
    <Svg width={size} height={size} style={{ position: 'absolute' }}>
      <Circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="rgba(255,255,255,0.16)" strokeWidth={stroke} />
      {value == null || value <= 0 ? null : <RingArc cx={size / 2} cy={size / 2} r={r} stroke={stroke} value={value} color="#7C66FF" />}
    </Svg>
    {value == null
      ? <View accessibilityLabel={s.noQuality} style={{ width: 64, height: 20, borderRadius: 10, backgroundColor: 'rgba(255,255,255,0.16)' }} />
      : <>
        <Text style={styles.scoreValue}>{value}<Text style={styles.scoreUnit}>%</Text></Text>
        <Text style={styles.scoreLabel}>{s.quality}</Text>
      </>}
  </View>;
}

function Hypnogram({ night, sum, onTouching }: { night: Night; sum: NightSummary; onTouching: (on: boolean) => void }) {
  const styles = baseStyles;
  const segs = night.segments.filter(x => x.minutes > 0);
  const order = Object.keys(STAGES) as Stage[];
  const [readout, setReadout] = useState<string | null>(null);
  return <View>
    <Text style={styles.cardTitle} numberOfLines={1}>{readout ?? s.sleptFrom(formatClock(sum.startClock), formatClock(sum.endClock))}</Text>
    <View><HypnogramNative onReadout={setReadout} onTouching={onTouching} segments={segs} ticks={sum.ticks} startClock={sum.startClock} /></View>
    <View style={styles.legend}>
      {order.map(k => <View key={k} style={styles.legendItem}><View style={[styles.dot, { backgroundColor: STAGES[k].color }]} /><Text style={styles.small}>{STAGES[k].label}</Text></View>)}
    </View>
  </View>;
}

function StageDonut({ sum }: { sum: NightSummary }) {
  const styles = baseStyles;
  const size = 116;
  const stroke = 16;
  const r = (size - stroke) / 2;
  const c = Math.PI * 2 * r;
  const totals = sum.totals;
  const asleep = sum.asleep;
  const order: Stage[] = ['deep', 'light', 'rem'];
  const offsets = order.map((_, i) => order.slice(0, i).reduce((acc, k) => acc + (totals[k] / asleep) * c, 0));
  return <View style={styles.donutRow}>
    <Svg width={size} height={size}>
      <Tween value={1}>{shown => order.map((k, i) => {
        const len = (totals[k] / asleep) * c;
        return <Circle key={k} cx={size / 2} cy={size / 2} r={r} fill="none" stroke={STAGES[k].color} strokeWidth={stroke} strokeDasharray={`${Math.max(0, len * shown - 3)} ${c}`} strokeDashoffset={-offsets[i] * shown} transform={`rotate(-90 ${size / 2} ${size / 2})`} />;
      })}</Tween>
    </Svg>
    <View style={{ flex: 1, gap: 10 }}>
      {order.map(k => <View key={k} style={styles.stageRow}>
        <View style={[styles.dot, { backgroundColor: STAGES[k].color }]} />
        <Text style={styles.stageLabel}>{STAGES[k].label}</Text>
        <Text style={styles.stageValue}>{formatDuration(totals[k])}</Text>
      </View>)}
    </View>
  </View>;
}

/** The Sleep screen is always dark, so its calendar has its own colours. */
const CALENDAR = { text: '#FFFFFF', secondaryText: 'rgba(255,255,255,0.5)', border: 'rgba(255,255,255,0.14)', accent: '#8FA8FF', dayRing: '#7B5CE0', sheet: '#1C2040', ringTrack: 'rgba(255,255,255,0.1)' };

const shortDate = (d: Date) => `${String(d.getDate()).padStart(2, '0')}/${String(d.getMonth() + 1).padStart(2, '0')}`;
/** "7 h 51 min" with the units in the lighter style of the card. */
function splitDuration(minutes: number) {
  const total = Math.round(minutes);
  const h = Math.floor(total / 60), m = total % 60;
  return <>{h > 0 ? <>{h}<Text style={baseStyles.bigUnit}> h </Text></> : null}{h > 0 && m === 0 ? null : <>{m}<Text style={baseStyles.bigUnit}> min</Text></>}</>;
}

export default function SleepScreen() {
  const styles = baseStyles;
  const { nightOf, nightsOf } = useBody();
  const [picked, setPicked] = useState(() => new Date());
  const [calOpen, setCalOpen] = useState(false);
  const [scrubbing, setScrubbing] = useState(false);
  const isToday = sameDay(picked, new Date());
  const today = (isToday ? common.today : '') + picked.toLocaleDateString(locale, { day: 'numeric', month: 'long' });
  const night = nightOf(picked);
  const sum = night ? nightSummary(night.segments, night.startClock) : null;
  const score = clampPercent(night?.score);
  const nights = nightsOf(picked);
  const cons = consistency(nights);
  const week = weekSummary(nights);
  const insets = useSafeAreaInsets();
  return <View style={styles.root}>
    <StatusBar style="light" />
    <ScrollView scrollEnabled={!scrubbing} contentContainerStyle={{ paddingTop: insets.top + 10, paddingHorizontal: 16, paddingBottom: insets.bottom + 36, gap: 14 }} showsVerticalScrollIndicator={false}>
    <View style={styles.sky} pointerEvents="none">
      <Image source={require('../../assets/images/sleep-night.jpg')} resizeMode="cover" style={styles.skyImage} />
      <Fade colors={['rgba(22,26,56,0)', 'rgba(22,26,56,0.6)', '#161A38']} locations={[0.3, 0.75, 1]} style={StyleSheet.absoluteFill} />
    </View>
    <View style={styles.topBar}>
      <Pressable accessibilityRole="button" accessibilityLabel={common.back} hitSlop={8} onPress={() => goBack()} style={styles.back}><Ionicons name="chevron-back" size={22} color="#FFFFFF" /></Pressable>
      <Text accessibilityRole="header" style={styles.title}>{s.title}</Text>
      <View style={{ width: 44, height: 44 }} pointerEvents="none" />
    </View>
    <Pressable accessibilityRole="button" accessibilityLabel={common.chooseDate} hitSlop={10} onPress={() => setCalOpen(true)} style={styles.dateRow}><Text style={styles.dateText}>{today}</Text><Ionicons name="chevron-down" size={16} color={theme.secondaryText} /></Pressable>
    <BodyCalendar p={CALENDAR} visible={calOpen} selected={picked} onSelect={setPicked} onClose={() => setCalOpen(false)} scoreFor={d => { const n = nightOf(d); return n && nightSummary(n.segments, n.startClock) ? clampPercent(n.score) : null; }} />

    <View style={styles.ringWrap}><ScoreRing value={sum ? score : null} /></View>

    <View style={styles.pair}>
      <View style={[styles.stat, styles.softCard]}>
        <View style={styles.statHead}><Ionicons name="bed-outline" size={16} color={theme.secondaryText} /><Text style={styles.statLabel}>{s.inBed}</Text></View>
        <Text style={styles.statValue}>{sum ? formatDuration(sum.inBed) : '--'}</Text>
      </View>
      <View style={[styles.stat, styles.softCard]}>
        <View style={styles.statHead}><Ionicons name="moon-outline" size={16} color={theme.secondaryText} /><Text style={styles.statLabel}>{s.asleep}</Text></View>
        <Text style={styles.statValue}>{sum ? formatDuration(sum.asleep) : '--'}</Text>
      </View>
    </View>

    <View style={[styles.card, styles.softCard]}>
      <View style={styles.cardHead}><Ionicons name="analytics-outline" size={18} color={SLEEP} /><Text style={[styles.cardKicker, { color: SLEEP }]}>{s.stages}</Text></View>
      {night && sum ? <>
        <Hypnogram night={night} sum={sum} onTouching={setScrubbing} />
      </> : <Text style={styles.cardTitle}>{s.noNight}</Text>}
    </View>

    {night && sum && sum.asleep > 0 ? <View style={[styles.card, styles.softCard]}>
      {score == null ? null : <View style={styles.scoreHead}>
        <View><Text style={styles.big}>{score}<Text style={styles.bigUnit}> {s.points}</Text></Text></View>
        <View style={{ flexDirection: 'row', gap: 2 }}>{stars(score).map((name, i) => <Ionicons key={i} name={name} size={16} color="#FFB020" />)}</View>
      </View>}
      <StageDonut sum={sum} />
    </View> : null}

    {night && sum && night.parts.some(p => p.value != null) ? <View style={[styles.card, styles.softCard]}>
      <View style={styles.cardHead}><Ionicons name="options-outline" size={18} color={SLEEP} /><Text style={[styles.cardKicker, { color: SLEEP }]}>{s.scoreParts}</Text></View>
      {night.parts.map(part => ({ ...part, pct: clampPercent(part.value) })).filter(part => part.pct != null).map(part => <View key={part.label} style={{ gap: 6 }}>
        <View style={styles.between}><Text style={styles.stageLabel}>{part.label}</Text><Text style={styles.stageValue}>{part.pct}%</Text></View>
        <View style={styles.track}><Tween value={part.pct ?? 0}>{shown => <View style={[styles.fill, { width: `${shown}%`, backgroundColor: part.color }]} />}</Tween></View>
      </View>)}
    </View> : null}

    <View style={styles.metrics}>
      {METRICS.map(m => {
        const raw = m.key === 'latency' ? sum?.latency : m.key === 'awakenings' ? sum?.awakenings : night?.metrics[m.key];
        const has = raw != null && Number.isFinite(raw);
        return <View key={m.label} style={[styles.metric, styles.softCard]}>
          <View style={styles.statHead}><Ionicons name={m.icon} size={15} color={m.color} /><Text style={styles.statLabel}>{m.label}</Text></View>
          <Text style={styles.metricValue}>{has ? Math.round(raw as number) : '--'}{has ? <Text style={styles.metricUnit}> {m.key === 'awakenings' && raw === 1 ? s.time : m.unit}</Text> : null}</Text>
        </View>;
      })}
    </View>

    <View style={[styles.card, styles.softCard]}>
      <View style={styles.cardHead}><Ionicons name="bed-outline" size={18} color={SLEEP} /><Text style={[styles.cardKicker, { color: SLEEP }]}>{s.consistency}</Text></View>
      <Text style={styles.cardTitle}>{cons.title ?? (cons.averageClock == null ? s.fewNights : s.noBedtime)}</Text>
      <View style={styles.rule} />
      <View style={styles.pair2}>
        <View><Text style={styles.small}>{s.averageBedtime}</Text><Text style={[styles.bigTime, { color: '#34C77B' }]}>{cons.averageClock == null ? '--:--' : formatClock(cons.averageClock)}</Text></View>
        <View style={{ alignItems: 'flex-end' }}><Text style={styles.small}>{isToday ? s.lastNightBedtime : s.thatNightBedtime}</Text><Text style={[styles.bigTime, { color: SLEEP }]}>{cons.lastClock == null ? '--:--' : formatClock(cons.lastClock)}</Text></View>
      </View>
      <View style={styles.bars}>
        {cons.bars.map((v, i) => <View key={i} style={[styles.bar, { height: v == null ? 6 : 70 * v + 20, backgroundColor: i === cons.bars.length - 1 && v != null ? SLEEP : theme.border, opacity: v == null ? 0.5 : 1 }]} />)}
        {cons.averageBar == null ? null : <View style={[styles.avgLine, { bottom: 70 * cons.averageBar + 20 }]} />}
      </View>
      <View style={styles.timeRow}><Text style={styles.small}>{shortDate(nights[0].date)}</Text><Text style={styles.small}>{shortDate(nights[nights.length - 1].date)}</Text></View>
    </View>

    <View style={[styles.card, styles.softCard]}>
      <View style={styles.cardHead}><Ionicons name="bed-outline" size={18} color={SLEEP} /><Text style={[styles.cardKicker, { color: SLEEP }]}>{s.title}</Text></View>
      <Text style={styles.cardTitle}>{week.title ?? s.noNightsWeek}</Text>
      <View style={styles.rule} />
      <View style={styles.weekRow}>
        <View style={{ width: 120 }}><Text style={styles.small}>{s.asleepAverage}</Text>{week.averageMinutes == null ? <Text style={styles.bigTime}>--</Text> : <Text style={styles.bigTime}>{splitDuration(week.averageMinutes)}</Text>}</View>
        <View style={styles.weekBars}>
          {week.bars.map((w, i) => <View key={i} style={styles.weekCol}>
            <View style={[styles.weekBar, { height: w.ratio == null ? 6 : Math.max(6, 110 * w.ratio), opacity: w.ratio == null ? 0.5 : 1, backgroundColor: i === week.bars.length - 1 && w.ratio != null ? SLEEP : theme.border }]} />
            <Text style={styles.small}>{w.initial}</Text>
          </View>)}
          {week.averageRatio == null ? null : <View style={[styles.avgLine, { bottom: 18 + 110 * week.averageRatio, backgroundColor: SLEEP }]} />}
        </View>
      </View>
    </View>
    </ScrollView>
  </View>;
}

const baseStyles = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#161A38' },
  sky: { position: 'absolute', top: 0, left: 0, right: 0, aspectRatio: 390 / 440, overflow: 'hidden' },
  skyImage: { width: '100%', height: '100%' },
  topBar: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  back: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center', ...glass, backgroundColor: 'rgba(255,255,255,0.12)' },
  title: { color: '#FFFFFF', fontSize: 30, fontWeight: '600', letterSpacing: -1, textAlign: 'center' },
  between: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  track: { height: 8, borderRadius: 4, backgroundColor: theme.subtleSurface, overflow: 'hidden' },
  fill: { height: 8, borderRadius: 4 },
  metrics: { flexDirection: 'row', flexWrap: 'wrap', gap: 12 },
  metric: { width: '48%', flexGrow: 1, padding: 14, gap: 8 },
  metricValue: { color: theme.text, fontSize: 24, fontWeight: '600', letterSpacing: -0.8, fontVariant: ['tabular-nums'] },
  metricUnit: { color: theme.secondaryText, fontSize: 13, fontWeight: '500', letterSpacing: 0 },
  dateRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, marginTop: -12 },
  dateText: { color: theme.secondaryText, fontSize: 15, fontWeight: '500' },
  ringWrap: { alignItems: 'center', paddingVertical: 8 },
  disc: { alignItems: 'center', justifyContent: 'center', ...glass },
  scoreValue: { color: theme.text, fontSize: 52, fontWeight: '600', letterSpacing: -2, fontVariant: ['tabular-nums'] },
  scoreUnit: { fontSize: 24, fontWeight: '500' },
  scoreLabel: { color: theme.secondaryText, fontSize: 14, fontWeight: '500', marginTop: -2 },
  pair: { flexDirection: 'row', gap: 12 },
  stat: { flex: 1, padding: 14, gap: 10 },
  statHead: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  statLabel: { color: theme.secondaryText, fontSize: 13, fontWeight: '500' },
  statValue: { color: theme.text, fontSize: 24, fontWeight: '600', letterSpacing: -0.8, fontVariant: ['tabular-nums'] },
  softCard: { ...glass, borderRadius: 22 },
  card: { padding: 16, gap: 12 },
  cardHead: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  cardKicker: { fontSize: 15, fontWeight: '600', letterSpacing: -0.3 },
  cardTitle: { color: theme.text, fontSize: 18, fontWeight: '600', letterSpacing: -0.5, lineHeight: 24 },
  rule: { height: StyleSheet.hairlineWidth, backgroundColor: theme.border },
  small: { color: theme.secondaryText, fontSize: 12, fontWeight: '500' },
  timeRow: { flexDirection: 'row', justifyContent: 'space-between', marginTop: 4 },
  legend: { flexDirection: 'row', flexWrap: 'wrap', gap: 14, marginTop: 10 },
  legendItem: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  dot: { width: 9, height: 9, borderRadius: 5 },
  scoreHead: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start' },
  big: { color: theme.text, fontSize: 40, fontWeight: '600', letterSpacing: -1.5, fontVariant: ['tabular-nums'] },
  bigUnit: { color: theme.secondaryText, fontSize: 16, fontWeight: '500', letterSpacing: 0 },
  bigTime: { color: theme.text, fontSize: 34, fontWeight: '600', letterSpacing: -1.2, fontVariant: ['tabular-nums'], marginTop: 2 },
  donutRow: { flexDirection: 'row', alignItems: 'center', gap: 18, marginTop: 6 },
  stageRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  stageLabel: { flex: 1, color: theme.text, fontSize: 14, fontWeight: '500' },
  stageValue: { color: theme.text, fontSize: 14, fontWeight: '600', fontVariant: ['tabular-nums'] },
  pair2: { flexDirection: 'row', justifyContent: 'space-between' },
  bars: { height: 100, flexDirection: 'row', alignItems: 'flex-end', gap: 5, marginTop: 8 },
  bar: { flex: 1, borderRadius: 4 },
  avgLine: { position: 'absolute', left: 0, right: 0, height: 3, borderRadius: 2, backgroundColor: '#34C77B' },
  weekRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 8 },
  weekBars: { flex: 1, flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'space-between', height: 130 },
  weekCol: { alignItems: 'center', gap: 6, flex: 1 },
  weekBar: { width: 14, borderRadius: 4 },
});
