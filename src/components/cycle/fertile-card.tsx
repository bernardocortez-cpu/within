import { StyleSheet, Text } from 'react-native';
import type { FertileWindow, Summary } from '@/features/cycle/logic';
import { DayStrip } from './day-strip';
import { useCycleLook } from './palette';
import { Body, Card, Kicker, longDate } from './ui';
import { t } from './strings';

/** The estimated fertile window. It never calls the other days safe. A partner gets their own texts for when there is none. */
export function FertileCard({ summary, window, irregular = t.irregular, unknown = t.fertileUnknown }: { summary: Summary; window: FertileWindow | null; irregular?: string; unknown?: string }) {
  const { p } = useCycleLook();
  if (!summary.periods.length || summary.stale) return null;
  return <Card>
    <Kicker icon="leaf-outline">{t.fertileTitle}</Kicker>
    {window ? <>
      <Text style={[styles.range, { color: p.text }]}>{t.between(longDate(window.from), longDate(window.to))}</Text>
      <DayStrip from={window.from} to={window.to} color="#14A3A3" fill="rgba(20,163,163,0.18)" ink={p.text} />
      <Body>{t.ovulationDay(longDate(window.ovulation))}</Body>
    </> : <Body>{summary.irregular ? irregular : unknown}</Body>}
  </Card>;
}

const styles = StyleSheet.create({
  range: { fontSize: 18, fontWeight: '600', letterSpacing: -0.4 },
});
