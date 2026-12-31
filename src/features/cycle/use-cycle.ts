import { useMemo } from 'react';
import { useAuth } from '../auth/provider';
import { useWellness } from '../wellness/provider';
import { documentsOf, type CycleDay } from '../wellness/model';
import { summarize } from './logic';
import { useToday } from '@/hooks/use-today';

/** Everything the cycle screens show, derived when read: nothing calculated is ever stored. */
export function useCycle() {
  const owner = useAuth().session?.user.id ?? null;
  const { documents, loading } = useWellness();
  const today = useToday();
  const settings = useMemo(() => documentsOf(documents, 'cycle-settings')[0]?.data ?? null, [documents]);
  const days = useMemo(() => documentsOf(documents, 'cycle-day').map(d => d.data).sort((a, b) => a.date.localeCompare(b.date)), [documents]);
  const byDate = useMemo(() => new Map<string, CycleDay>(days.map(d => [d.date, d])), [days]);
  const summary = useMemo(() => summarize(days, { cycleDays: settings?.cycleDays ?? null, periodDays: settings?.periodDays ?? null }, today), [days, settings, today]);
  return { owner, documents, loading, today, settings, enabled: settings?.enabled === true, days, byDate, summary };
}
