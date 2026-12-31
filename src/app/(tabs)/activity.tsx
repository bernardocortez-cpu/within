import { SegmentedControl, WellnessDomainSwitcher } from '@/components/wellness/ui';
import { useRef, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';
import { TabScreen } from '@/components/tab-screen';
import { StatusBar } from 'expo-status-bar';
import { router } from 'expo-router';
import { useActivities } from '@/features/activity/provider';
import { useToday } from '@/hooks/use-today';
import { fromKey } from '@/lib/day-key';
import { calories, elapsedMs, kilometres, pace, periodBounds, summarize } from '@/features/activity/model';
import { CardioChart } from '@/components/activity/cardio-chart';
import { ActivityHeader, PrimaryAction, activityStyles as sharedBase } from '@/components/activity/ui';
import { appTheme as theme, useAppTheme, useAppThemeStyles, softButton } from '@/theme/app-theme';

import { StrengthDashboardContent } from '@/components/wellness/strength-dashboard';
import { useWellness } from '@/features/wellness/provider';
import { ScribbleScrollView } from '@/components/scribble-scroll';
import { PhonePreview } from '@/components/phone-preview';
import { SessionCard } from '@/components/activity/session-card';
import { locale, strings } from '@/i18n';

const s = strings({
  pt: { week: 'Semana', month: 'Mês', year: 'Ano', weekdays: ['S','T','Q','Q','S','S','D'], months: ['J','F','M','A','M','J','J','A','S','O','N','D'], cardio: 'Cardio', strength: 'Força', preferences: 'Objetivos e preferências', period: 'Período das atividades', previous: 'Período anterior', current: 'Voltar ao período atual', next: 'Período seguinte', perSession: 'Dist. por sessão', speed: 'Velocidade', pace: 'Ritmo', distanceNote: 'A distância inclui apenas as sessões em que foi registada.', resume: 'Retomar atividade', inProgress: 'Atividade em curso', start: 'Começar atividade', editGoals: 'Editar objetivos mensais', goals: 'Objetivos', rings: 'Os teus anéis', logManual: 'Registar sessão manual', log: 'Registar', manual: 'Uma sessão manual', sessions: 'Sessões', yourSessions: 'As tuas sessões', all: 'Todas', noneHere: 'Sem sessões nesta parte do período.', nextRoute: 'O próximo percurso é teu.', pickOther: 'Escolhe outra barra ou mostra todas as sessões.', willAppear: 'As atividades que guardares aparecem aqui, com o percurso e as tuas métricas.', noneSaved: 'Não há sessões guardadas neste período.', private: 'Os teus percursos são privados.' },
  en: { week: 'Week', month: 'Month', year: 'Year', weekdays: ['M','T','W','T','F','S','S'], months: ['J','F','M','A','M','J','J','A','S','O','N','D'], cardio: 'Cardio', strength: 'Strength', preferences: 'Goals and preferences', period: 'Activity period', previous: 'Previous period', current: 'Back to the current period', next: 'Next period', perSession: 'Dist. per session', speed: 'Speed', pace: 'Pace', distanceNote: 'Distance only includes the sessions where it was recorded.', resume: 'Resume activity', inProgress: 'Activity in progress', start: 'Start activity', editGoals: 'Edit monthly goals', goals: 'Goals', rings: 'Your rings', logManual: 'Log a manual session', log: 'Log', manual: 'A manual session', sessions: 'Sessions', yourSessions: 'Your sessions', all: 'All', noneHere: 'No sessions in this part of the period.', nextRoute: 'The next route is yours.', pickOther: 'Pick another bar or show all sessions.', willAppear: 'The activities you save show up here, with the route and your metrics.', noneSaved: 'There are no saved sessions in this period.', private: 'Your routes are private.' },
  es: { week: 'Semana', month: 'Mes', year: 'Año', weekdays: ['L','M','X','J','V','S','D'], months: ['E','F','M','A','M','J','J','A','S','O','N','D'], cardio: 'Cardio', strength: 'Fuerza', preferences: 'Objetivos y preferencias', period: 'Periodo de las actividades', previous: 'Periodo anterior', current: 'Volver al periodo actual', next: 'Periodo siguiente', perSession: 'Dist. por sesión', speed: 'Velocidad', pace: 'Ritmo', distanceNote: 'La distancia solo incluye las sesiones en las que se registró.', resume: 'Reanudar actividad', inProgress: 'Actividad en curso', start: 'Empezar actividad', editGoals: 'Editar objetivos mensuales', goals: 'Objetivos', rings: 'Tus anillos', logManual: 'Registrar sesión manual', log: 'Registrar', manual: 'Una sesión manual', sessions: 'Sesiones', yourSessions: 'Tus sesiones', all: 'Todas', noneHere: 'No hay sesiones en esta parte del periodo.', nextRoute: 'El próximo recorrido es tuyo.', pickOther: 'Elige otra barra o muestra todas las sesiones.', willAppear: 'Las actividades que guardes aparecerán aquí, con el recorrido y tus métricas.', noneSaved: 'No hay sesiones guardadas en este periodo.', private: 'Tus recorridos son privados.' },
  fr: { week: 'Semaine', month: 'Mois', year: 'Année', weekdays: ['L','M','M','J','V','S','D'], months: ['J','F','M','A','M','J','J','A','S','O','N','D'], cardio: 'Cardio', strength: 'Force', preferences: 'Objectifs et préférences', period: 'Période des activités', previous: 'Période précédente', current: 'Revenir à la période actuelle', next: 'Période suivante', perSession: 'Dist. par séance', speed: 'Vitesse', pace: 'Allure', distanceNote: 'La distance ne compte que les séances où elle a été enregistrée.', resume: 'Reprendre l’activité', inProgress: 'Activité en cours', start: 'Démarrer une activité', editGoals: 'Modifier les objectifs mensuels', goals: 'Objectifs', rings: 'Tes anneaux', logManual: 'Ajouter une séance manuelle', log: 'Ajouter', manual: 'Une séance manuelle', sessions: 'Séances', yourSessions: 'Tes séances', all: 'Toutes', noneHere: 'Aucune séance dans cette partie de la période.', nextRoute: 'Le prochain parcours est pour toi.', pickOther: 'Choisis une autre barre ou affiche toutes les séances.', willAppear: 'Les activités que tu enregistres apparaissent ici, avec le parcours et tes mesures.', noneSaved: 'Aucune séance enregistrée sur cette période.', private: 'Tes parcours sont privés.' },
  de: { week: 'Woche', month: 'Monat', year: 'Jahr', weekdays: ['M','D','M','D','F','S','S'], months: ['J','F','M','A','M','J','J','A','S','O','N','D'], cardio: 'Cardio', strength: 'Kraft', preferences: 'Ziele und Einstellungen', period: 'Zeitraum der Aktivitäten', previous: 'Vorheriger Zeitraum', current: 'Zurück zum aktuellen Zeitraum', next: 'Nächster Zeitraum', perSession: 'Dist. pro Einheit', speed: 'Tempo', pace: 'Pace', distanceNote: 'Die Distanz enthält nur die Einheiten, bei denen sie erfasst wurde.', resume: 'Aktivität fortsetzen', inProgress: 'Aktivität läuft', start: 'Aktivität starten', editGoals: 'Monatsziele bearbeiten', goals: 'Ziele', rings: 'Deine Ringe', logManual: 'Manuelle Einheit eintragen', log: 'Eintragen', manual: 'Eine manuelle Einheit', sessions: 'Einheiten', yourSessions: 'Deine Einheiten', all: 'Alle', noneHere: 'Keine Einheiten in diesem Teil des Zeitraums.', nextRoute: 'Die nächste Strecke gehört dir.', pickOther: 'Wähle einen anderen Balken oder zeige alle Einheiten.', willAppear: 'Gespeicherte Aktivitäten erscheinen hier, mit Strecke und deinen Messwerten.', noneSaved: 'In diesem Zeitraum sind keine Einheiten gespeichert.', private: 'Deine Strecken sind privat.' },
  it: { week: 'Settimana', month: 'Mese', year: 'Anno', weekdays: ['L','M','M','G','V','S','D'], months: ['G','F','M','A','M','G','L','A','S','O','N','D'], cardio: 'Cardio', strength: 'Forza', preferences: 'Obiettivi e preferenze', period: 'Periodo delle attività', previous: 'Periodo precedente', current: 'Torna al periodo attuale', next: 'Periodo successivo', perSession: 'Dist. per sessione', speed: 'Velocità', pace: 'Passo', distanceNote: 'La distanza include solo le sessioni in cui è stata registrata.', resume: 'Riprendi attività', inProgress: 'Attività in corso', start: 'Inizia attività', editGoals: 'Modifica gli obiettivi mensili', goals: 'Obiettivi', rings: 'I tuoi anelli', logManual: 'Registra una sessione manuale', log: 'Registra', manual: 'Una sessione manuale', sessions: 'Sessioni', yourSessions: 'Le tue sessioni', all: 'Tutte', noneHere: 'Nessuna sessione in questa parte del periodo.', nextRoute: 'Il prossimo percorso è tuo.', pickOther: 'Scegli un’altra barra o mostra tutte le sessioni.', willAppear: 'Le attività che salvi appaiono qui, con il percorso e le tue metriche.', noneSaved: 'Non ci sono sessioni salvate in questo periodo.', private: 'I tuoi percorsi sono privati.' },
});

type Period = 'week' | 'month' | 'year';
type Area = 'cardio' | 'strength';
const periods = [{ id: 'week', label: s.week }, { id: 'month', label: s.month }, { id: 'year', label: s.year }] as const;
export default function ActivityTab() {
  const theme = useAppTheme();
  const styles = useAppThemeStyles(baseStyles);
  const shared = useAppThemeStyles(sharedBase);
  const data = useActivities();
  const wellness = useWellness();
  const [area, setArea] = useState<Area>('cardio');
  const scroll = useRef<ScrollView>(null);
  const [period, setPeriod] = useState<Period>('month');
  const today = useToday();
  // A bar of the chart, and the day it was selected on: a new month must not turn the 15th into another 15th.
  const [selection, setSelection] = useState<{ bar: number; on: string } | null>(null);
  const selectedBar = selection?.bar ?? null;
  const setSelectedBar = (bar: number | null) => setSelection(bar === null ? null : { bar, on: selection?.on ?? today });
  // A day in the period on screen. Until the person picks another or selects a bar, it follows the calendar.
  const [picked, setPicked] = useState<Date | null>(null);
  const anchor = picked ?? fromKey(selection?.on ?? today);
  const bounds = periodBounds(period, anchor);
  const all = data.activities.filter(a => a.status === 'completed');
  const activities = all.filter(a => a.startedAt >= bounds.start && a.startedAt < bounds.end);
  const stats = summarize(activities);
  const mixedSports = activities.some(a => a.sport === 'ride') && activities.some(a => a.sport !== 'ride');
  const showSpeed = activities.length > 0 && activities.every(a => a.sport === 'ride');
  const active = data.activities.find(a => a.status !== 'completed');
  const current = periodBounds(period, fromKey(today)).start === bounds.start;
  const month = anchor.toLocaleDateString(locale, { month: 'long', year: 'numeric' });
  const periodLabel = period === 'year' ? `${anchor.getFullYear()}` : period === 'month' ? month : `${new Date(bounds.start).toLocaleDateString(locale, { day: 'numeric', month: 'short' })} – ${new Date(bounds.end - 1).toLocaleDateString(locale, { day: 'numeric', month: 'short' })}`;
  const buckets = (() => {
    const count = period === 'week' ? 7 : period === 'year' ? 12 : new Date(anchor.getFullYear(), anchor.getMonth() + 1, 0).getDate();
    return Array.from({ length: count }, (_, i) => {
      const from = new Date(bounds.start), to = new Date(bounds.start);
      if (period === 'year') { from.setMonth(i); to.setMonth(i + 1); }
      else { from.setDate(from.getDate() + i); to.setDate(to.getDate() + i + 1); }
      const label = period === 'week' ? s.weekdays[i] : period === 'year' ? s.months[i] : `${i + 1}`;
      const end = Math.min(to.getTime(), bounds.end);
      const bucketActivities = activities.filter(a => a.startedAt >= from.getTime() && a.startedAt < end);
      return { label, start: from.getTime(), end, distanceM: bucketActivities.reduce((sum, a) => sum + a.distanceM, 0), timeMs: bucketActivities.reduce((sum, a) => sum + elapsedMs(a), 0), calories: bucketActivities.reduce((sum, a) => sum + calories(a), 0), title: period === 'year' ? from.toLocaleDateString(locale, { month: 'long', year: 'numeric' }) : from.toLocaleDateString(locale, { weekday: 'long', day: 'numeric', month: 'short' }), date: from.toLocaleDateString(locale, { day: 'numeric', month: 'short' }) };
    });
  })();
  const selectedBucket = selectedBar === null ? null : buckets[selectedBar] ?? null;
  const visibleActivities = selectedBucket
    ? activities.filter(a => a.startedAt >= selectedBucket.start && a.startedAt < selectedBucket.end)
    : activities;
  const selectedBucketLabel = selectedBucket
    ? period === 'year'
      ? new Date(selectedBucket.start).toLocaleDateString(locale, { month: 'long', year: 'numeric' })
      : selectedBucket.date
    : '';
  function move(direction: -1 | 1) {
    const next = new Date(anchor);
    if (period === 'year') next.setFullYear(next.getFullYear() + direction);
    else if (period === 'month') { next.setDate(1); next.setMonth(next.getMonth() + direction); }
    else next.setDate(next.getDate() + direction * 7);
    setPicked(next); setSelectedBar(null);
  }
  return <TabScreen style={shared.root}>
    <StatusBar style={theme.statusBar} />
    <ActivityHeader title={area === 'cardio' ? s.cardio : s.strength} action={area === 'cardio' ? { icon: 'options-outline', label: s.preferences, onPress: () => router.push('/activity/settings') } : undefined} />
    <ScribbleScrollView ref={scroll} contentInsetAdjustmentBehavior="automatic" showsVerticalScrollIndicator={false} contentContainerStyle={[shared.content, area === 'strength' && { flexGrow: 1 }]} onRefresh={area === 'cardio' ? data.sync : wellness.sync}>
      <WellnessDomainSwitcher selected={area} onSelect={next => { setArea(next); scroll.current?.scrollTo({ y: 0, animated: true }); }} />
      {area === 'cardio' ? <>
      <SegmentedControl accessibilityLabel={s.period} options={periods} selected={period} onSelect={id => { setPeriod(id as Period); setSelectedBar(null); }} />
      <View style={styles.periodHeading}>
        <Pressable accessibilityRole="button" accessibilityLabel={s.previous} onPress={() => move(-1)} style={styles.chevron}><Ionicons name="chevron-back-outline" size={18} color={theme.text} /></Pressable>
        <Pressable accessibilityRole="button" accessibilityLabel={s.current} onPress={() => { setPicked(null); setSelectedBar(null); }} style={styles.periodTitleButton}><Text style={styles.periodTitle}>{periodLabel.charAt(0).toUpperCase() + periodLabel.slice(1)}</Text></Pressable>
        <Pressable accessibilityRole="button" accessibilityLabel={s.next} disabled={current} accessibilityState={{ disabled: current }} onPress={() => move(1)} style={[styles.chevron, current && styles.disabled]}><Ionicons name="chevron-forward-outline" size={18} color={theme.text} /></Pressable>
      </View>
      <View style={{ gap: 6 }}>
        <CardioChart
          period={period}
          buckets={buckets}
          selected={selectedBar}
          onSelect={setSelectedBar}
          totals={{ distanceM: stats.distanceM, timeMs: stats.timeMs, calories: stats.calories ?? 0, ascentM: stats.ascentM }}
          goals={{ distanceM: data.settings.goal ? data.settings.goal * 1000 : null, timeMs: data.settings.goalTimeH ? data.settings.goalTimeH * 3600000 : null, calories: data.settings.goalEnergyKcal }}
          sessions={stats.count}
          rhythm={{ title: mixedSports ? s.perSession : showSpeed ? s.speed : s.pace, unit: mixedSports ? 'km' : showSpeed ? 'km/h' : '/km', total: stats.count ? mixedSports ? stats.knownDistanceCount ? kilometres(stats.distanceM / stats.knownDistanceCount) : '—' : showSpeed ? (stats.knownDistanceCount ? (stats.knownDistanceTimeMs ? stats.distanceM / stats.knownDistanceTimeMs * 3600 : 0).toLocaleString(locale, { maximumFractionDigits: 1 }) : '—') : pace(stats.knownDistanceTimeMs, stats.distanceM) : '—' }}
          note={activities.some(a => a.distanceKnown === false) ? s.distanceNote : undefined}
        />
      </View>
      <PrimaryAction label={active ? active.status === 'paused' ? s.resume : s.inProgress : s.start} icon={active ? 'arrow-forward-outline' : 'play-outline'} onPress={() => router.push('/activity/record')} />
      {!!data.error && <Pressable accessibilityRole="button" onPress={() => void data.refresh()}><Text style={shared.error}>{data.error}</Text></Pressable>}
      {!!data.syncError && <Text style={styles.syncMessage}>{data.syncError}</Text>}
      <View style={shared.row}>
        <Pressable accessibilityRole="button" accessibilityLabel={s.editGoals} onPress={() => router.push('/activity/settings')} style={[shared.card, { flex: 1, gap: 10 }]}><Ionicons name="flag-outline" size={23} color={theme.text} /><Text style={styles.goalTitle}>{s.goals}</Text><Text style={styles.goalHint}>{s.rings}</Text></Pressable>
        <Pressable accessibilityRole="button" accessibilityLabel={s.logManual} onPress={() => router.push('/activity/manual')} style={[shared.card, { flex: 1, gap: 10 }]}><Ionicons name="add-outline" size={25} color={theme.text} /><Text style={styles.goalTitle}>{s.log}</Text><Text style={styles.goalHint}>{s.manual}</Text></Pressable>
      </View>
      <View style={styles.between}><View style={styles.sessionsHeading}><Text style={shared.section}>{selectedBucket ? `${s.sessions} · ${selectedBucketLabel}` : s.yourSessions}</Text>{selectedBucket && <Pressable accessibilityRole="button" onPress={() => setSelectedBar(null)} style={styles.clearFilter}><Ionicons name="close-circle-outline" size={17} color={theme.secondaryText} /><Text style={styles.clearFilterText}>{s.all}</Text></Pressable>}</View></View>
      {visibleActivities.length ? visibleActivities.map(a => <SessionCard key={a.id} activity={a} onPress={() => router.push({ pathname: '/activity/[id]', params: { id: a.id } })} />) : <View style={styles.empty}><PhonePreview screen="sessions" /><Text style={styles.emptyTitle}>{selectedBucket ? s.noneHere : s.nextRoute}</Text><Text style={styles.emptyCopy}>{selectedBucket ? s.pickOther : current ? s.willAppear : s.noneSaved}</Text></View>}
      {visibleActivities.length > 0 && <View style={styles.private}><Ionicons name="lock-closed-outline" size={12} color={theme.secondaryText} /><Text style={styles.privateText}>{s.private}</Text></View>}
      </> : <StrengthDashboardContent />}
    </ScribbleScrollView>
  </TabScreen>;
}
const baseStyles = StyleSheet.create({
  periodHeading: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginVertical: -8 },
  chevron: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' }, disabled: { opacity: 0.2 },
  periodTitleButton: { flex: 1, minHeight: 44, alignItems: 'center', justifyContent: 'center' }, periodTitle: { fontSize: 14, fontWeight: '500', color: theme.text },
  between: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 10 },
  goalTitle: { fontSize: 15, fontWeight: '600', color: theme.text, letterSpacing: -0.3 }, 
goalHint: { fontSize: 12, color: theme.secondaryText, marginTop: -6 },
sessionsHeading: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 8 }, clearFilter: { flexDirection: 'row', alignItems: 'center', gap: 3, paddingHorizontal: 8, minHeight: 34, ...softButton, borderRadius: 999 }, clearFilterText: { color: theme.secondaryText, fontSize: 11 },
  empty: { paddingVertical: 24, paddingHorizontal: 8, alignItems: 'center', gap: 10 }, emptyTitle: { color: theme.text, fontSize: 16, fontWeight: '500', letterSpacing: -0.4 }, emptyCopy: { color: theme.secondaryText, fontSize: 12, lineHeight: 19, textAlign: 'center', maxWidth: 270 },
  private: { flexDirection: 'row', gap: 6, alignItems: 'center', justifyContent: 'center', paddingVertical: 4 }, privateText: { color: theme.secondaryText, fontSize: 10 }, syncMessage: { color: theme.secondaryText, fontSize: 11, lineHeight: 17 },
});
