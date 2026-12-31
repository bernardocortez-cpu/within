import { StyleSheet, Text } from 'react-native';
import type { Summary } from '@/features/cycle/logic';
import { DayStrip } from './day-strip';
import { CYCLE_COLOR, useCycleLook } from './palette';
import { Body, Card, Kicker, longDate } from './ui';
import { t } from './strings';

/**
 * The next period: the days it is expected between, shown as a short run of days around them. The expected ones
 * are ringed with the same dashes the calendar uses for them. The usual texts speak to the person who records; `irregular`
 * is the one for a partner, who is not told what the estimate is based on.
 */
export function NextPeriodCard({ summary, irregular }: { summary: Summary; irregular?: string }) {
  const { p } = useCycleLook();
  const { next, periods, stale, lateDays } = summary;
  if (stale || !next) {
    return <Card>
      <Kicker icon="flower-outline">{t.nextPeriod}</Kicker>
      <Body>{stale ? t.staleHint : !periods.length ? t.noDataHint : t.needMore}</Body>
    </Card>;
  }
  const { from, to } = next;
  return <Card>
    <Kicker icon="flower-outline">{t.nextPeriod}</Kicker>
    <Text style={[styles.range, { color: p.text }]}>{t.between(longDate(from), longDate(to))}</Text>

    <DayStrip from={from} to={to} color={CYCLE_COLOR} fill="rgba(226,92,123,0.14)" ink={p.accent} />

    {!!lateDays && <Body strong>{t.late(lateDays)}</Body>}
    <Text style={[styles.basis, { color: p.secondaryText }]}>{irregular ? `${t.estimate}.` : `${t.estimate}. ${summary.basis === 'declared' ? t.fromDeclared : t.fromCycles(summary.usedCycles)}`}</Text>
    {summary.irregular && <Text style={[styles.basis, { color: p.secondaryText }]}>{irregular ?? t.irregular}</Text>}
  </Card>;
}

const styles = StyleSheet.create({
  range: { fontSize: 18, fontWeight: '600', letterSpacing: -0.4 },
  basis: { fontSize: 13, lineHeight: 18 },
});
