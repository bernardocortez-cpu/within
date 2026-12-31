import { useState } from 'react';
import { ActivityIndicator, Alert, StyleSheet, Switch, TextInput, View } from 'react-native';
import { Redirect, router } from 'expo-router';
import { importCycleHealth, requestCycleHealth } from '@/features/cycle/health';
import { allowCycleReminders, cancelCycleReminders } from '@/features/cycle/reminders';
import { deleteCycleData, saveCycleSettings } from '@/features/cycle/store';
import { useCycle } from '@/features/cycle/use-cycle';
import { syncWellness } from '@/features/wellness/sync';
import type { CycleSettings, WellnessDocument } from '@/features/wellness/model';
import { Action, Body, Card, CycleScreen, DaysField, Heading, parseDays } from '@/components/cycle/ui';
import { CYCLE_COLOR, useCycleLook } from '@/components/cycle/palette';
import { t } from '@/components/cycle/strings';
import { strings } from '@/i18n';

const r = strings({
  pt: { title: 'Lembretes', pill: 'Lembrete diário da pílula', time: 'Hora', timeHint: 'Entre 00:00 e 23:59.', period: 'Aviso do próximo período', periodHint: 'Uma notificação no primeiro dia em que é esperado. É uma estimativa.', discreet: 'O texto no ecrã bloqueado não diz do que se trata.', permission: 'Ativa as notificações da Within nas Definições do telemóvel.', failed: 'Não foi possível guardar o lembrete.' },
  en: { title: 'Reminders', pill: 'Daily pill reminder', time: 'Time', timeHint: 'Between 00:00 and 23:59.', period: 'Next period notice', periodHint: 'One notification on the first day it is expected. It is an estimate.', discreet: 'The text on the lock screen does not say what it is about.', permission: 'Turn on Within notifications in your phone’s Settings.', failed: 'Couldn’t save the reminder.' },
  es: { title: 'Recordatorios', pill: 'Recordatorio diario de la píldora', time: 'Hora', timeHint: 'Entre las 00:00 y las 23:59.', period: 'Aviso del próximo período', periodHint: 'Una notificación el primer día en que se espera. Es una estimación.', discreet: 'El texto en la pantalla bloqueada no dice de qué se trata.', permission: 'Activa las notificaciones de Within en los Ajustes del teléfono.', failed: 'No se ha podido guardar el recordatorio.' },
  fr: { title: 'Rappels', pill: 'Rappel quotidien de la pilule', time: 'Heure', timeHint: 'Entre 00:00 et 23:59.', period: 'Alerte des prochaines règles', periodHint: 'Une notification le premier jour où elles sont attendues. C’est une estimation.', discreet: 'Le texte sur l’écran verrouillé ne dit pas de quoi il s’agit.', permission: 'Active les notifications de Within dans les Réglages du téléphone.', failed: 'Impossible d’enregistrer le rappel.' },
  de: { title: 'Erinnerungen', pill: 'Tägliche Pillen-Erinnerung', time: 'Uhrzeit', timeHint: 'Zwischen 00:00 und 23:59.', period: 'Hinweis auf die nächste Periode', periodHint: 'Eine Mitteilung am ersten Tag, an dem sie erwartet wird. Das ist eine Schätzung.', discreet: 'Der Text auf dem Sperrbildschirm verrät nicht, worum es geht.', permission: 'Aktiviere die Within-Mitteilungen in den Einstellungen deines Telefons.', failed: 'Die Erinnerung konnte nicht gespeichert werden.' },
  it: { title: 'Promemoria', pill: 'Promemoria giornaliero della pillola', time: 'Ora', timeHint: 'Tra le 00:00 e le 23:59.', period: 'Avviso del prossimo ciclo', periodHint: 'Una notifica il primo giorno in cui è atteso. È una stima.', discreet: 'Il testo sulla schermata di blocco non dice di cosa si tratta.', permission: 'Attiva le notifiche di Within nelle Impostazioni del telefono.', failed: 'Impossibile salvare il promemoria.' },
});

const DEFAULT_TIME = '21:00';

export default function CycleSettingsScreen() {
  const { owner, documents, loading, settings, enabled } = useCycle();
  if (loading) return <CycleScreen title={t.settings}><ActivityIndicator /></CycleScreen>;
  if (!owner || !settings || !enabled) return <Redirect href="/cycle" />;
  return <CycleScreen title={t.settings}><Form owner={owner} settings={settings} documents={documents} /></CycleScreen>;
}

function Form({ owner, settings, documents }: { owner: string; settings: CycleSettings; documents: WellnessDocument[] }) {
  const [cycle, setCycle] = useState(settings.cycleDays ? String(settings.cycleDays) : '');
  const [period, setPeriod] = useState(settings.periodDays ? String(settings.periodDays) : '');
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);
  const { p } = useCycleLook();
  const [time, setTime] = useState(settings.pillReminder ?? DEFAULT_TIME);

  async function run(work: () => Promise<void>, failure: string) {
    setBusy(true);
    setMessage('');
    try { await work(); }
    catch { setMessage(failure); }
    finally { setBusy(false); }
  }
  function saveLengths() {
    const cycleDays = parseDays(cycle, 15, 60), periodDays = parseDays(period, 1, 14);
    if (cycleDays === false) return setMessage(t.cycleRange);
    if (periodDays === false) return setMessage(t.periodRange);
    void run(async () => { await saveCycleSettings(owner, { ...settings, cycleDays, periodDays }); setMessage(t.saved); }, t.saveFailed);
  }
  /** Saves a reminder choice; turning one on first needs the notification permission. */
  function setReminder(next: Partial<CycleSettings>, turningOn: boolean) {
    void run(async () => {
      if (turningOn && !(await allowCycleReminders())) return setMessage(r.permission);
      await saveCycleSettings(owner, { ...settings, ...next });
    }, r.failed);
  }
  function saveTime() {
    const value = time.trim().padStart(5, '0');
    if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(value)) { setTime(settings.pillReminder ?? DEFAULT_TIME); return setMessage(r.timeHint); }
    setTime(value);
    if (settings.pillReminder && value !== settings.pillReminder) setReminder({ pillReminder: value }, false);
  }
  function setImport(healthImport: boolean) {
    void run(async () => {
      if (healthImport && !(await requestCycleHealth())) return setMessage(t.healthFailed);
      await saveCycleSettings(owner, { ...settings, healthImport });
      if (healthImport) await importCycleHealth(owner, documents);
    }, t.healthFailed);
  }
  function erase() {
    Alert.alert(t.eraseTitle, t.eraseMessage, [
      { text: t.cancel, style: 'cancel' },
      { text: t.eraseConfirm, style: 'destructive', onPress: () => void run(async () => { await deleteCycleData(owner); await cancelCycleReminders().catch(() => undefined); router.dismissTo('/cycle'); }, t.eraseFailed) },
    ]);
  }
  return <>
    <Card>
      <DaysField label={t.cycleDaysLabel} value={cycle} onChange={v => { setCycle(v); setMessage(''); }} />
      <DaysField label={t.periodDaysLabel} value={period} onChange={v => { setPeriod(v); setMessage(''); }} />
      <Body>{t.optional}</Body>
      <Action label={t.save} disabled={busy} onPress={saveLengths} />
    </Card>
    <Card>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
        <View style={{ flex: 1 }}><Heading>{t.healthImport}</Heading></View>
        <Switch trackColor={{ true: CYCLE_COLOR }} accessibilityLabel={t.healthImport} value={settings.healthImport} disabled={busy} onValueChange={setImport} />
      </View>
      <Body>{t.healthImportHint}</Body>
    </Card>
    <Card>
      <Heading>{r.title}</Heading>
      <View style={styles.row}>
        <View style={styles.label}><Body strong>{r.pill}</Body></View>
        <Switch trackColor={{ true: CYCLE_COLOR }} accessibilityLabel={r.pill} value={!!settings.pillReminder} disabled={busy} onValueChange={on => setReminder({ pillReminder: on ? time : null }, on)} />
      </View>
      {!!settings.pillReminder && <View style={[styles.row, styles.timeRow]}>
        <View style={styles.label}><Body>{r.time}</Body></View>
        <TextInput accessibilityLabel={`${r.pill}: ${r.time}`} value={time} onChangeText={value => { setTime(value); setMessage(''); }} onEndEditing={saveTime}
          keyboardType="numbers-and-punctuation" maxLength={5} placeholder={DEFAULT_TIME} placeholderTextColor={p.secondaryText} style={[styles.time, { borderColor: p.border, color: p.text }]} />
      </View>}
      <View style={styles.row}>
        <View style={styles.label}><Body strong>{r.period}</Body></View>
        <Switch trackColor={{ true: CYCLE_COLOR }} accessibilityLabel={r.period} value={!!settings.periodReminder} disabled={busy} onValueChange={on => setReminder({ periodReminder: on }, on)} />
      </View>
      <Body>{r.periodHint}</Body>
      <Body>{r.discreet}</Body>
    </Card>
    {!!message && <Body strong>{message}</Body>}
    <Card>
      <Body>{t.disableHint}</Body>
    </Card>
    <View style={styles.pair}>
      <Action secondary soft label={t.disable} disabled={busy} onPress={() => void run(async () => { await saveCycleSettings(owner, { ...settings, enabled: false }); void syncWellness(owner).catch(() => undefined); await cancelCycleReminders().catch(() => undefined); router.dismissTo('/'); }, t.saveFailed)} />
      <Action label={t.erase} disabled={busy} onPress={erase} />
    </View>
  </>;
}

const styles = StyleSheet.create({
  pair: { gap: 8 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 44 },
  label: { flex: 1 },
  timeRow: { marginBottom: 10 },
  time: { width: 92, minHeight: 44, borderRadius: 14, borderWidth: 1, fontSize: 17, textAlign: 'center' },
});
