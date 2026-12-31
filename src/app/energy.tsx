import Ionicons from '@expo/vector-icons/Ionicons';
import { useMemo, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { BodyFrame, WeekBars, makeBodyStyles, type BodyPalette } from '../components/body/frame';
import { common } from '../components/body/common.strings';
import { EnergyGraph } from '../components/energy/energy-graph';
import { Battery } from '../components/energy/battery';
import { energyTone } from '../components/energy/tone';
import { lastDays, useBody } from '../features/body/data';
import type { EnergyEvent } from '../features/energy/types';
import { formatClock, weekdayInitial } from '../features/sleep/summary';
import { useAppThemeContext } from '@/theme/app-theme';
import { strings } from '@/i18n';

const txt = strings({
  pt: { yourDay: "O teu dia", stressAll: "Stress", stretches: (n: number, t: string) => `${n} períodos · maior ${t}`, now: "Agora", title: "Energia", charged: "Total carregado", drained: "Total gasto", level: "Nível de energia", graph: "Energia, carregamento e stress ao longo do dia", use: "Uso de energia", sleep: "Sono", stress: "Período de stress", activity: "Esforço", rest: "Descanso calmo", awake: "Tempo acordado", allDay: "Ao longo do dia", none: "Ainda nada a mostrar neste dia.", noData: "Sem dados suficientes para estimar a energia deste dia.", extra: "Energia acima do habitual", below: "Energia abaixo do habitual", usual: "Dentro do habitual", learning: "A aprender o teu habitual", week: "Fim de cada dia, últimos 7", extraText: (n: number, t: string) => `Às ${t} estás ${n} pontos acima do teu habitual a esta hora.`, belowText: (n: number, t: string) => `Às ${t} estás ${n} pontos abaixo do teu habitual a esta hora.`, usualText: (t: string) => `Às ${t} estás como de costume a esta hora.`, learningText: 'São precisos pelo menos 3 dias com dados para comparar com o teu habitual.' },
  en: { yourDay: "Your day", stressAll: "Stress", stretches: (n: number, t: string) => `${n} stretches · biggest ${t}`, now: "Now", title: "Energy", charged: "Total charged", drained: "Total spent", level: "Energy level", graph: "Energy, charging and stress through the day", use: "Energy use", sleep: "Sleep", stress: "Stressful stretch", activity: "Strain", rest: "Calm rest", awake: "Time awake", allDay: "Through the day", none: "Nothing to show on this day yet.", noData: "Not enough data to estimate the energy of this day.", extra: "More energy than usual", below: "Less energy than usual", usual: "About your usual", learning: "Learning what is usual for you", week: "End of each day, last 7", extraText: (n: number, t: string) => `At ${t} you are ${n} points above your usual for this time.`, belowText: (n: number, t: string) => `At ${t} you are ${n} points below your usual for this time.`, usualText: (t: string) => `At ${t} you are as usual for this time.`, learningText: 'At least 3 days with data are needed to compare with your usual.' },
  es: { yourDay: "Tu día", stressAll: "Estrés", stretches: (n: number, t: string) => `${n} periodos · el mayor ${t}`, now: "Ahora", title: "Energía", charged: "Total cargado", drained: "Total gastado", level: "Nivel de energía", graph: "Energía, carga y estrés a lo largo del día", use: "Uso de energía", sleep: "Sueño", stress: "Periodo de estrés", activity: "Esfuerzo", rest: "Descanso tranquilo", awake: "Tiempo despierto", allDay: "A lo largo del día", none: "Todavía no hay nada de este día.", noData: "No hay datos suficientes para estimar la energía de este día.", extra: "Más energía de lo habitual", below: "Menos energía de lo habitual", usual: "Dentro de lo habitual", learning: "Aprendiendo tu nivel habitual", week: "Final de cada día, últimos 7", extraText: (n: number, t: string) => `A las ${t} estás ${n} puntos por encima de lo habitual a esta hora.`, belowText: (n: number, t: string) => `A las ${t} estás ${n} puntos por debajo de lo habitual a esta hora.`, usualText: (t: string) => `A las ${t} estás como siempre a esta hora.`, learningText: 'Hacen falta al menos 3 días con datos para comparar con lo habitual.' },
  fr: { yourDay: "Ta journée", stressAll: "Stress", stretches: (n: number, t: string) => `${n} périodes · la plus forte ${t}`, now: "Maintenant", title: "Énergie", charged: "Total rechargé", drained: "Total dépensé", level: "Niveau d’énergie", graph: "Énergie, recharge et stress au fil de la journée", use: "Utilisation de l’énergie", sleep: "Sommeil", stress: "Période de stress", activity: "Effort", rest: "Repos au calme", awake: "Temps éveillé", allDay: "Au fil de la journée", none: "Rien à afficher pour ce jour.", noData: "Pas assez de données pour estimer l’énergie de ce jour.", extra: "Plus d’énergie que d’habitude", below: "Moins d’énergie que d’habitude", usual: "Dans tes habitudes", learning: "Apprentissage de tes habitudes", week: "Fin de chaque jour, 7 derniers", extraText: (n: number, t: string) => `À ${t}, tu es ${n} points au-dessus de ton habitude à cette heure.`, belowText: (n: number, t: string) => `À ${t}, tu es ${n} points en dessous de ton habitude à cette heure.`, usualText: (t: string) => `À ${t}, tu es comme d’habitude à cette heure.`, learningText: 'Il faut au moins 3 jours de données pour comparer avec ton habitude.' },
  de: { yourDay: "Dein Tag", stressAll: "Stress", stretches: (n: number, t: string) => `${n} Phasen · größte ${t}`, now: "Jetzt", title: "Energie", charged: "Insgesamt geladen", drained: "Insgesamt verbraucht", level: "Energieniveau", graph: "Energie, Laden und Stress im Tagesverlauf", use: "Energieverbrauch", sleep: "Schlaf", stress: "Stressphase", activity: "Belastung", rest: "Ruhige Pause", awake: "Wachzeit", allDay: "Im Tagesverlauf", none: "Für diesen Tag gibt es noch nichts.", noData: "Nicht genug Daten, um die Energie dieses Tages zu schätzen.", extra: "Mehr Energie als sonst", below: "Weniger Energie als sonst", usual: "Wie gewohnt", learning: "Dein Normalwert wird noch gelernt", week: "Ende jedes Tages, letzte 7", extraText: (n: number, t: string) => `Um ${t} liegst du ${n} Punkte über deinem Schnitt für diese Uhrzeit.`, belowText: (n: number, t: string) => `Um ${t} liegst du ${n} Punkte unter deinem Schnitt für diese Uhrzeit.`, usualText: (t: string) => `Um ${t} bist du für diese Uhrzeit wie gewohnt.`, learningText: 'Zum Vergleichen braucht es mindestens 3 Tage mit Daten.' },
  it: { yourDay: "La tua giornata", stressAll: "Stress", stretches: (n: number, t: string) => `${n} periodi · il maggiore ${t}`, now: "Adesso", title: "Energia", charged: "Totale ricaricato", drained: "Totale speso", level: "Livello di energia", graph: "Energia, ricarica e stress durante la giornata", use: "Uso dell’energia", sleep: "Sonno", stress: "Periodo di stress", activity: "Sforzo", rest: "Riposo tranquillo", awake: "Tempo da sveglio", allDay: "Durante la giornata", none: "Ancora niente da mostrare per questo giorno.", noData: "Dati insufficienti per stimare l’energia di questo giorno.", extra: "Più energia del solito", below: "Meno energia del solito", usual: "Nella tua norma", learning: "Sto imparando la tua norma", week: "Fine di ogni giorno, ultimi 7", extraText: (n: number, t: string) => `Alle ${t} sei ${n} punti sopra la tua norma a quest’ora.`, belowText: (n: number, t: string) => `Alle ${t} sei ${n} punti sotto la tua norma a quest’ora.`, usualText: (t: string) => `Alle ${t} sei come al solito a quest’ora.`, learningText: 'Servono almeno 3 giorni con dati per confrontare con la tua norma.' },
});

const LIGHT: BodyPalette = { light: true, root: '#F3EEF3', text: '#2A2233', secondaryText: 'rgba(42,34,51,0.62)', border: 'rgba(42,34,51,0.14)', subtle: 'rgba(42,34,51,0.09)', glass: 'rgba(255,255,255,0.66)', glassBorder: 'rgba(255,255,255,0.88)', accent: '#B4638F', fade: '243,238,243', sheet: '#FAF7FA', ringTrack: 'rgba(42,34,51,0.10)' };
const DARK: BodyPalette = { light: false, root: '#14121F', text: '#EFEDF8', secondaryText: 'rgba(239,237,248,0.64)', border: 'rgba(255,255,255,0.12)', subtle: 'rgba(255,255,255,0.10)', glass: 'rgba(255,255,255,0.08)', glassBorder: 'rgba(255,255,255,0.14)', accent: '#C3A6FF', fade: '20,18,31', sheet: '#1D1A2B', ringTrack: 'rgba(255,255,255,0.10)' };

const UP = '#3FB950';
const DOWN = '#E5484D';
const NIGHT = '#7C8CFF';
const ICONS: Record<EnergyEvent['key'] | 'awake', [keyof typeof Ionicons.glyphMap, string]> = {
  sleep: ['moon', NIGHT], stress: ['pulse', '#F2A516'], activity: ['flame', '#E5484D'], rest: ['leaf', UP], awake: ['sunny', '#F2A516'],
};
/** Points away from the usual level before it is worth saying. */
const NOTABLE = 5;

export default function EnergyScreen() {
  const { scheme } = useAppThemeContext();
  const dark = scheme === 'dark';
  const p = dark ? DARK : LIGHT;
  const s = useMemo(() => makeBodyStyles(p), [p]);
  const { energyOf } = useBody();
  const [picked, setPicked] = useState(() => new Date());
  const [scrubbing, setScrubbing] = useState(false);
  const [read, setRead] = useState<{ minute: number; level: number } | null>(null);

  const energy = energyOf(picked);
  const shownAt = energy ? energy.lastMinute : 0;
  // The level at the same time of day over the last week, on the days that reach it.
  const before = energy ? lastDays(new Date(picked.getFullYear(), picked.getMonth(), picked.getDate() - 1), 7).flatMap(date => {
    const point = energyOf(date)?.points.findLast(x => x.value != null && x.m < shownAt);
    return point?.value == null ? [] : [point.value];
  }) : [];
  const difference = energy && before.length >= 3 ? Math.round(energy.current - before.reduce((a, v) => a + v, 0) / before.length) : null;
  const insight = difference == null ? [txt.learning, txt.learningText]
    : difference >= NOTABLE ? [txt.extra, txt.extraText(difference, formatClock(shownAt))]
      : difference <= -NOTABLE ? [txt.below, txt.belowText(-difference, formatClock(shownAt))]
        : [txt.usual, txt.usualText(formatClock(shownAt))];

  const week = lastDays(picked, 7).map(date => ({ date, value: energyOf(date)?.current ?? null }));
  const present = week.flatMap(w => (w.value == null ? [] : [w.value]));
  const average = present.length ? Math.round(present.reduce((a, b) => a + b, 0) / present.length) : null;
  const bars = week.map(w => ({ initial: weekdayInitial(w.date), ratio: w.value == null ? null : w.value / 100, color: w.value == null ? null : energyTone(w.value) }));
  const awake = energy?.factors.find(f => f.key === 'awake')?.delta ?? 0;

  const head = (icon: keyof typeof Ionicons.glyphMap, label: string) => <View style={s.cardHead}><Ionicons name={icon} size={18} color={p.accent} /><Text style={[s.cardKicker, { color: p.accent }]}>{label}</Text></View>;
  const range = (e: EnergyEvent) => `${formatClock(e.from)} - ${formatClock(e.to)}`;
  const amount = (delta: number | null) => delta != null && delta !== 0 ? <Text style={[styles.amount, { color: delta > 0 ? UP : DOWN }]}>{delta > 0 ? `+${delta}%` : `−${-delta}%`}</Text> : null;
  /** One line for each cause: what, when, and how much it moved the level over the whole day. */
  const row = (key: EnergyEvent['key'] | 'awake', title: string, when: string, delta: number | null) => {
    const [icon, color] = ICONS[key];
    return <View key={key} accessible style={styles.event}>
      <Ionicons name={icon} size={20} color={color} />
      <View style={{ flex: 1, gap: 2 }}>
        <Text style={[s.rowValue, { textAlign: 'left' }]}>{title}</Text>
        <Text style={s.small}>{when}</Text>
      </View>
      {amount(delta)}
    </View>;
  };
  // The night first, then what spent or gave back the most.
  const causes = (['sleep', 'stress', 'activity', 'rest'] as const).flatMap(key => {
    const list = energy?.events.filter(e => e.key === key) ?? [];
    return list.length ? [{ key, list, total: energy?.factors.find(f => f.key === key)?.delta ?? null }] : [];
  });
  const lines = [
    ...causes.map(c => ({ size: c.key === 'sleep' ? Infinity : Math.abs(c.total ?? 0), view: row(c.key, c.key === 'stress' && c.list.length > 1 ? txt.stressAll : txt[c.key],
      c.list.length === 1 ? range(c.list[0]) : txt.stretches(c.list.length, range(c.list.reduce((a, e) => Math.abs(e.delta ?? 0) > Math.abs(a.delta ?? 0) ? e : a))), c.total) })),
    ...(awake ? [{ size: Math.abs(awake), view: row('awake', txt.awake, txt.allDay, awake) }] : []),
  ].sort((a, b) => b.size - a.size);
  // Same width and type as the ring on the other body screens; the cards follow close behind.
  const hero = <View accessible accessibilityLabel={`${txt.title}: ${energy ? `${energy.current}%` : txt.noData}`} style={{ paddingTop: 14 }}>
    <Battery value={energy?.current ?? null} dark={dark} text={p.text} number={s.scoreValue} unit={s.scoreUnit} />
  </View>;

  return <BodyFrame p={p} title={txt.title} image={dark ? require('../../assets/images/energy-dawn-dark.jpg') : require('../../assets/images/energy-dawn.jpg')}
    ringValue={null} ringColor={p.accent} ringLabel={txt.title} hero={hero} imageLift scrollEnabled={!scrubbing}
    picked={picked} onPick={setPicked} scoreFor={d => energyOf(d)?.current ?? null} dayColor={energyTone}>
    {energy ? <>
      <View style={{ flexDirection: 'row', gap: 12 }}>
        {[[`+${energy.charged}%`, txt.charged, UP], [energy.drained ? `−${energy.drained}%` : '0%', txt.drained, DOWN]].map(([value, label, color]) => <View key={label} accessible style={[s.softCard, styles.total]}>
          <Text style={[styles.totalValue, { color }]}>{value}</Text>
          <Text style={s.small}>{label}</Text>
        </View>)}
      </View>

      <View style={[s.card, s.softCard]}>
        {head('flash-outline', insight[0])}
        <Text style={s.cardTitle}>{insight[1]}</Text>
      </View>

      <View style={[s.card, s.softCard]}>
        {head('analytics-outline', txt.yourDay)}
        <Text style={s.cardTitle} numberOfLines={1}>{read ? `${formatClock(read.minute)} · ${read.level}%` : `${txt.now} ${energy.current}%`}</Text>
        <EnergyGraph day={energy} text={p.text} secondary={p.secondaryText} label={txt.graph} sleepLabel={txt.sleep} onRead={setRead} onTouching={setScrubbing} />
      </View>

      <View style={[s.card, s.softCard]}>
        {head('swap-vertical-outline', txt.use)}
        {lines.map(line => line.view)}
        {!lines.length ? <Text style={s.body}>{txt.none}</Text> : null}
      </View>
    </> : <View style={[s.card, s.softCard]}>
      <Text style={s.cardTitle}>{txt.noData}</Text>
    </View>}

    <View style={[s.card, s.softCard]}>
      {head('stats-chart-outline', txt.week)}
      {average == null ? <Text style={s.cardTitle}>{common.noDaysThisWeek}</Text> : null}
      <WeekBars p={p} bars={bars} average={average} color={p.accent} unit="%" />
    </View>
  </BodyFrame>;
}

const styles = StyleSheet.create({
  total: { flex: 1, alignItems: 'center', paddingVertical: 16, gap: 4 },
  totalValue: { fontSize: 28, fontWeight: '600', letterSpacing: -0.8, fontVariant: ['tabular-nums'] },
  event: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  amount: { fontSize: 17, fontWeight: '700', fontVariant: ['tabular-nums'] },
});
