import { BrandHeader } from '@/components/brand-header';
import type { ComponentProps } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';
import { goBack } from '@/lib/go-back';
import { WelcomeButton } from '@/components/welcome-button';
import { appTheme as theme, useAppTheme, useAppThemeStyles, softCard, softButton, inputText, softPrimary } from '@/theme/app-theme';
import { strings } from '@/i18n';

const s = strings({
  pt: { back: 'Voltar' }, en: { back: 'Back' }, es: { back: 'Volver' }, fr: { back: 'Retour' }, de: { back: 'Zurück' }, it: { back: 'Indietro' },
});

type Icon = ComponentProps<typeof Ionicons>['name'];
export function ActivityHeader({ title, back = false, compact = false, action }: { title: string; back?: boolean; compact?: boolean; action?: { icon: Icon; label: string; onPress: () => void } }) {
  const theme = useAppTheme();
  const styles = useAppThemeStyles(baseStyles);
  return <View style={[styles.header, compact && styles.compact]}>
    <BrandHeader />
    <View style={styles.heading}>
      {back && <Pressable accessibilityRole="button" accessibilityLabel={s.back} onPress={() => goBack()} style={styles.back}><Ionicons name="chevron-back-outline" size={24} color={theme.text} /></Pressable>}
      <Text accessibilityRole="header" style={styles.title}>{title}</Text>
      {action && <Pressable accessibilityRole="button" accessibilityLabel={action.label} onPress={action.onPress} style={styles.action}><Ionicons name={action.icon} size={21} color={theme.text} /></Pressable>}
    </View>
  </View>;
}
export function PrimaryAction({ label, onPress, disabled = false, icon = 'arrow-forward-outline' }: { label: string; onPress: () => void; disabled?: boolean; icon?: Icon | null }) {
  const theme = useAppTheme();
  const styles = useAppThemeStyles(baseStyles);
  return <WelcomeButton style={styles.primary} disabled={disabled} onPress={onPress}><Text style={styles.primaryText}>{label}</Text>{icon ? <Ionicons name={icon} size={21} color={theme.onPrimary} /> : null}</WelcomeButton>;
}
export function Metric({ label, value, unit }: { label: string; value: string; unit?: string }) {
  const styles = useAppThemeStyles(baseStyles);
  return <View style={styles.metric}><Text style={styles.metricLabel}>{label}</Text><Text style={styles.metricValue}>{value}{unit && <Text style={styles.unit}> {unit}</Text>}</Text></View>;
}
export const activityStyles = StyleSheet.create({
  root: { flex: 1, backgroundColor: theme.background },
  content: { paddingHorizontal: 20, paddingBottom: 28, gap: 18 },
  card: { ...softCard, borderRadius: 22, padding: 18, backgroundColor: theme.surface, gap: 16 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  section: { color: theme.text, fontSize: 19, fontWeight: '600', letterSpacing: -0.5 },
  secondary: { color: theme.secondaryText, fontSize: 13, lineHeight: 20 },
  error: { color: theme.error, fontSize: 13, lineHeight: 20 },
  input: { ...inputText, ...softButton, borderRadius: 16, paddingHorizontal: 16, paddingVertical: 14, color: theme.text, fontSize: 15, minHeight: 50, backgroundColor: theme.surface },
  label: { color: theme.secondaryText, fontSize: 12, fontWeight: '500', marginBottom: 6 },
});
const baseStyles = StyleSheet.create({
  header: { paddingHorizontal: 20, paddingBottom: 20, gap: 16 },
  compact: { paddingBottom: 10, gap: 2 },
  heading: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  title: { flex: 1, color: theme.text, fontSize: 31, fontWeight: '600', letterSpacing: -1 },
  action: { width: 44, height: 44, borderRadius: 22, ...softButton, justifyContent: 'center', alignItems: 'center' },
  back: { minWidth: 34, minHeight: 44, justifyContent: 'center', marginLeft: -7 },
  primary: { minHeight: 50, borderRadius: 999, backgroundColor: theme.primary, ...softPrimary, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 13, paddingHorizontal: 20, paddingVertical: 13 },
  primaryText: { color: theme.onPrimary, fontSize: 14, fontWeight: '600' },
  metric: { flex: 1, gap: 6 },
  metricLabel: { color: theme.secondaryText, fontSize: 12 },
  metricValue: { color: theme.text, fontSize: 23, fontWeight: '500', letterSpacing: -0.7, fontVariant: ['tabular-nums'] },
  unit: { color: theme.secondaryText, fontSize: 12, fontWeight: '400', letterSpacing: 0 },
});
