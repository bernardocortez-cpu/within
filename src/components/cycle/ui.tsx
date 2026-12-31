import type { ReactNode } from 'react';
import { Image, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { LinearGradient as Fade } from 'expo-linear-gradient';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { router } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import Ionicons from '@expo/vector-icons/Ionicons';
import { ScribbleScrollView } from '@/components/scribble-scroll';
import { locale } from '@/i18n';
import { fromKey } from '@/lib/day-key';
import { CYCLE_COLOR, useCycleLook } from './palette';
import { t } from './strings';

export const longDate = (key: string) => fromKey(key).toLocaleDateString(locale, { day: 'numeric', month: 'long' });

export function CycleScreen({ title = t.title, children }: { title?: string; children: ReactNode }) {
  const { p, image } = useCycleLook();
  const insets = useSafeAreaInsets();
  return <View style={{ flex: 1, backgroundColor: p.root }}>
    <StatusBar style={p.light ? 'dark' : 'light'} />
    <ScribbleScrollView contentContainerStyle={[styles.content, { paddingTop: insets.top + 10, paddingBottom: insets.bottom + 36 }]} keyboardShouldPersistTaps="handled" automaticallyAdjustKeyboardInsets showsVerticalScrollIndicator={false}>
      {/* The photo scrolls with the page and is gone before the first card. */}
      <View style={styles.sky} pointerEvents="none">
        <Image source={image} resizeMode="cover" style={styles.skyImage} />
        <Fade colors={[`rgba(${p.fade},0.1)`, `rgba(${p.fade},0.75)`, `rgb(${p.fade})`]} locations={[0, 0.6, 1]} style={StyleSheet.absoluteFill} />
      </View>
      <View style={styles.topBar}>
        <Pressable accessibilityRole="button" accessibilityLabel={t.back} hitSlop={8} onPress={() => (router.canGoBack() ? router.back() : router.replace('/'))} style={[styles.back, { backgroundColor: p.glass, borderColor: p.glassBorder }]}>
          <Ionicons name="chevron-back" size={22} color={p.text} />
        </Pressable>
        <Text accessibilityRole="header" numberOfLines={1} adjustsFontSizeToFit style={[styles.title, { color: p.text }]}>{title}</Text>
        <View style={{ width: 44 }} />
      </View>
      {children}
    </ScribbleScrollView>
  </View>;
}

export function Card({ children }: { children: ReactNode }) {
  const { p } = useCycleLook();
  return <View style={[styles.card, { backgroundColor: p.glass, borderColor: p.glassBorder }]}>{children}</View>;
}

/** The small coloured title of a card, with its icon, as on the other body screens. */
export function Kicker({ icon, children }: { icon: keyof typeof Ionicons.glyphMap; children: string }) {
  const { p } = useCycleLook();
  return <View style={styles.kickerRow}><Ionicons name={icon} size={18} color={p.accent} /><Text accessibilityRole="header" style={[styles.kicker, { color: p.accent }]}>{children}</Text></View>;
}

export function Heading({ children }: { children: string }) {
  const { p } = useCycleLook();
  return <Text accessibilityRole="header" style={[styles.heading, { color: p.text }]}>{children}</Text>;
}

export function Body({ children, strong = false }: { children: ReactNode; strong?: boolean }) {
  const { p } = useCycleLook();
  return <Text style={[styles.body, { color: strong ? p.text : p.secondaryText }, strong && styles.strong]}>{children}</Text>;
}

export function Action({ label, onPress, secondary = false, soft = false, disabled = false }: { label: string; onPress: () => void; secondary?: boolean; soft?: boolean; disabled?: boolean }) {
  const { p } = useCycleLook();
  return <Pressable accessibilityRole="button" accessibilityState={{ disabled }} disabled={disabled} onPress={onPress}
    style={({ pressed }) => [styles.action, secondary ? { borderWidth: 1, borderColor: soft ? p.glassBorder : p.border, backgroundColor: p.glass } : { backgroundColor: CYCLE_COLOR }, (pressed || disabled) && styles.dim]}>
    <Text style={[styles.actionText, { color: secondary ? p.text : '#FFFFFF' }]}>{label}</Text>
  </Pressable>;
}

export function DaysField({ label, value, onChange }: { label: string; value: string; onChange: (value: string) => void }) {
  const { p } = useCycleLook();
  return <View style={styles.field}>
    <Text style={[styles.fieldLabel, { color: p.text }]}>{label}</Text>
    <TextInput accessibilityLabel={label} value={value} onChangeText={text => onChange(text.replace(/\D/g, ''))} keyboardType="number-pad" maxLength={2}
      placeholder="–" placeholderTextColor={p.secondaryText} style={[styles.input, { borderColor: p.border, color: p.text }]} />
  </View>;
}

/** '' means "I don't know"; anything outside the range is refused with `false`. */
export function parseDays(value: string, min: number, max: number): number | null | false {
  if (!value) return null;
  const n = Number(value);
  return Number.isInteger(n) && n >= min && n <= max ? n : false;
}

const styles = StyleSheet.create({
  content: { paddingHorizontal: 16, gap: 14, width: '100%', maxWidth: 640, alignSelf: 'center' },
  sky: { position: 'absolute', top: 0, left: 0, right: 0, height: 230, overflow: 'hidden' },
  skyImage: { width: '100%', height: 340 },
  topBar: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8, marginBottom: 8 },
  back: { width: 44, height: 44, borderRadius: 22, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
  title: { flex: 1, textAlign: 'center', fontSize: 28, fontWeight: '600', letterSpacing: -1 },
  card: { borderWidth: 1, borderRadius: 22, padding: 16, gap: 10 },
  kickerRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  kicker: { fontSize: 15, fontWeight: '600' },
  heading: { fontSize: 18, fontWeight: '600', letterSpacing: -0.4 },
  body: { fontSize: 15, lineHeight: 22 },
  strong: { fontWeight: '600' },
  action: { minHeight: 52, borderRadius: 26, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 16, paddingVertical: 12 },
  actionText: { fontSize: 16, fontWeight: '600', textAlign: 'center' },
  dim: { opacity: 0.6 },
  field: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  fieldLabel: { flex: 1, fontSize: 15, lineHeight: 21 },
  input: { width: 72, minHeight: 44, borderRadius: 14, borderWidth: 1, fontSize: 17, textAlign: 'center' },
});
