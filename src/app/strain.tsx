import { useMemo, useState } from 'react';
import { Text, View } from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';
import { PointerGauge } from '../components/body/linear-gauge';
import { BodyFrame, WeekBars, makeBodyStyles, MetricCard, useBodyLook, RING_COLORS } from '../components/body/frame';
import { lastDays, useBody } from '../features/body/data';
import { strainLevel, targetBand, targetStatus, weekStrain, zoneShares, ZONE_LABELS } from '../features/body/strain';
import { formatDuration } from '../features/sleep/summary';
import { Tween } from '@/components/tween';
import { locale, strings } from '@/i18n';
import { common } from '../components/body/common.strings';

// Workout names are stored in Portuguese (see workoutName in features/health/derive.ts); only what is shown is translated.
const txt = strings({
  pt: {
    title: 'Esforço', noRecovery: 'Sem recuperação registada para comparar com o esforço ideal.', noData: 'Sem dados de esforço para este dia.', ideal: (min: number, max: number) => `Ideal hoje ${min}–${max}%`,
    calories: 'Calorias ativas', steps: 'Passos', activeTime: 'Tempo ativo', maxHr: 'FC máxima', zones: 'Zonas de frequência cardíaca', noZones: 'Sem tempo registado em zonas hoje.', mostTime: (zone: string, time: string) => `Passaste mais tempo na ${zone}: ${time}.`,
    workouts: 'Treinos', noWorkouts: 'Sem treinos registados neste dia.', average: (n: number) => `Esforço médio de ${n}% esta semana.`,
    workoutNames: {} as Record<string, string>,
  },
  en: {
    title: 'Strain', noRecovery: 'No recovery recorded to compare with your ideal strain.', noData: 'No strain data for this day.', ideal: (min: number, max: number) => `Ideal today ${min}–${max}%`,
    calories: 'Active calories', steps: 'Steps', activeTime: 'Active time', maxHr: 'Max HR', zones: 'Heart rate zones', noZones: 'No time recorded in zones today.', mostTime: (zone: string, time: string) => `You spent the most time in ${zone}: ${time}.`,
    workouts: 'Workouts', noWorkouts: 'No workouts recorded on this day.', average: (n: number) => `Average strain of ${n}% this week.`,
    workoutNames: { Corrida: 'Run', Caminhada: 'Walk', Ciclismo: 'Cycling', 'Treino de força': 'Strength training', 'Natação': 'Swimming', 'Caminhada em trilho': 'Hike', Yoga: 'Yoga', 'Treino intervalado': 'Interval training', Treino: 'Workout' } as Record<string, string>,
  },
  es: {
    title: 'Esfuerzo', noRecovery: 'No hay recuperación registrada para comparar con el esfuerzo ideal.', noData: 'No hay datos de esfuerzo de este día.', ideal: (min: number, max: number) => `Ideal hoy ${min}–${max}%`,
    calories: 'Calorías activas', steps: 'Pasos', activeTime: 'Tiempo activo', maxHr: 'FC máxima', zones: 'Zonas de frecuencia cardíaca', noZones: 'Hoy no hay tiempo registrado en zonas.', mostTime: (zone: string, time: string) => `Pasaste más tiempo en la ${zone}: ${time}.`,
    workouts: 'Entrenamientos', noWorkouts: 'No hay entrenamientos registrados este día.', average: (n: number) => `Esfuerzo medio del ${n}% esta semana.`,
    workoutNames: { Corrida: 'Carrera', Caminhada: 'Caminata', Ciclismo: 'Ciclismo', 'Treino de força': 'Entrenamiento de fuerza', 'Natação': 'Natación', 'Caminhada em trilho': 'Senderismo', Yoga: 'Yoga', 'Treino intervalado': 'Entrenamiento por intervalos', Treino: 'Entrenamiento' } as Record<string, string>,
  },
  fr: {
    title: 'Effort', noRecovery: 'Aucune récupération enregistrée à comparer avec ton effort idéal.', noData: 'Aucune donnée d’effort pour ce jour.', ideal: (min: number, max: number) => `Idéal aujourd’hui ${min}–${max} %`,
    calories: 'Calories actives', steps: 'Pas', activeTime: 'Temps actif', maxHr: 'FC maximale', zones: 'Zones de fréquence cardiaque', noZones: 'Aucun temps enregistré dans les zones aujourd’hui.', mostTime: (zone: string, time: string) => `Tu as passé le plus de temps en ${zone} : ${time}.`,
    workouts: 'Entraînements', noWorkouts: 'Aucun entraînement enregistré ce jour-là.', average: (n: number) => `Effort moyen de ${n} % cette semaine.`,
    workoutNames: { Corrida: 'Course', Caminhada: 'Marche', Ciclismo: 'Vélo', 'Treino de força': 'Musculation', 'Natação': 'Natation', 'Caminhada em trilho': 'Randonnée', Yoga: 'Yoga', 'Treino intervalado': 'Entraînement fractionné', Treino: 'Entraînement' } as Record<string, string>,
  },
  de: {
    title: 'Belastung', noRecovery: 'Keine Erholung erfasst, um sie mit der idealen Belastung zu vergleichen.', noData: 'Keine Belastungsdaten für diesen Tag.', ideal: (min: number, max: number) => `Ideal heute ${min}–${max} %`,
    calories: 'Aktivkalorien', steps: 'Schritte', activeTime: 'Aktive Zeit', maxHr: 'Max. Puls', zones: 'Herzfrequenzzonen', noZones: 'Heute wurde keine Zeit in den Zonen erfasst.', mostTime: (zone: string, time: string) => `Am längsten warst du in ${zone}: ${time}.`,
    workouts: 'Trainings', noWorkouts: 'An diesem Tag wurden keine Trainings erfasst.', average: (n: number) => `Diese Woche im Schnitt ${n} % Belastung.`,
    workoutNames: { Corrida: 'Lauf', Caminhada: 'Spaziergang', Ciclismo: 'Radfahren', 'Treino de força': 'Krafttraining', 'Natação': 'Schwimmen', 'Caminhada em trilho': 'Wanderung', Yoga: 'Yoga', 'Treino intervalado': 'Intervalltraining', Treino: 'Training' } as Record<string, string>,
  },
  it: {
    title: 'Sforzo', noRecovery: 'Nessun recupero registrato da confrontare con lo sforzo ideale.', noData: 'Nessun dato sullo sforzo per questo giorno.', ideal: (min: number, max: number) => `Ideale oggi ${min}–${max}%`,
    calories: 'Calorie attive', steps: 'Passi', activeTime: 'Tempo attivo', maxHr: 'FC massima', zones: 'Zone di frequenza cardiaca', noZones: 'Oggi non è stato registrato tempo nelle zone.', mostTime: (zone: string, time: string) => `Hai passato più tempo in ${zone}: ${time}.`,
    workouts: 'Allenamenti', noWorkouts: 'Nessun allenamento registrato in questo giorno.', average: (n: number) => `Sforzo medio del ${n}% questa settimana.`,
    workoutNames: { Corrida: 'Corsa', Caminhada: 'Camminata', Ciclismo: 'Ciclismo', 'Treino de força': 'Allenamento di forza', 'Natação': 'Nuoto', 'Caminhada em trilho': 'Escursione', Yoga: 'Yoga', 'Treino intervalado': 'Allenamento a intervalli', Treino: 'Allenamento' } as Record<string, string>,
  },
});

/** Below / within / above the ideal effort for today. */
const STATUS_COLORS = { below: '#3AA7E8', within: '#2FB872', above: '#E5484D' } as const;
const ZONE_COLORS = ['#9AD0F5', '#3AA7E8', '#2FB872', '#F2A516', '#E5484D'];
const num = (v: number | null | undefined) => (v != null && Number.isFinite(v) ? Math.round(v).toLocaleString(locale) : null);

export default function StrainScreen() {
  const { p: P, image } = useBodyLook('strain');
  const { recoveryOf, strainOf } = useBody();
  const s = useMemo(() => makeBodyStyles(P), [P]);
  const [picked, setPicked] = useState(() => new Date());
  const day = strainOf(picked);
  const level = strainLevel(day?.score);
  const band = targetBand(recoveryOf(picked)?.score);
  const status = targetStatus(day?.score, band);
  const zones = zoneShares(day?.zones ?? []);
  const week = weekStrain(lastDays(picked, 7).map(date => ({ date, score: strainOf(date)?.score ?? null })));
  const color = level?.color ?? P.accent;
  return <BodyFrame p={P} title={txt.title} image={image} ringValue={level ? day!.score : null} ringColor={RING_COLORS.strain} ringLabel={txt.title}
    picked={picked} onPick={setPicked} scoreFor={d => { const x = strainOf(d); return x && strainLevel(x.score) ? x.score : null; }}>
    <View style={[s.card, s.softCard]}>
      <View style={s.cardHead}><Ionicons name="flame-outline" size={18} color={color} /><Text style={[s.cardKicker, { color }]}>{level ? level.label : txt.title}</Text></View>
      <Text style={s.cardTitle}>{status ? status.text : level ? txt.noRecovery : txt.noData}</Text>
      {level ? null : <Text style={s.body}>{common.wearableHint}</Text>}
      {band && day ? <Tween value={day.score}>{shown => <PointerGauge value={shown} zones={[{ from: 0, to: band.min, color: STATUS_COLORS.below }, { from: band.min, to: band.max, color: STATUS_COLORS.within }, { from: band.max, to: 100, color: STATUS_COLORS.above }]} color={status ? STATUS_COLORS[status.key] : P.text} label={txt.ideal(band.min, band.max)} valueText={`${day.score}%`} textColor={P.text} mutedColor={P.secondaryText} />}</Tween> : null}
    </View>

    <View style={s.metrics}>
      <MetricCard p={P} icon="flame-outline" color="#F26B1D" label={txt.calories} value={num(day?.activeKcal)} unit="kcal" />
      <MetricCard p={P} icon="footsteps-outline" color="#2FB872" label={txt.steps} value={num(day?.steps)} />
      <MetricCard p={P} icon="timer-outline" color="#3AA7E8" label={txt.activeTime} value={day?.activeMin != null ? formatDuration(day.activeMin) : null} />
      <MetricCard p={P} icon="heart-outline" color="#E5484D" label={txt.maxHr} value={num(day?.maxHr)} unit="bpm" />
    </View>

    <View style={[s.card, s.softCard]}>
      <View style={s.cardHead}><Ionicons name="pulse-outline" size={18} color={P.accent} /><Text style={[s.cardKicker, { color: P.accent }]}>{txt.zones}</Text></View>
      <Text style={s.cardTitle}>{zones.dominant == null ? txt.noZones : txt.mostTime(ZONE_LABELS[zones.dominant], formatDuration(zones.minutes[zones.dominant]))}</Text>
      {ZONE_LABELS.map((label, i) => <View key={label} style={{ gap: 6 }}>
        <View style={s.between}><Text style={s.rowLabel}>{label}</Text><Text style={s.rowValue}>{zones.total ? formatDuration(zones.minutes[i]) : '--'}</Text></View>
        <View style={s.track}><Tween value={zones.shares[i] * 100}>{shown => <View style={[s.fill, { width: `${shown}%`, backgroundColor: ZONE_COLORS[i] }]} />}</Tween></View>
      </View>)}
    </View>

    <View style={[s.card, s.softCard]}>
      <View style={s.cardHead}><Ionicons name="barbell-outline" size={18} color={P.accent} /><Text style={[s.cardKicker, { color: P.accent }]}>{txt.workouts}</Text></View>
      {day && day.workouts.length ? day.workouts.map((w, i) => <View key={`${w.name}-${i}`} style={s.between}>
        <View><Text style={s.cardTitle}>{txt.workoutNames[w.name] ?? w.name}</Text><Text style={s.small}>{formatDuration(w.minutes)} · {w.kcal} kcal</Text></View>
      </View>) : <Text style={s.cardTitle}>{txt.noWorkouts}</Text>}
    </View>

    <View style={[s.card, s.softCard]}>
      <View style={s.cardHead}><Ionicons name="stats-chart-outline" size={18} color={P.accent} /><Text style={[s.cardKicker, { color: P.accent }]}>{common.last7}</Text></View>
      <Text style={s.cardTitle}>{week.average == null ? common.noDaysThisWeek : txt.average(week.average)}</Text>
      <View style={s.rule} />
      <WeekBars p={P} bars={week.bars} average={week.average} color={RING_COLORS.strain} />
    </View>
  </BodyFrame>;
}
