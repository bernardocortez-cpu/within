import type { ReactNode, ComponentProps } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { goBack } from '@/lib/go-back';
import Ionicons from '@expo/vector-icons/Ionicons';
import { appTheme as theme, themes, DARK_CARD, useAppTheme, useAppThemeStyles } from '@/theme/app-theme';
import { strings } from '@/i18n';

const s = strings({
  pt: {
    back: 'Voltar',
    profile: 'Perfil',
  },
  en: {
    back: 'Back',
    profile: 'Profile',
  },
  es: {
    back: 'Volver',
    profile: 'Perfil',
  },
  fr: {
    back: 'Retour',
    profile: 'Profil',
  },
  de: {
    back: 'Zurück',
    profile: 'Profil',
  },
  it: {
    back: 'Indietro',
    profile: 'Profilo',
  },
});

type IconName = ComponentProps<typeof Ionicons>['name'];

export function SettingsNavigation({ label = s.back }: { label?: string }) {
  const theme = useAppTheme();
  const styles = useAppThemeStyles(baseStyles);
  return <View style={styles.navigation}>
    <Pressable accessibilityRole="button" accessibilityLabel={label} onPress={() => goBack()} style={({ pressed }) => [styles.back, pressed && styles.pressed]}>
      <Ionicons name="chevron-back" size={19} color={theme.text} />
      <Text style={styles.backLabel}>{s.profile}</Text>
    </Pressable>
  </View>;
}

export function SettingsIntro({ title, description }: { title: string; description?: string }) {
  const styles = useAppThemeStyles(baseStyles);
  return <View style={styles.intro}>
    <Text accessibilityRole="header" numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.6} style={styles.title}>{title}</Text>
    {!!description && <Text style={styles.description}>{description}</Text>}
  </View>;
}

export function SettingsSurface({ children, style }: { children: ReactNode; style?: object }) {
  const styles = useAppThemeStyles(baseStyles);
  return <View style={[styles.surface, style]}>{children}</View>;
}

export function SettingsRow({ icon, iconSize = 19, title, detail, onPress, destructive = false }: {
  icon: IconName; iconSize?: number; title: string; detail?: string; onPress: () => void; destructive?: boolean;
}) {
  const theme = useAppTheme();
  const styles = useAppThemeStyles(baseStyles);
  return <Pressable accessibilityRole="button" onPress={onPress} style={({ pressed }) => [styles.row, theme === themes.dark && DARK_CARD, pressed && styles.pressed]}>
    <View style={styles.rowIcon}><Ionicons name={icon} size={iconSize} color={destructive ? theme.error : theme.text} accessible={false} /></View>
    <View style={styles.rowCopy}><Text style={[styles.rowTitle, destructive && styles.destructiveText]}>{title}</Text>{!!detail && <Text style={styles.rowDetail}>{detail}</Text>}</View>
    <Ionicons name="chevron-forward" size={17} color={theme.secondaryText} accessible={false} />
  </Pressable>;
}

export function SettingsSectionTitle({ children }: { children: string }) {
  const styles = useAppThemeStyles(baseStyles);
  return <Text accessibilityRole="header" style={styles.sectionTitle}>{children}</Text>;
}

const baseStyles = StyleSheet.create({
  navigation: { minHeight: 44, width: '100%', maxWidth: 640, alignSelf: 'center', justifyContent: 'center', paddingHorizontal: 17 },
  back: { minHeight: 44, flexDirection: 'row', alignItems: 'center', alignSelf: 'flex-start', gap: 1, paddingHorizontal: 3 },
  backLabel: { color: theme.text, fontSize: 16, letterSpacing: -0.2 },
  intro: { gap: 8, marginBottom: 5 },
  title: { color: theme.text, fontSize: 34, fontWeight: '600', letterSpacing: -1.35 },
  description: { color: theme.secondaryText, fontSize: 15, lineHeight: 22, maxWidth: 520 },
  surface: { backgroundColor: 'transparent', gap: 10 },
  row: { minHeight: 64, flexDirection: 'row', alignItems: 'center', gap: 14, paddingVertical: 10, paddingHorizontal: 16, borderRadius: 20, borderWidth: 1, borderColor: theme.subtleBorder, backgroundColor: theme.surface },
  rowIcon: { width: 23, alignItems: 'center', justifyContent: 'center' },
  rowCopy: { flex: 1, gap: 4 }, rowTitle: { color: theme.text, fontSize: 16, fontWeight: '500' }, rowDetail: { color: theme.secondaryText, fontSize: 13, lineHeight: 18 },
  sectionTitle: { color: theme.text, fontSize: 17, fontWeight: '600', letterSpacing: -0.25, marginBottom: 6 },
  destructiveText: { color: theme.error }, pressed: { opacity: 0.55 },
});
