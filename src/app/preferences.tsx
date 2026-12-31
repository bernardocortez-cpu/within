import { StyleSheet } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import { SettingsIntro, SettingsNavigation } from '@/components/settings-ui';
import { PreferencesContent } from '@/components/preferences-content';
import { appTheme as theme, useAppTheme, useAppThemeStyles } from '@/theme/app-theme';
import { ScribbleScrollView } from '@/components/scribble-scroll';
import { strings } from '@/i18n';

const s = strings({
  pt: {
    back: 'Voltar ao perfil',
    title: 'Preferências',
    description: 'Ajusta a aparência, o idioma e os lembretes.',
  },
  en: {
    back: 'Back to profile',
    title: 'Preferences',
    description: 'Adjust appearance, language and reminders.',
  },
  es: {
    back: 'Volver al perfil',
    title: 'Preferencias',
    description: 'Ajusta la apariencia, el idioma y los recordatorios.',
  },
  fr: {
    back: 'Retour au profil',
    title: 'Préférences',
    description: 'Règle l’apparence, la langue et les rappels.',
  },
  de: {
    back: 'Zurück zum Profil',
    title: 'Einstellungen',
    description: 'Passe Darstellung, Sprache und Erinnerungen an.',
  },
  it: {
    back: 'Torna al profilo',
    title: 'Preferenze',
    description: 'Regola aspetto, lingua e promemoria.',
  },
});

export default function PreferencesRoute() {
  const theme = useAppTheme();
  const styles = useAppThemeStyles(baseStyles);
  return <SafeAreaView style={styles.root} edges={['top', 'left', 'right', 'bottom']}>
    <StatusBar style={theme.statusBar} />
    <SettingsNavigation label={s.back} />
    <ScribbleScrollView style={styles.scroll} contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled" automaticallyAdjustKeyboardInsets>
      <SettingsIntro title={s.title} description={s.description} />
      <PreferencesContent />
    </ScribbleScrollView>
  </SafeAreaView>;
}

const baseStyles = StyleSheet.create({
  root: { flex: 1, backgroundColor: theme.background },
  scroll: { flex: 1 },
  content: { paddingHorizontal: 22, paddingTop: 18, paddingBottom: 40, gap: 26, width: '100%', maxWidth: 640, alignSelf: 'center' },
});
