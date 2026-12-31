/**
 * Local notifications of the cycle: the daily pill reminder and the optional notice about the next period. The text never
 * says what it is about, because it shows on the lock screen. Nothing here asks for permission on its own.
 */
import * as Notifications from 'expo-notifications';
import { useEffect } from 'react';
import { useAuth } from '@/features/auth/provider';
import { turns } from '@/lib/in-turn';
import { strings } from '@/i18n';
import { reminderPlan, type ReminderPlan } from './logic';
import { useCycle } from './use-cycle';

const s = strings({
  pt: { daily: 'Tens um lembrete na Within.', notice: 'Há uma novidade para veres na Within.' },
  en: { daily: 'You have a reminder in Within.', notice: 'There’s something new to see in Within.' },
  es: { daily: 'Tienes un recordatorio en Within.', notice: 'Hay una novedad para ti en Within.' },
  fr: { daily: 'Tu as un rappel dans Within.', notice: 'Il y a du nouveau à voir dans Within.' },
  de: { daily: 'Du hast eine Erinnerung in Within.', notice: 'In Within gibt es etwas Neues für dich.' },
  it: { daily: 'Hai un promemoria in Within.', notice: 'C’è una novità da vedere in Within.' },
});

// Fixed identifiers: scheduling again replaces, and cancelling needs nothing stored.
const PILL = 'within-cycle-pill', PERIOD = 'within-cycle-period';

const inTurn = turns();

async function cancel() {
  await Notifications.cancelScheduledNotificationAsync(PILL);
  await Notifications.cancelScheduledNotificationAsync(PERIOD);
}

export const cancelCycleReminders = () => inTurn(cancel);

/** Replaces whatever was scheduled with this plan. Does nothing beyond cancelling without the permission. */
const scheduleCycleReminders = ({ pill, period }: ReminderPlan) => inTurn(async () => {
  await cancel();
  if ((!pill && !period) || !(await Notifications.getPermissionsAsync()).granted) return;
  if (pill) await Notifications.scheduleNotificationAsync({
    identifier: PILL, content: { title: 'Within', body: s.daily, data: { kind: 'cycle' } },
    trigger: { type: Notifications.SchedulableTriggerInputTypes.DAILY, ...pill },
  });
  if (period) await Notifications.scheduleNotificationAsync({
    identifier: PERIOD, content: { title: 'Within', body: s.notice, data: { kind: 'cycle' } },
    trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date: period },
  });
});

/** Asks for the notification permission, when the person turns a reminder on. */
export async function allowCycleReminders() {
  return (await Notifications.getPermissionsAsync()).granted || (await Notifications.requestPermissionsAsync()).granted;
}

/**
 * Keeps the phone in step with the signed-in person's cycle: mounted once above the screens. Signing out, another account,
 * turning the cycle off or deleting its data all cancel what was scheduled.
 */
export function useCycleReminders() {
  const { owner, loading, settings, summary, today } = useCycle();
  const auth = useAuth();
  const ownerUnknown = !owner && (auth.loading || auth.error);
  const pill = settings?.enabled ? settings.pillReminder ?? '' : '';
  const period = settings?.enabled && settings.periodReminder ? summary.next?.from ?? '' : '';
  useEffect(() => {
    // While the session or this person's records are still being read, what is scheduled stays as it is.
    if (ownerUnknown || (owner && loading)) return;
    const plan = reminderPlan(
      owner ? { enabled: true, pillReminder: pill, periodReminder: !!period } : null,
      { next: period ? { expected: period, from: period, to: period } : null }, new Date());
    scheduleCycleReminders(plan).catch(() => undefined);
    // `today` re-reads the plan on a new day.
  }, [owner, ownerUnknown, loading, pill, period, today]);
}
