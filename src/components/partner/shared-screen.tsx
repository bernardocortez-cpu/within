import { useMemo, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { BodyFrame, makeBodyStyles } from '@/components/body/frame';
import { CycleCalendar } from '@/components/cycle/calendar';
import { FertileCard } from '@/components/cycle/fertile-card';
import { loggedItems } from '@/components/cycle/icons';
import { LoggedChips } from '@/components/cycle/logged';
import { NextPeriodCard } from '@/components/cycle/next-card';
import { CYCLE_COLOR, useCycleLook } from '@/components/cycle/palette';
import { t } from '@/components/cycle/strings';
import { Action, Body, Card, Kicker, longDate } from '@/components/cycle/ui';
import { CycleWheel } from '@/components/cycle/wheel';
import { addDays, bleeds, daysBetween, fertileDays, fertileWindow, phaseOn, predictedDays, summarize } from '@/features/cycle/logic';
import type { SharedDay, SharedView } from '@/features/partner/rules';
import { documentsOf, type CycleDay } from '@/features/wellness/model';
import { useWellness } from '@/features/wellness/provider';
import { p as s } from './strings';
import { useToday } from '@/hooks/use-today';
import { dayKey, fromKey } from '@/lib/day-key';

/** A day as the owner's screens describe it, with only what arrived. */
const asRecord = (day: SharedDay, adult: boolean) => ({ ...day, acts: adult ? day.acts : [], note: '', source: 'manual' }) as unknown as CycleDay;

/** The partner's cycle, with the same look as the cycle screen. Nothing here can be changed. */
export function SharedScreen({ view, message, busy, onLeave }: { view: SharedView; message: string; busy: boolean; onLeave: () => void }) {
  const { p, dark, image } = useCycleLook();
  const body = useMemo(() => makeBodyStyles(p), [p]);
  const today = useToday();
  const [picked, setPicked] = useState(() => new Date());
  // The same rule as on the owner's screens: sexual acts are only listed to adults.
  const { documents } = useWellness();
  const adult = (documentsOf(documents, 'nutrition-settings')[0]?.data.ageYears ?? 0) >= 18;
  const records = useMemo(() => view.days.map(day => asRecord(day, adult)), [view, adult]);
  const byDate = useMemo(() => new Map(records.map(day => [day.date, day])), [records]);
  const summary = useMemo(() => summarize(view.days, view, today), [view, today]);
  const predicted = useMemo(() => predictedDays(summary, today), [summary, today]);
  const fertile = view.fertile ? fertileWindow(summary, view.days) : null;

  const key = dayKey(picked) > today ? today : dayKey(picked);
  const last = [...summary.periods].reverse().find(x => x.start <= key);
  const cycleDay = last && !summary.stale ? daysBetween(last.start, key) + 1 : null;
  const phase = phaseOn(summary, view.days, key);
  const caption = summary.stale ? t.staleTitle : !cycleDay ? t.noDataYet : phase ? t.phases[phase] : t.phaseNone;
  const wait = summary.next ? Math.max(0, daysBetween(today, summary.next.expected)) : null;
  const recent = records.map(day => ({ date: day.date, items: loggedItems(day).filter(item => !item.key.startsWith('flow')) }))
    .filter(day => day.items.length).reverse().slice(0, 14);
  const tile = (label: string, value: string) => <View accessible style={[body.softCard, styles.tile]}>
    <Text numberOfLines={1} adjustsFontSizeToFit style={[styles.tileValue, { color: p.accent }]}>{value}</Text>
    <Text style={body.small}>{label}</Text>
  </View>;

  const wheel = <CycleWheel p={p} length={summary.cycleLength ?? 28} day={cycleDay} phaseOfDay={day => (last ? phaseOn(summary, view.days, addDays(last.start, day - 1)) : null)}
    kicker={t.wheelDay} value={cycleDay ? String(cycleDay) : '--'} caption={caption}
    label={cycleDay ? `${t.dayOfCycle(cycleDay)}. ${caption}` : caption} face={dark ? 'rgba(23,17,26,0.62)' : 'rgba(255,255,255,0.82)'} />;

  return <BodyFrame p={p} title={s.of(view.name)} image={image} ringValue={null} ringColor={CYCLE_COLOR} ringLabel={s.of(view.name)} hero={wheel}
    picked={picked} onPick={setPicked}
    scoreFor={d => { const k = dayKey(d), r = byDate.get(k); return r && bleeds(r.flow) ? 100 : predicted.has(k) ? 99 : null; }}
    dayColor={v => (v === 100 ? CYCLE_COLOR : 'rgba(226,92,123,0.4)')}>
    <View style={{ flexDirection: 'row', gap: 12 }}>
      {tile(t.nextTile, wait == null ? '—' : today > summary.next!.expected ? t.lateTile : t.inDays(wait))}
      {tile(t.usualTile, summary.cycleLength ? t.days(summary.cycleLength) : '—')}
    </View>
    {/* The card's own texts for "no estimate" speak to who records, so the partner gets a neutral one. */}
    {summary.next && !summary.stale ? <NextPeriodCard summary={summary} irregular={s.irregular} /> : <Card><Kicker icon="flower-outline">{t.nextPeriod}</Kicker><Body>{s.noEstimate}</Body></Card>}
    {view.fertile && <FertileCard summary={summary} window={fertile} irregular={s.irregular} unknown={s.noEstimate} />}
    <CycleCalendar today={today} byDate={byDate} predicted={predicted} fertile={fertileDays(fertile)} onDay={date => setPicked(fromKey(date))} />
    {(view.symptoms || view.pill || view.sex) && <Card>
      <Kicker icon="create-outline">{s.recent}</Kicker>
      {recent.length ? recent.map(day => <View key={day.date} style={styles.day}>
        <Body strong>{longDate(day.date)}</Body>
        <LoggedChips items={day.items} />
      </View>) : <Body>{s.nothing}</Body>}
    </Card>}
    {!!message && <Body strong>{message}</Body>}
    <Action label={s.leave} disabled={busy} onPress={onLeave} />
  </BodyFrame>;
}

const styles = StyleSheet.create({
  tile: { flex: 1, alignItems: 'center', paddingVertical: 16, paddingHorizontal: 8, gap: 4 },
  tileValue: { fontSize: 28, fontWeight: '600', letterSpacing: -0.8, fontVariant: ['tabular-nums'] },
  day: { gap: 8 },
});
