import { useEffect, useMemo, useRef, useState } from 'react';
import { ActivityIndicator, Modal, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Redirect, router } from 'expo-router';
import Ionicons from '@expo/vector-icons/Ionicons';
import { BodyFrame, makeBodyStyles } from '@/components/body/frame';
import { CycleCalendar } from '@/components/cycle/calendar';
import { CycleConsent } from '@/components/cycle/consent';
import { FertileCard } from '@/components/cycle/fertile-card';
import { loggedItems } from '@/components/cycle/icons';
import { LoggedChips } from '@/components/cycle/logged';
import { PartnerEntry, PartnerShareRow } from '@/components/partner/row';
import { NextPeriodCard } from '@/components/cycle/next-card';
import { CYCLE_COLOR, useCycleLook } from '@/components/cycle/palette';
import { t } from '@/components/cycle/strings';
import { Action, Body, Card, CycleScreen, Kicker, longDate } from '@/components/cycle/ui';
import { CycleWheel } from '@/components/cycle/wheel';
import { importCycleHealth } from '@/features/cycle/health';
import { bleeds, daysBetween, fertileDays, fertileWindow, phaseOn, predictedDays, addDays, summarize, type Phase } from '@/features/cycle/logic';
import { useCycle } from '@/features/cycle/use-cycle';
import { usePartnerCycle } from '@/features/partner/use-partner-cycle';
import type { CycleDay } from '@/features/wellness/model';
import { dayKey } from '@/lib/day-key';

/** An ordinary 28-day cycle, only to draw the wheel before there is anything to show. */
const illustration = (day: number): Phase => (day <= 5 ? 'menstrual' : day < 14 ? 'follicular' : day === 14 ? 'ovulation' : 'luteal');

export default function CycleIndex() {
  const cycle = useCycle();
  const { owner, documents, loading, today, settings, enabled } = cycle;
  // Before it is turned on the page looks like one with nothing recorded; whatever was kept before stays out of sight.
  const off = useMemo(() => ({ days: [], byDate: new Map<string, CycleDay>(), summary: summarize([], { cycleDays: null, periodDays: null }, today) }), [today]);
  const { days, byDate, summary } = enabled ? cycle : off;
  const [asking, setAsking] = useState(false);
  const { partner } = usePartnerCycle();
  const { p, dark, image } = useCycleLook();
  const s = useMemo(() => makeBodyStyles(p), [p]);
  const [picked, setPicked] = useState(() => new Date());
  const predicted = useMemo(() => predictedDays(summary, today), [summary, today]);
  const fertile = useMemo(() => fertileWindow(summary, days), [summary, days]);
  const fertileSet = useMemo(() => fertileDays(fertile), [fertile]);
  const imported = useRef(false);
  useEffect(() => {
    if (imported.current || loading || !owner || !enabled || !settings?.healthImport) return;
    imported.current = true;
    // A phone without Health data, or a refused permission, simply leaves what is already here.
    void importCycleHealth(owner, documents).catch(() => undefined);
  }, [documents, enabled, loading, owner, settings]);

  if (loading) return <CycleScreen><ActivityIndicator /></CycleScreen>;
  if (!owner) return <CycleScreen><Body>{t.saveFailed}</Body></CycleScreen>;

  if (partner) return <Redirect href="/partner" />;

  const key = dayKey(picked) > today ? today : dayKey(picked);
  const last = enabled ? [...summary.periods].reverse().find(x => x.start <= key) : undefined;
  const cycleDay = last && !summary.stale ? daysBetween(last.start, key) + 1 : null;
  const phase = enabled ? phaseOn(summary, days, key) : null;
  const length = summary.cycleLength ?? 28;
  const known = !!last && !summary.stale;
  // The phase of any day of the cycle shown, worked out from the date that day falls on.
  const phaseOfDay = (day: number): Phase | null => {
    if (!known) return illustration(day);
    const date = addDays(last.start, day - 1);
    return phaseOn(summary, days, date) ?? (summary.irregular ? null : illustration(Math.min(28, Math.max(1, Math.round((day / length) * 28)))));
  };
  const caption = !known ? (summary.stale ? t.staleTitle : t.noDataYet) : phase ? t.phases[phase] : t.phaseNone;
  const wheel = <CycleWheel p={p} length={length} day={cycleDay} phaseOfDay={phaseOfDay} kicker={t.wheelDay} value={cycleDay ? String(cycleDay) : '--'} caption={caption}
    label={cycleDay ? `${t.dayOfCycle(cycleDay)}. ${caption}` : caption} face={dark ? 'rgba(23,17,26,0.62)' : 'rgba(255,255,255,0.82)'} />;

  // Anything that would keep something asks first; once accepted, what was touched opens.
  const open = (go: () => void) => (enabled ? go() : setAsking(true));
  const log = (date: string) => open(() => router.push({ pathname: '/cycle/log', params: { date } }));
  const record = byDate.get(key);
  const logged = record ? loggedItems(record) : [];
  const wait = summary.next ? Math.max(0, daysBetween(today, summary.next.expected)) : null;
  const tile = (label: string, value: string) => <View accessible style={[s.softCard, styles.tile]}>
    <Text numberOfLines={1} adjustsFontSizeToFit style={[styles.tileValue, { color: p.accent }]}>{value}</Text>
    <Text style={s.small}>{label}</Text>
  </View>;
  const link = (icon: keyof typeof Ionicons.glyphMap, label: string, href: '/cycle/history' | '/cycle/settings') => <Pressable accessibilityRole="button" onPress={() => open(() => router.push(href))} style={({ pressed }) => [styles.link, pressed && { opacity: 0.6 }]}>
    <Ionicons name={icon} size={20} color={p.accent} />
    <Text style={[s.rowValue, { textAlign: 'left', flex: 1 }]}>{label}</Text>
    <Ionicons name="chevron-forward" size={18} color={p.secondaryText} />
  </Pressable>;

  return <BodyFrame p={p} title={t.title} image={image} ringValue={null} ringColor={CYCLE_COLOR} ringLabel={t.title} hero={wheel}
    picked={picked} onPick={setPicked}
    scoreFor={d => { const k = dayKey(d), r = byDate.get(k); return r && bleeds(r.flow) ? 100 : predicted.has(k) ? 99 : null; }}
    dayColor={v => (v === 100 ? CYCLE_COLOR : 'rgba(226,92,123,0.4)')}>
      <View style={{ flexDirection: 'row', gap: 12 }}>
        {tile(t.nextTile, wait == null ? '—' : today > summary.next!.expected ? t.lateTile : t.inDays(wait))}
        {tile(t.usualTile, summary.cycleLength ? t.days(summary.cycleLength) : '—')}
      </View>

      <NextPeriodCard summary={summary} />

      {enabled && <FertileCard summary={summary} window={fertile} />}

      <Card>
        <Kicker icon="create-outline">{t.dayLog}</Kicker>
        {logged.length ? <LoggedChips items={logged} /> : <Body>{t.dayEmpty}</Body>}
        <Action label={key === today ? t.logToday : longDate(key)} onPress={() => log(key)} />
      </Card>

      <CycleCalendar today={today} byDate={byDate} predicted={predicted} fertile={fertileSet} onDay={log} />

      <Card>
        {enabled && <><PartnerShareRow />
        <View style={s.rule} /></>}
        {(!enabled || !summary.periods.length) && <><PartnerEntry />
        <View style={s.rule} /></>}
        {link('time-outline', t.history, '/cycle/history')}
        <View style={s.rule} />
        {link('settings-outline', t.settings, '/cycle/settings')}
      </Card>
    <Modal visible={asking && !enabled} animationType="slide" presentationStyle="pageSheet" onRequestClose={() => setAsking(false)} onDismiss={() => setAsking(false)}>
      <ScrollView style={{ backgroundColor: p.root }} contentContainerStyle={styles.sheet} keyboardShouldPersistTaps="handled" automaticallyAdjustKeyboardInsets>
        <CycleConsent owner={owner} previous={settings} />
        <View style={{ marginTop: -12 }}><Action secondary soft label={t.cancel} onPress={() => setAsking(false)} /></View>
      </ScrollView>
    </Modal>
  </BodyFrame>;
}

const styles = StyleSheet.create({
  sheet: { paddingHorizontal: 22, paddingTop: 40, paddingBottom: 56, gap: 20, width: '100%', maxWidth: 640, alignSelf: 'center' },
  tile: { flex: 1, alignItems: 'center', paddingVertical: 16, paddingHorizontal: 8, gap: 4 },
  tileValue: { fontSize: 28, fontWeight: '600', letterSpacing: -0.8, fontVariant: ['tabular-nums'] },
  link: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 44 },
});
