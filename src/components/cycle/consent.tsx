import { useState } from 'react';
import { saveCycleSettings } from '@/features/cycle/store';
import type { CycleSettings } from '@/features/wellness/model';
import { Action, Body, Card, DaysField, Heading, parseDays } from './ui';
import { t } from './strings';

/** The feature is off until the person reads what is kept and agrees; nothing of the cycle is stored before that. */
export function CycleConsent({ owner, previous }: { owner: string; previous: CycleSettings | null }) {
  const [cycle, setCycle] = useState(previous?.cycleDays ? String(previous.cycleDays) : '');
  const [period, setPeriod] = useState(previous?.periodDays ? String(previous.periodDays) : '');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  async function enable() {
    const cycleDays = parseDays(cycle, 15, 60), periodDays = parseDays(period, 1, 14);
    if (cycleDays === false) return setError(t.cycleRange);
    if (periodDays === false) return setError(t.periodRange);
    setBusy(true);
    try {
      await saveCycleSettings(owner, { enabled: true, consentAt: Date.now(), cycleDays, periodDays, healthImport: previous?.healthImport ?? false });
    } catch {
      setError(t.saveFailed);
      setBusy(false);
    }
  }
  return <>
    <Body>{t.consentIntro}</Body>
    <Card>
      <Heading>{t.storedTitle}</Heading><Body>{t.stored}</Body>
      <Heading>{t.whereTitle}</Heading><Body>{t.where}</Body>
      <Heading>{t.controlTitle}</Heading><Body>{t.control}</Body>
    </Card>
    <Card>
      <DaysField label={t.cycleDaysLabel} value={cycle} onChange={v => { setCycle(v); setError(''); }} />
      <DaysField label={t.periodDaysLabel} value={period} onChange={v => { setPeriod(v); setError(''); }} />
      <Body>{t.optional}</Body>
    </Card>
    {!!error && <Body strong>{error}</Body>}
    <Action label={t.agree} disabled={busy} onPress={() => void enable()} />
  </>;
}
