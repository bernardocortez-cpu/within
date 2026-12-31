import { useRef, useState, type ReactNode } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';
import { Redirect, router, useLocalSearchParams } from 'expo-router';
import Ionicons from '@expo/vector-icons/Ionicons';
import { CycleGlyph, type GlyphName } from '@/components/cycle/glyph';
import { symptomGlyph } from '@/components/cycle/icons';
import { CYCLE_COLOR, useCycleLook } from '@/components/cycle/palette';
import { addDays } from '@/features/cycle/logic';
import { saveCycleDay } from '@/features/cycle/store';
import { useCycle } from '@/features/cycle/use-cycle';
import { CYCLE_ACTS, CYCLE_DISCHARGE, CYCLE_DRIVE, CYCLE_MOODS, CYCLE_OTHER, CYCLE_OVULATION_TEST, CYCLE_PILL, CYCLE_PREGNANCY_TEST, CYCLE_SEX, CYCLE_SYMPTOMS, documentsOf, type CycleDay, type CycleFlow, type CycleSymptom } from '@/features/wellness/model';
import { useWellness } from '@/features/wellness/provider';
import { Action, Body, Card, CycleScreen, Kicker, longDate } from '@/components/cycle/ui';
import { t } from '@/components/cycle/strings';

const FLOWS: (CycleFlow | null)[] = [null, 'spotting', 'light', 'medium', 'heavy', 'unspecified'];
const DIGESTION: readonly CycleSymptom[] = ['nausea', 'bloating', 'constipation', 'diarrhea'];
const SYMPTOMS = CYCLE_SYMPTOMS.filter(value => !DIGESTION.includes(value));

export default function CycleLog() {
  const params = useLocalSearchParams<{ date?: string }>();
  const { owner, loading, today, enabled, byDate } = useCycle();
  const { p } = useCycleLook();
  if (loading) return <CycleScreen title={t.logTitle}><ActivityIndicator /></CycleScreen>;
  if (!owner || !enabled) return <Redirect href="/cycle" />;
  const date = typeof params.date === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(params.date) && params.date <= today ? params.date : today;
  const go = (n: number) => router.setParams({ date: addDays(date, n) });
  const atToday = date >= today;
  return <CycleScreen title={t.logTitle}>
    <View style={styles.dateRow}>
      <Pressable accessibilityRole="button" accessibilityLabel={t.previousDay} onPress={() => go(-1)} style={styles.nav}><Ionicons name="chevron-back" size={20} color={p.text} /></Pressable>
      <Text style={[styles.date, { color: p.text }]}>{longDate(date)}</Text>
      <Pressable accessibilityRole="button" accessibilityLabel={t.nextDay} accessibilityState={{ disabled: atToday }} disabled={atToday} onPress={() => go(1)} style={[styles.nav, atToday && styles.off]}><Ionicons name="chevron-forward" size={20} color={p.text} /></Pressable>
    </View>
    {/* The key starts the form again when the day changes. */}
    <Form key={date} owner={owner} date={date} record={byDate.get(date)} />
  </CycleScreen>;
}

/** One choice: its icon and name, two to a row across the card. */
function Option({ icon, label, selected, onPress }: { icon: GlyphName; label: string; selected: boolean; onPress: () => void }) {
  const { p } = useCycleLook();
  return <Pressable accessibilityRole="button" accessibilityState={{ selected }} onPress={onPress}
    style={({ pressed }) => [styles.option, { borderColor: selected ? CYCLE_COLOR : p.border, backgroundColor: selected ? CYCLE_COLOR : 'transparent' }, pressed && { opacity: 0.6 }]}>
    <CycleGlyph name={icon} size={34} chosen={selected} />
    <Text style={[styles.optionText, { color: selected ? '#FFFFFF' : p.text }]}>{label}</Text>
  </Pressable>;
}

type IconName = keyof typeof Ionicons.glyphMap;
type Choice = { value: string; icon: GlyphName; label: string; selected: boolean; set?: Partial<Entry>; list?: keyof Lists };

function Section({ icon, title, choices, onPick, note }: { icon: IconName; title: string; choices: Choice[]; onPick: (choice: Choice) => void; note?: ReactNode }) {
  return <Card>
    <Kicker icon={icon}>{title}</Kicker>
    <View style={styles.grid}>{choices.map(choice => <Option key={choice.value} icon={choice.icon} label={choice.label} selected={choice.selected} onPress={() => onPick(choice)} />)}</View>
    {note}
  </Card>;
}

type Entry = Omit<CycleDay, 'date' | 'source'>;
const EMPTY: Entry = { flow: null, symptoms: [], moods: [], sex: null, acts: [], drive: null, discharge: null, pregnancyTest: null, ovulationTest: null, pill: null, other: [], note: '' };
type Lists = { symptoms: CycleDay['symptoms']; moods: NonNullable<CycleDay['moods']>; acts: NonNullable<CycleDay['acts']>; other: NonNullable<CycleDay['other']> };
/** Choices that cannot go together with another: taking one takes the other off. */
const ALONE: Partial<Record<keyof Lists, string>> = { symptoms: 'fine' };
const PAIRS: [string, string][] = [['orgasm', 'noorgasm']];

/** Saves run one after another, so quick touches can never be written out of order. */
let queue: Promise<unknown> = Promise.resolve();
function inTurn(save: () => Promise<unknown>, failed: () => void) {
  queue = queue.then(save).catch(failed);
}

function Form({ owner, date, record }: { owner: string; date: string; record: CycleDay | undefined }) {
  const { p } = useCycleLook();
  // There is no field for the note: one that came with the day is kept as it is, until the day is cleared.
  const [entry, setEntry] = useState<Entry>(() => {
    if (!record) return EMPTY;
    const { date: _date, source: _source, ...kept } = record;
    return { ...EMPTY, ...kept };
  });
  const latest = useRef(entry);
  const [failed, setFailed] = useState(false);
  // Sexual acts are only offered to adults, by the age given in the nutrition profile.
  const { documents } = useWellness();
  const adult = (documentsOf(documents, 'nutrition-settings')[0]?.data.ageYears ?? 0) >= 18;
  const { flow, sex, drive, discharge, pregnancyTest, ovulationTest, pill } = entry;
  /** Every touch is saved at once: there is no button to forget. */
  function change(part: Partial<Entry>) {
    const next = { ...latest.current, ...part };
    latest.current = next;
    setEntry(next);
    setFailed(false);
    // Written by hand from now on: the Health import leaves this day alone, also when it was cleared.
    inTurn(() => saveCycleDay(owner, { date, ...next, source: 'manual' }), () => setFailed(true));
  }
  function toggle<K extends keyof Lists>(key: K, value: Lists[K][number]) {
    const list = (latest.current[key] ?? []) as string[];
    const alone = ALONE[key];
    const other = PAIRS.flatMap(([a, b]) => (value === a ? [b] : value === b ? [a] : []));
    const next = list.includes(value) ? list.filter(v => v !== value)
      : value === alone ? [value]
        : [...list.filter(v => v !== alone && !other.includes(v)), value];
    change({ [key]: next } as Partial<Entry>);
  }
  const pick = ({ set, list, value }: Choice) => (list ? toggle(list, value as Lists[typeof list][number]) : change(set ?? {}));
  /** One of a single answer; touching the chosen one again takes it off. */
  const one = <T extends string>(values: readonly T[], chosen: T | null | undefined, key: keyof Entry, icon: (v: T) => GlyphName, label: (v: T) => string): Choice[] =>
    values.map(value => ({ value, icon: icon(value), label: label(value), selected: chosen === value, set: { [key]: chosen === value ? null : value } as Partial<Entry> }));
  /** Several at once. */
  const many = <K extends keyof Lists>(key: K, values: readonly Lists[K][number][], icon: (v: Lists[K][number]) => GlyphName, label: (v: Lists[K][number]) => string): Choice[] =>
    values.map(value => ({ value, icon: icon(value), label: label(value), selected: (entry[key] as string[] | undefined)?.includes(value) ?? false, list: key }));
  const section = (icon: IconName, title: string, choices: Choice[], note?: ReactNode) => <Section icon={icon} title={title} choices={choices} onPick={pick} note={note} />;
  // A day saved before the moods had their own list may hold the old 'mood' symptom; it stays where it can be taken off.
  const symptomList = SYMPTOMS.filter(value => value !== 'mood' || entry.symptoms.includes('mood'));
  return <>
    {section('water-outline', t.flow, FLOWS.map(value => ({ value: value ?? 'none', icon: `flow.${value ?? 'none'}` as const, label: value ? t.flows[value] : t.noFlow, selected: flow === value, set: { flow: value } })),
      record?.source === 'healthkit' && <Body>{t.fromHealth}</Body>)}
    {section('heart-outline', t.intimacy, [
      ...one(CYCLE_SEX, sex, 'sex', v => `sex.${v}`, v => t.sexNames[v]),
      ...(adult ? many('acts', CYCLE_ACTS, v => `sex.${v}`, v => t.actNames[v]) : []),
      ...one(CYCLE_DRIVE, drive, 'drive', v => `drive.${v}`, v => t.driveNames[v]),
    ])}
    {section('happy-outline', t.moods, many('moods', CYCLE_MOODS, v => `mood.${v}`, v => t.moodNames[v]))}
    {section('pulse-outline', t.symptoms, many('symptoms', symptomList, symptomGlyph, v => t.symptomNames[v]))}
    {section('color-fill-outline', t.discharge, one(CYCLE_DISCHARGE, discharge, 'discharge', v => `discharge.${v}`, v => t.dischargeNames[v]))}
    {section('restaurant-outline', t.digestion, many('symptoms', DIGESTION, symptomGlyph, v => t.symptomNames[v]))}
    {section('medkit-outline', t.pill, one(CYCLE_PILL, pill, 'pill', v => `pill.${v}`, v => t.pillNames[v]))}
    {section('flask-outline', t.ovulationTest, one(CYCLE_OVULATION_TEST, ovulationTest, 'ovulationTest', v => `ovulation.${v}`, v => t.testNames[v]))}
    {section('flask-outline', t.pregnancyTest, one(CYCLE_PREGNANCY_TEST, pregnancyTest, 'pregnancyTest', v => `pregnancy.${v}`, v => t.pregnancyNames[v]))}
    {section('ellipsis-horizontal-circle-outline', t.other, many('other', CYCLE_OTHER, v => `other.${v}`, v => t.otherNames[v]))}
    {failed && <Text style={[styles.message, { color: p.text }]}>{t.saveFailed}</Text>}
    {!!record && <Action secondary soft label={t.clearDay} onPress={() => change(EMPTY)} />}
  </>;
}

const styles = StyleSheet.create({
  dateRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: -10 },
  nav: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  off: { opacity: 0.35 },
  date: { flex: 1, textAlign: 'center', fontSize: 17, fontWeight: '600' },
  grid: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', rowGap: 8 },
  option: { width: '48.5%', minHeight: 48, flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 12, paddingVertical: 8, borderRadius: 16, borderWidth: 1 },
  optionText: { flex: 1, fontSize: 13, lineHeight: 17, fontWeight: '600' },
  message: { fontSize: 14, fontWeight: '600', textAlign: 'center' },
});
