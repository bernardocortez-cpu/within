import { StyleSheet, Text, View } from 'react-native';
import { router } from 'expo-router';
import { ARC_WIDTH, CycleArc, PHASE_COLORS } from './arc';
import { appTheme as theme, themes, useAppTheme, useAppThemeStyles } from '@/theme/app-theme';
import { HomeBigCard } from '@/components/home/home-summary-cards';
import { strings } from '@/i18n';
import { phaseOn, summarize, type Phase } from '@/features/cycle/logic';
import { p as shared } from '@/components/partner/strings';
import { usePartnerCycle } from '@/features/partner/use-partner-cycle';
import { useCycle } from '@/features/cycle/use-cycle';
import type { SharedView } from '@/features/partner/rules';
import { t } from './strings';
import { useToday } from '@/hooks/use-today';

const txt = strings({
  pt: { section: 'Ciclo', today: 'Hoje', isNew: 'Novo!' },
  en: { section: 'Cycle', today: 'Today', isNew: 'New!' },
  es: { section: 'Ciclo', today: 'Hoy', isNew: '¡Nuevo!' },
  fr: { section: 'Cycle', today: 'Aujourd’hui', isNew: 'Nouveau !' },
  de: { section: 'Zyklus', today: 'Heute', isNew: 'Neu!' },
  it: { section: 'Ciclo', today: 'Oggi', isNew: 'Nuovo!' },
});

/** Phase of a day of a usual cycle, for drawing. With irregular cycles only the period days are known. */
function phaseOfDay(day: number, length: number | null, period: number, irregular: boolean): Phase | null {
  if (day <= period) return 'menstrual';
  if (!length || irregular || day > length) return null;
  const ovulation = length - 14;
  return day < ovulation ? 'follicular' : day === ovulation ? 'ovulation' : 'luteal';
}

/** What matters in words on the left, and the days around today on a wheel in the corner. */
function Card({ title, subtitle, newTag = '', page, headline, phase, note, spoken, day, phaseOfDay }: {
  title: string; subtitle: string; newTag?: string; page: '/cycle' | '/partner'; headline: string; phase: Phase | null; note: string | null;
  spoken: (string | null)[]; day: number | null; phaseOfDay: (day: number) => Phase | null;
}) {
  const dark = useAppTheme() === themes.dark;
  const styles = useAppThemeStyles(baseStyles);
  return <HomeBigCard title={title} subtitle={subtitle} newTag={newTag} onPress={() => router.push(page)} shorter={24} label={spoken.filter(Boolean).join('. ')}
    art={<View pointerEvents="none" style={styles.art} accessibilityElementsHidden>
      <CycleArc first={day ? Math.max(1, day - 3) : 1} today={day} capsule={dark ? 'rgba(255,255,255,0.08)' : 'rgba(241,111,134,0.10)'} idle="rgba(128,136,150,0.22)" phaseOfDay={phaseOfDay} />
    </View>}>
    <View style={styles.body}>
      <Text maxFontSizeMultiplier={1.15} style={styles.headline}>{headline}</Text>
      {phase ? <View style={styles.phase}><View style={[styles.dot, { backgroundColor: PHASE_COLORS[phase] }]} /><Text maxFontSizeMultiplier={1.15} style={styles.line}>{t.phases[phase]}</Text></View> : null}
      {note ? <Text maxFontSizeMultiplier={1.15} style={styles.line}>{note}</Text> : null}
    </View>
  </HomeBigCard>;
}

/** The card for someone who follows a partner's cycle: always by name, so it is never taken for their own. */
function PartnerHomeCard({ name, view }: { name: string; view: SharedView | null }) {
  const today = useToday();
  const summary = view ? summarize(view.days, view, today) : null;
  const day = summary?.cycleDay ?? null;
  const phase = view && summary ? phaseOn(summary, view.days, today) : null;
  const headline = day ? t.dayOfCycle(day) : summary?.stale ? t.staleTitle : t.noDataYet;
  // As on the own card: when the period is late, say by how much.
  const late = summary?.next && summary.lateDays ? t.late(summary.lateDays) : null;
  return <Card title={shared.of(name)} subtitle={shared.partnerTag} page="/partner" headline={headline} phase={phase} note={late}
    spoken={[shared.of(name), shared.partnerTag, headline, phase && `${t.phase}: ${t.phases[phase]}`, late]} day={day}
    phaseOfDay={n => (summary ? phaseOfDay(n, summary.cycleLength, summary.periodLength ?? 0, summary.irregular) : null)} />;
}

/** The cycle card of the home tab: the person's own, or that of the partner they follow. */
export function CycleHomeCard() {
  const { enabled, loading, summary, days, today } = useCycle();
  const { partner } = usePartnerCycle();
  // Until the records are read it is not known which of the two cards to show.
  if (loading) return null;
  if (partner) return <PartnerHomeCard name={partner.name} view={partner.view} />;
  const phase = enabled ? phaseOn(summary, days, today) : null;
  const day = enabled ? summary.cycleDay : null;
  // With the feature off or nothing recorded yet, the wheel is an illustration of a usual cycle.
  const sample = !enabled || (!day && !summary.stale);
  const length = sample ? 28 : summary.cycleLength;
  const period = sample ? 4 : summary.periodLength ?? 0;
  // Not turned on looks like nothing recorded yet: the cycle page is where it is turned on.
  const headline = day ? t.dayOfCycle(day) : enabled && summary.stale ? t.staleTitle : t.noDataYet;
  // The dates of the next period are on the cycle page; here only what is true today, or that it is late.
  const next = enabled && summary.next ? summary.lateDays ? t.late(summary.lateDays) : null : t.cardHint;
  const estimate = enabled && summary.next ? t.estimate : null;
  return <Card title={txt.section} subtitle={estimate ?? txt.today} newTag={txt.isNew} page="/cycle" headline={headline} phase={phase} note={next}
    spoken={[txt.section, headline, phase && `${t.phase}: ${t.phases[phase]}`, next, estimate]} day={day}
    phaseOfDay={n => phaseOfDay(n, length, period, !sample && summary.irregular)} />;
}

const baseStyles = StyleSheet.create({
  art: { position: 'absolute', top: 0, bottom: 0, right: 0, width: ARC_WIDTH, overflow: 'hidden', borderTopRightRadius: 21, borderBottomRightRadius: 21 },
  body: { flex: 1, paddingRight: 140, gap: 4, marginTop: 4, alignItems: 'flex-start', justifyContent: 'flex-end' },
  headline: { color: theme.text, fontSize: 18, fontWeight: '600', letterSpacing: -0.3 },
  phase: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  dot: { width: 8, height: 8, borderRadius: 4 },
  line: { color: theme.secondaryText, fontSize: 13, lineHeight: 18 },
});
