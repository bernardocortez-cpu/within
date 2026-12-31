import { ActivityIndicator, View } from 'react-native';
import { Redirect } from 'expo-router';
import { cyclesOf, MAX_CYCLE, symptomCounts } from '@/features/cycle/logic';
import { fromKey } from '@/lib/day-key';
import { locale } from '@/i18n';
import { useCycle } from '@/features/cycle/use-cycle';
import type { CycleSymptom } from '@/features/wellness/model';
import { Body, Card, CycleScreen, Kicker } from '@/components/cycle/ui';
import { t } from '@/components/cycle/strings';

// With the year: the history can go back further than twelve months.
const dated = (key: string) => fromKey(key).toLocaleDateString(locale, { day: 'numeric', month: 'long', year: 'numeric' });

export default function CycleHistory() {
  const { loading, enabled, days, summary } = useCycle();
  if (loading) return <CycleScreen title={t.history}><ActivityIndicator /></CycleScreen>;
  if (!enabled) return <Redirect href="/cycle" />;
  const last = summary.periods[summary.periods.length - 1];
  const past = cyclesOf(summary.periods).reverse().slice(0, 24);
  const symptoms = symptomCounts(days).slice(0, 5);
  return <CycleScreen title={t.history}>
    {!last ? <Body>{t.historyEmpty}</Body> : <>
      <Card>
        {!!summary.cycleLength && <Body strong>{`${t.usualCycle}: ${t.days(summary.cycleLength)}`}</Body>}
        {!!summary.periodLength && <Body strong>{`${t.usualPeriod}: ${t.days(summary.periodLength)}`}</Body>}
        {summary.variation !== null && <Body strong>{`${t.variation}: ${t.days(summary.variation)}`}</Body>}
        <Body>{summary.basis === 'records' ? t.fromCycles(summary.usedCycles) : summary.basis === 'declared' ? t.fromDeclared : t.needMore}</Body>
      </Card>
      <Card>
        <Kicker icon="repeat-outline">{t.cycles}</Kicker>
        {/* Together, like each past cycle: apart they would take the card's gap between them. */}
        <View>
          <Body strong>{`${dated(last.start)} · ${t.current}`}</Body>
          <Body>{t.periodOf(last.days)}</Body>
        </View>
        {past.map(cycle => <View key={cycle.start}>
          <Body strong>{`${dated(cycle.start)} · ${t.days(cycle.length)}`}</Body>
          <Body>{cycle.length > MAX_CYCLE ? t.gap : t.periodOf(cycle.periodDays)}</Body>
        </View>)}
      </Card>
    </>}
    {!!symptoms.length && <Card>
      <Kicker icon="pulse-outline">{t.frequent}</Kicker>
      {symptoms.map(([name, count]) => <Body key={name}>{`${t.symptomNames[name as CycleSymptom]}: ${t.times(count)}`}</Body>)}
    </Card>}
  </CycleScreen>;
}
