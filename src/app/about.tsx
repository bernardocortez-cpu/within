import Constants from 'expo-constants';
import { Linking, Pressable, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import { appTheme as theme, useAppTheme, useAppThemeStyles } from '@/theme/app-theme';

import { SettingsIntro, SettingsNavigation } from '@/components/settings-ui';
import { ScribbleScrollView } from '@/components/scribble-scroll';
import { strings } from '@/i18n';

const s = strings({
  pt: {
    back: 'Voltar ao perfil',
    title: 'Sobre a Within',
    version: 'Versão',
    developedBy: 'Desenvolvido por',
    exerciseData: 'Dados dos exercícios',
  },
  en: {
    back: 'Back to profile',
    title: 'About Within',
    version: 'Version',
    developedBy: 'Developed by',
    exerciseData: 'Exercise data by',
  },
  es: {
    back: 'Volver al perfil',
    title: 'Acerca de Within',
    version: 'Versión',
    developedBy: 'Desarrollado por',
    exerciseData: 'Datos de los ejercicios',
  },
  fr: {
    back: 'Retour au profil',
    title: 'À propos de Within',
    version: 'Version',
    developedBy: 'Développé par',
    exerciseData: 'Données des exercices',
  },
  de: {
    back: 'Zurück zum Profil',
    title: 'Über Within',
    version: 'Version',
    developedBy: 'Entwickelt von',
    exerciseData: 'Übungsdaten von',
  },
  it: {
    back: 'Torna al profilo',
    title: 'Informazioni su Within',
    version: 'Versione',
    developedBy: 'Sviluppato da',
    exerciseData: 'Dati degli esercizi',
  },
});

export default function AboutRoute() {
  const theme = useAppTheme();
  const styles = useAppThemeStyles(baseStyles);
  const version = Constants.expoConfig?.version ?? '—';
  return <SafeAreaView style={styles.root} edges={['top', 'left', 'right', 'bottom']}>
    <StatusBar style={theme.statusBar} />
    <SettingsNavigation label={s.back} />
    <ScribbleScrollView contentContainerStyle={styles.content}>
      <SettingsIntro title={s.title} />

      <View style={styles.details}>
        <View style={styles.detailRow}><Text style={styles.label}>{s.version}</Text><Text style={styles.value}>{version}</Text></View>
        <View style={styles.divider} />
        <View style={styles.detailRow}><Text style={styles.label}>{s.developedBy}</Text><Text style={styles.value}>Bernardo Cortez</Text></View>
        <View style={styles.divider} />
        {/* Credit required by the RepDB licence. */}
        <Pressable accessibilityRole="link" onPress={() => { void Linking.openURL('https://repdb.co').catch(() => undefined); }} style={({ pressed }) => [styles.detailRow, pressed && styles.pressed]}>
          <Text style={styles.label}>{s.exerciseData}</Text><Text style={[styles.value, styles.link]}>RepDB (repdb.co)</Text>
        </Pressable>
      </View>
    </ScribbleScrollView>
  </SafeAreaView>;
}

const baseStyles = StyleSheet.create({
  root: { flex: 1, backgroundColor: theme.background },
  content: { paddingHorizontal: 22, paddingTop: 18, paddingBottom: 36, gap: 18, width: '100%', maxWidth: 640, alignSelf: 'center' },
  details: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: theme.subtleBorder },
  detailRow: { minHeight: 56, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 18 },
  divider: { height: StyleSheet.hairlineWidth, backgroundColor: theme.subtleBorder },
  label: { color: theme.secondaryText, fontSize: 14 }, value: { color: theme.text, fontSize: 14, fontWeight: '500' },
  link: { textDecorationLine: 'underline' }, pressed: { opacity: 0.6 },
});
