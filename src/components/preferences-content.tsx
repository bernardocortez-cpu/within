import { useState } from 'react';
import { Alert, Modal, Pressable, StyleSheet, Switch, Text, TextInput, View } from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';
import * as Notifications from 'expo-notifications';
import { useAuth } from '@/features/auth/provider';
import { readReminders, syncDailyReminders, validTime, type ReminderKey, type ReminderSettings } from '@/features/reminders/daily';
import { authClient } from '@/features/auth/client';
import { appTheme as theme, useAppTheme, useAppThemeContext, useAppThemeStyles, type AppearancePreference, softButton, inputText, switchOnColor, softPrimary } from '@/theme/app-theme';
import { userMessage } from '@/lib/user-message';
import { languageChoice, strings, type Language } from '@/i18n';
import { changeLanguage } from '@/i18n/change-language';

// Each language is written in its own words, so it can be found whatever the app is showing.
const languages: { key: Language | null; name?: string }[] = [
  { key: null },
  { key: 'pt', name: 'Português' },
  { key: 'en', name: 'English' },
  { key: 'es', name: 'Español' },
  { key: 'fr', name: 'Français' },
  { key: 'de', name: 'Deutsch' },
  { key: 'it', name: 'Italiano' },
];

const s = strings({
  pt: {
    signInAgain: 'Inicia sessão novamente para guardar esta preferência.',
    invalidTime: 'Hora inválida',
    writeTime: 'Escreve uma hora entre 00:00 e 23:59.',
    permissionTitle: 'Permissão necessária',
    permission: 'Ativa as notificações da Within nas Definições do telemóvel para receber este lembrete.',
    updateFailed: 'Não foi possível atualizar',
    saveFailed: 'Não foi possível guardar',
    tryLater: 'Tenta novamente daqui a pouco.',
    waterTitle: 'Registar água',
    waterDetail: 'Lembra-te de registar a água que bebeste.',
    activityTitle: 'Mexer o corpo',
    activityDetail: 'Um lembrete diário para cuidar do movimento.',
    enable: (title: string) => `Ativar lembrete: ${title}`,
    timeOf: (title: string) => `Hora do lembrete ${title}`,
    mealsTitle: 'Registar refeições',
    mealsDetail: 'Lembra-te de registar o que comeste.',
    system: 'Sistema',
    light: 'Claro',
    dark: 'Escuro',
    checkInternet: 'Verifica a ligação à internet e tenta novamente.',
    chooseTime: 'Escolhe uma hora entre 00:00 e 23:59.',
    application: 'Aplicação',
    appearance: 'Aparência',
    appearanceDetail: 'Segue o sistema ou escolhe um tema.',
    appearanceLabel: 'Aparência da aplicação',
    language: 'Idioma',
    notifications: 'Notificações',
    dailyTime: 'Hora diária',
  },
  en: {
    signInAgain: 'Sign in again to save this preference.',
    invalidTime: 'Invalid time',
    writeTime: 'Enter a time between 00:00 and 23:59.',
    permissionTitle: 'Permission needed',
    permission: 'Turn on Within notifications in your phone’s Settings to receive this reminder.',
    updateFailed: 'Couldn’t update',
    saveFailed: 'Couldn’t save',
    tryLater: 'Try again in a moment.',
    waterTitle: 'Log water',
    waterDetail: 'Remember to log the water you drank.',
    activityTitle: 'Get moving',
    activityDetail: 'A daily reminder to keep moving.',
    enable: (title: string) => `Turn on reminder: ${title}`,
    timeOf: (title: string) => `Reminder time: ${title}`,
    mealsTitle: 'Log meals',
    mealsDetail: 'Remember to log what you ate.',
    system: 'System',
    light: 'Light',
    dark: 'Dark',
    checkInternet: 'Check your internet connection and try again.',
    chooseTime: 'Choose a time between 00:00 and 23:59.',
    application: 'App',
    appearance: 'Appearance',
    appearanceDetail: 'Follow the system or pick a theme.',
    appearanceLabel: 'App appearance',
    language: 'Language',
    notifications: 'Notifications',
    dailyTime: 'Daily time',
  },
  es: {
    signInAgain: 'Vuelve a iniciar sesión para guardar esta preferencia.',
    invalidTime: 'Hora no válida',
    writeTime: 'Escribe una hora entre las 00:00 y las 23:59.',
    permissionTitle: 'Permiso necesario',
    permission: 'Activa las notificaciones de Within en los Ajustes del teléfono para recibir este recordatorio.',
    updateFailed: 'No se ha podido actualizar',
    saveFailed: 'No se ha podido guardar',
    tryLater: 'Vuelve a intentarlo en un momento.',
    waterTitle: 'Registrar agua',
    waterDetail: 'Acuérdate de registrar el agua que has bebido.',
    activityTitle: 'Mover el cuerpo',
    activityDetail: 'Un recordatorio diario para cuidar el movimiento.',
    enable: (title: string) => `Activar recordatorio: ${title}`,
    timeOf: (title: string) => `Hora del recordatorio ${title}`,
    mealsTitle: 'Registrar comidas',
    mealsDetail: 'Acuérdate de registrar lo que has comido.',
    system: 'Sistema',
    light: 'Claro',
    dark: 'Oscuro',
    checkInternet: 'Comprueba la conexión a internet y vuelve a intentarlo.',
    chooseTime: 'Elige una hora entre las 00:00 y las 23:59.',
    application: 'Aplicación',
    appearance: 'Apariencia',
    appearanceDetail: 'Sigue el sistema o elige un tema.',
    appearanceLabel: 'Apariencia de la aplicación',
    language: 'Idioma',
    notifications: 'Notificaciones',
    dailyTime: 'Hora diaria',
  },
  fr: {
    signInAgain: 'Reconnecte-toi pour enregistrer cette préférence.',
    invalidTime: 'Heure non valide',
    writeTime: 'Saisis une heure entre 00:00 et 23:59.',
    permissionTitle: 'Autorisation nécessaire',
    permission: 'Active les notifications de Within dans les Réglages du téléphone pour recevoir ce rappel.',
    updateFailed: 'Impossible de mettre à jour',
    saveFailed: 'Impossible d’enregistrer',
    tryLater: 'Réessaie dans un instant.',
    waterTitle: 'Noter l’eau',
    waterDetail: 'Pense à noter l’eau que tu as bue.',
    activityTitle: 'Bouger',
    activityDetail: 'Un rappel quotidien pour penser à bouger.',
    enable: (title: string) => `Activer le rappel : ${title}`,
    timeOf: (title: string) => `Heure du rappel ${title}`,
    mealsTitle: 'Noter les repas',
    mealsDetail: 'Pense à noter ce que tu as mangé.',
    system: 'Système',
    light: 'Clair',
    dark: 'Sombre',
    checkInternet: 'Vérifie ta connexion internet et réessaie.',
    chooseTime: 'Choisis une heure entre 00:00 et 23:59.',
    application: 'Application',
    appearance: 'Apparence',
    appearanceDetail: 'Suis le système ou choisis un thème.',
    appearanceLabel: 'Apparence de l’application',
    language: 'Langue',
    notifications: 'Notifications',
    dailyTime: 'Heure quotidienne',
  },
  de: {
    signInAgain: 'Melde dich erneut an, um diese Einstellung zu speichern.',
    invalidTime: 'Ungültige Uhrzeit',
    writeTime: 'Gib eine Uhrzeit zwischen 00:00 und 23:59 ein.',
    permissionTitle: 'Berechtigung erforderlich',
    permission: 'Aktiviere die Within-Benachrichtigungen in den Einstellungen deines Telefons, um diese Erinnerung zu erhalten.',
    updateFailed: 'Aktualisierung fehlgeschlagen',
    saveFailed: 'Speichern fehlgeschlagen',
    tryLater: 'Versuche es gleich noch einmal.',
    waterTitle: 'Wasser eintragen',
    waterDetail: 'Denk daran, das getrunkene Wasser einzutragen.',
    activityTitle: 'In Bewegung kommen',
    activityDetail: 'Eine tägliche Erinnerung, in Bewegung zu bleiben.',
    enable: (title: string) => `Erinnerung aktivieren: ${title}`,
    timeOf: (title: string) => `Uhrzeit der Erinnerung ${title}`,
    mealsTitle: 'Mahlzeiten eintragen',
    mealsDetail: 'Denk daran, einzutragen, was du gegessen hast.',
    system: 'System',
    light: 'Hell',
    dark: 'Dunkel',
    checkInternet: 'Prüfe deine Internetverbindung und versuche es erneut.',
    chooseTime: 'Wähle eine Uhrzeit zwischen 00:00 und 23:59.',
    application: 'App',
    appearance: 'Darstellung',
    appearanceDetail: 'Folge dem System oder wähle ein Design.',
    appearanceLabel: 'Darstellung der App',
    language: 'Sprache',
    notifications: 'Benachrichtigungen',
    dailyTime: 'Tägliche Uhrzeit',
  },
  it: {
    signInAgain: 'Accedi di nuovo per salvare questa preferenza.',
    invalidTime: 'Ora non valida',
    writeTime: 'Scrivi un’ora tra le 00:00 e le 23:59.',
    permissionTitle: 'Autorizzazione necessaria',
    permission: 'Attiva le notifiche di Within nelle Impostazioni del telefono per ricevere questo promemoria.',
    updateFailed: 'Impossibile aggiornare',
    saveFailed: 'Impossibile salvare',
    tryLater: 'Riprova tra poco.',
    waterTitle: 'Registra l’acqua',
    waterDetail: 'Ricordati di registrare l’acqua che hai bevuto.',
    activityTitle: 'Muovi il corpo',
    activityDetail: 'Un promemoria quotidiano per prenderti cura del movimento.',
    enable: (title: string) => `Attiva promemoria: ${title}`,
    timeOf: (title: string) => `Ora del promemoria ${title}`,
    mealsTitle: 'Registra i pasti',
    mealsDetail: 'Ricordati di registrare cosa hai mangiato.',
    system: 'Sistema',
    light: 'Chiaro',
    dark: 'Scuro',
    checkInternet: 'Controlla la connessione a internet e riprova.',
    chooseTime: 'Scegli un’ora tra le 00:00 e le 23:59.',
    application: 'App',
    appearance: 'Aspetto',
    appearanceDetail: 'Segui il sistema o scegli un tema.',
    appearanceLabel: 'Aspetto dell’app',
    language: 'Lingua',
    notifications: 'Notifiche',
    dailyTime: 'Ora giornaliera',
  },
});

const reminders: Record<ReminderKey, { title: string; detail: string; icon: 'water-outline' | 'fitness-outline' | 'restaurant-outline' }> = {
  water: { title: s.waterTitle, detail: s.waterDetail, icon: 'water-outline' },
  activity: { title: s.activityTitle, detail: s.activityDetail, icon: 'fitness-outline' },
  meals: { title: s.mealsTitle, detail: s.mealsDetail, icon: 'restaurant-outline' },
};

const appearanceChoices: { key: AppearancePreference; label: string; icon: 'phone-portrait-outline' | 'sunny-outline' | 'moon-outline' }[] = [
  { key: 'system', label: s.system, icon: 'phone-portrait-outline' },
  { key: 'light', label: s.light, icon: 'sunny-outline' },
  { key: 'dark', label: s.dark, icon: 'moon-outline' },
];

export function PreferencesContent() {
  const theme = useAppTheme();
  const styles = useAppThemeStyles(baseStyles);
  const { appearance, setAppearance: saveAppearance } = useAppThemeContext();
  const user = useAuth().session?.user;
  const [appearanceBusy, setAppearanceBusy] = useState(false);
  const [reminderSettings, setReminderSettings] = useState(() => readReminders(user?.user_metadata));
  const [timeDrafts, setTimeDrafts] = useState(() => {
    const saved = readReminders(user?.user_metadata);
    return { water: saved.water.time, activity: saved.activity.time, meals: saved.meals.time };
  });
  const [choosingLanguage, setChoosingLanguage] = useState(false);
  const [busyReminder, setBusyReminder] = useState<ReminderKey | null>(null);

  async function changeAppearance(next: AppearancePreference) {
    if (next === appearance || appearanceBusy) return;
    setAppearanceBusy(true);
    try {
      await saveAppearance(next);
    } catch {
      Alert.alert(s.saveFailed, s.checkInternet);
    } finally {
      setAppearanceBusy(false);
    }
  }

  async function pickLanguage(next: Language | null) {
    setChoosingLanguage(false);
    if (next === languageChoice) return;
    try {
      await changeLanguage(next);
    } catch {
      Alert.alert(s.saveFailed, s.tryLater);
    }
  }

  async function persistReminders(next: ReminderSettings) {
    if (!user) throw new Error(s.signInAgain);
    const { error } = await authClient().updateUser({ data: { horus_reminders: next } });
    if (error) throw error;
    setReminderSettings(next);
    await syncDailyReminders(next);
  }

  async function changeReminder(key: ReminderKey, enabled: boolean) {
    if (busyReminder) return;
    const old = reminderSettings[key];
    const requestedTime = timeDrafts[key];
    if (!validTime(requestedTime)) {
      setTimeDrafts(value => ({ ...value, [key]: old.time }));
      Alert.alert(s.invalidTime, s.chooseTime);
      return;
    }
    setBusyReminder(key);
    try {
      if (enabled) {
        const permission = await Notifications.getPermissionsAsync();
        const granted = permission.granted || (await Notifications.requestPermissionsAsync()).granted;
        if (!granted) {
          Alert.alert(s.permissionTitle, s.permission);
          return;
        }
      }
      await persistReminders({ ...reminderSettings, [key]: { enabled, time: requestedTime } });
      setTimeDrafts(value => ({ ...value, [key]: requestedTime }));
    } catch (cause) {
      Alert.alert(s.updateFailed, userMessage(cause, s.tryLater));
    } finally {
      setBusyReminder(null);
    }
  }

  async function changeReminderTime(key: ReminderKey, rawTime: string) {
    const time = rawTime.trim();
    const old = reminderSettings[key];
    if (!validTime(time)) {
      setTimeDrafts(value => ({ ...value, [key]: old.time }));
      Alert.alert(s.invalidTime, s.writeTime);
      return;
    }
    if (busyReminder) return;
    setBusyReminder(key);
    try {
      await persistReminders({ ...reminderSettings, [key]: { enabled: old.enabled, time } });
      setTimeDrafts(value => ({ ...value, [key]: time }));
    } catch {
      setTimeDrafts(value => ({ ...value, [key]: old.time }));
      Alert.alert(s.saveFailed, s.tryLater);
    } finally {
      setBusyReminder(null);
    }
  }

  return <View style={styles.content}>
    <View style={styles.section}>
      <Text accessibilityRole="header" style={styles.sectionTitle}>{s.application}</Text>
      <View style={styles.appearanceHeading}>
        <View style={styles.icon}><Ionicons name="color-palette-outline" size={19} color={theme.text} /></View>
        <View style={styles.copy}><Text style={styles.title}>{s.appearance}</Text><Text style={styles.detail}>{s.appearanceDetail}</Text></View>
      </View>
      <View accessibilityRole="radiogroup" accessibilityLabel={s.appearanceLabel} style={styles.appearanceOptions}>
        {appearanceChoices.map(choice => {
          const selected = appearance === choice.key;
          return <Pressable key={choice.key} accessibilityRole="radio" accessibilityLabel={choice.label} accessibilityState={{ checked: selected, disabled: appearanceBusy }} disabled={appearanceBusy} onPress={() => void changeAppearance(choice.key)} style={({ pressed }) => [styles.appearanceOption, selected && styles.appearanceOptionSelected, pressed && styles.pressed]}>
            <Ionicons name={choice.icon} size={16} color={selected ? theme.onPrimary : theme.secondaryText} />
            <Text numberOfLines={1} style={[styles.appearanceLabel, selected && styles.appearanceLabelSelected]}>{choice.label}</Text>
          </Pressable>;
        })}
      </View>
      <Pressable accessibilityRole="button" accessibilityLabel={s.language} onPress={() => setChoosingLanguage(true)} style={({ pressed }) => [styles.appearanceHeading, pressed && styles.pressed]}>
        <View style={styles.icon}><Ionicons name="language-outline" size={19} color={theme.text} /></View>
        <View style={styles.copy}><Text style={styles.title}>{s.language}</Text><Text style={styles.detail}>{languages.find(item => item.key === languageChoice)?.name ?? s.system}</Text></View>
        <Ionicons name="chevron-forward" size={18} color={theme.secondaryText} />
      </Pressable>
      <Modal visible={choosingLanguage} transparent animationType="slide" onRequestClose={() => setChoosingLanguage(false)}>
        <Pressable accessible={false} style={styles.backdrop} onPress={() => setChoosingLanguage(false)}>
          <Pressable accessible={false} style={styles.sheet}>
            <Text accessibilityRole="header" style={styles.sectionTitle}>{s.language}</Text>
            {languages.map((item, index) => {
              const selected = item.key === languageChoice;
              return <Pressable key={item.key ?? 'system'} accessibilityRole="radio" accessibilityState={{ checked: selected }} onPress={() => void pickLanguage(item.key)} style={({ pressed }) => [styles.languageRow, index > 0 && styles.rowDivider, pressed && styles.pressed]}>
                <Text style={[styles.languageName, selected && styles.languageSelected]}>{item.name ?? s.system}</Text>
                {selected && <Ionicons name="checkmark" size={20} color={theme.text} />}
              </Pressable>;
            })}
          </Pressable>
        </Pressable>
      </Modal>
    </View>

    <View style={styles.section}>
      <Text accessibilityRole="header" style={styles.sectionTitle}>{s.notifications}</Text>
      {(Object.keys(reminders) as ReminderKey[]).map((key, index) => <View key={key} style={[styles.reminder, index > 0 && styles.rowDivider]}>
        <View style={styles.reminderTop}>
          <View style={styles.icon}><Ionicons name={reminders[key].icon} size={19} color={theme.text} /></View>
          <View style={styles.copy}><Text style={styles.title}>{reminders[key].title}</Text><Text style={styles.detail}>{reminders[key].detail}</Text></View>
          <Switch accessibilityLabel={s.enable(reminders[key].title)} value={reminderSettings[key].enabled} disabled={busyReminder !== null} onValueChange={value => void changeReminder(key, value)} trackColor={{ false: theme.border, true: switchOnColor(theme) }} thumbColor="#FFFFFF" />
        </View>
        <View style={styles.timeRow}>
          <Text style={styles.detail}>{s.dailyTime}</Text>
          <TextInput accessibilityLabel={s.timeOf(reminders[key].title)} value={timeDrafts[key]} onChangeText={value => setTimeDrafts(old => ({ ...old, [key]: value }))} onEndEditing={event => void changeReminderTime(key, event.nativeEvent.text)} keyboardType="numbers-and-punctuation" maxLength={5} placeholder="18:00" placeholderTextColor={theme.placeholder} style={styles.timeInput} />
        </View>
      </View>)}
    </View>
  </View>;
}

const baseStyles = StyleSheet.create({
  content: { gap: 28 },
  section: { gap: 12 },
  sectionTitle: { color: theme.text, fontSize: 20, fontWeight: '600', letterSpacing: -0.45 },
  rowDivider: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: theme.subtleBorder },
  icon: { width: 28, alignItems: 'center', justifyContent: 'center' },
  copy: { flex: 1, gap: 4 },
  title: { color: theme.text, fontSize: 14, fontWeight: '600' },
  detail: { color: theme.secondaryText, fontSize: 12, lineHeight: 17 },
  appearanceHeading: { minHeight: 52, flexDirection: 'row', alignItems: 'center', gap: 11 },
  appearanceOptions: { flexDirection: 'row', gap: 4, marginLeft: 39, padding: 4, ...softButton, borderRadius: 999 },
  appearanceOption: { flex: 1, minHeight: 42, borderRadius: 999, paddingHorizontal: 7, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 5 },
  appearanceOptionSelected: { backgroundColor: theme.primary, ...softPrimary },
  appearanceLabel: { color: theme.secondaryText, fontSize: 11, fontWeight: '500' },
  appearanceLabelSelected: { color: theme.onPrimary, fontWeight: '600' },
  backdrop: { flex: 1, justifyContent: 'flex-end', backgroundColor: 'rgba(0,0,0,0.35)' },
  sheet: { backgroundColor: theme.surface, borderTopLeftRadius: 24, borderTopRightRadius: 24, paddingHorizontal: 20, paddingTop: 20, paddingBottom: 40, gap: 4 },
  languageRow: { minHeight: 52, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  languageName: { color: theme.text, fontSize: 16, fontWeight: '500' },
  languageSelected: { fontWeight: '700' },
  reminder: { gap: 8, paddingVertical: 8 },
  reminderTop: { minHeight: 58, flexDirection: 'row', alignItems: 'center', gap: 11 },
  timeRow: { minHeight: 42, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: theme.subtleBorder, marginLeft: 39, paddingTop: 7 },
  timeInput: { ...inputText, minWidth: 74, height: 38, paddingHorizontal: 10, paddingVertical: 0, ...softButton, borderRadius: 10, textAlign: 'center', color: theme.text, fontSize: 13 },
  pressed: { opacity: 0.55 },
});
