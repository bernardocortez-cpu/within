/**
 * The daily water, activity and meal reminders. The settings live in the account; this keeps what the phone has
 * scheduled in step with them. Nothing here asks for permission.
 */
import * as Notifications from 'expo-notifications';
import { turns } from '@/lib/in-turn';
import { strings } from '@/i18n';

const s = strings({
  pt: { water: 'Faz uma pausa para registar a água que bebeste hoje.', activity: 'Ainda vais a tempo de incluir algum movimento no teu dia.', meals: 'Regista as tuas refeições de hoje na Within.' },
  en: { water: 'Take a moment to log the water you drank today.', activity: 'There’s still time to fit some movement into your day.', meals: 'Log today’s meals in Within.' },
  es: { water: 'Haz una pausa para registrar el agua que has bebido hoy.', activity: 'Aún estás a tiempo de incluir algo de movimiento en tu día.', meals: 'Registra tus comidas de hoy en Within.' },
  fr: { water: 'Fais une pause pour noter l’eau que tu as bue aujourd’hui.', activity: 'Il est encore temps d’ajouter un peu de mouvement à ta journée.', meals: 'Note tes repas du jour dans Within.' },
  de: { water: 'Mach kurz Pause und trage das heute getrunkene Wasser ein.', activity: 'Noch ist Zeit für etwas Bewegung an deinem Tag.', meals: 'Trage deine heutigen Mahlzeiten in Within ein.' },
  it: { water: 'Fai una pausa per registrare l’acqua che hai bevuto oggi.', activity: 'Sei ancora in tempo per inserire un po’ di movimento nella giornata.', meals: 'Registra i pasti di oggi in Within.' },
});

export type ReminderKey = 'water' | 'activity' | 'meals';
type Reminder = { enabled: boolean; time: string };
export type ReminderSettings = Record<ReminderKey, Reminder>;

const keys: ReminderKey[] = ['water', 'activity', 'meals'];
const defaults: ReminderSettings = {
  water: { enabled: false, time: '12:00' },
  activity: { enabled: false, time: '18:00' },
  meals: { enabled: false, time: '20:00' },
};
export const validTime = (time: unknown): time is string => typeof time === 'string' && /^([01]\d|2[0-3]):[0-5]\d$/.test(time);

export function readReminders(metadata: Record<string, unknown> | undefined): ReminderSettings {
  const saved = metadata?.horus_reminders as Partial<ReminderSettings> | undefined;
  const read = (key: ReminderKey): Reminder => ({
    enabled: saved?.[key]?.enabled === true,
    time: validTime(saved?.[key]?.time) ? saved[key].time : defaults[key].time,
  });
  return { water: read('water'), activity: read('activity'), meals: read('meals') };
}

const inTurn = turns();

// By kind and not by stored id: earlier versions scheduled with random ids, which a reinstall or another account loses.
async function cancel() {
  for (const { identifier, content } of await Notifications.getAllScheduledNotificationsAsync()) {
    if (keys.includes(content.data?.kind as ReminderKey)) await Notifications.cancelScheduledNotificationAsync(identifier);
  }
}

export const cancelDailyReminders = () => inTurn(cancel);

/** Replaces whatever was scheduled with these settings. Does nothing beyond cancelling without the permission. */
export const syncDailyReminders = (settings: ReminderSettings) => inTurn(async () => {
  await cancel();
  const enabled = keys.filter(key => settings[key].enabled);
  if (!enabled.length || !(await Notifications.getPermissionsAsync()).granted) return;
  for (const key of enabled) {
    const [hour, minute] = settings[key].time.split(':').map(Number);
    await Notifications.scheduleNotificationAsync({
      identifier: `within-reminder-${key}`, content: { title: 'Within', body: s[key], data: { kind: key } },
      trigger: { type: Notifications.SchedulableTriggerInputTypes.DAILY, hour, minute },
    });
  }
});
