import { GlassView, isLiquidGlassAvailable } from 'expo-glass-effect';
import { useEffect, useState } from 'react';
import { Animated, Easing, Image, Pressable, StyleSheet, Text, View } from 'react-native';
import { HANDWRITTEN } from '@/components/scribble-scroll';
import { strings } from '@/i18n';
import { useAppThemeContext } from '@/theme/app-theme';

// The same material as the tab bar under it. Before iOS 26 it is a solid card with the app's rim.
const GLASS = isLiquidGlassAvailable();

const s = strings({
  pt: { soon: 'Em breve!', soonLabel: 'em breve', close: 'Fechar' },
  en: { soon: 'Soon!', soonLabel: 'coming soon', close: 'Close' },
  es: { soon: '¡Pronto!', soonLabel: 'próximamente', close: 'Cerrar' },
  fr: { soon: 'Bientôt !', soonLabel: 'bientôt disponible', close: 'Fermer' },
  de: { soon: 'Bald!', soonLabel: 'demnächst', close: 'Schließen' },
  it: { soon: 'In arrivo!', soonLabel: 'in arrivo', close: 'Chiudi' },
});

/** What the Within Intelligence button of the tab bar opens while it is not built yet. `bottom` is the height of the bar. */
export function IntelligencePeek({ open, bottom, onClose }: { open: boolean; bottom: number; onClose: () => void }) {
  const { theme } = useAppThemeContext();
  // Stays on screen after closing until the card has shrunk back into the button.
  const [mounted, setMounted] = useState(open);
  if (open && !mounted) setMounted(true);
  const [card] = useState(() => new Animated.Value(0));
  useEffect(() => {
    // Only movement and size: fading a glass view, or a parent of it, makes the glass disappear.
    const animation = open
      ? Animated.spring(card, { toValue: 1, damping: 17, stiffness: 240, mass: 0.8, useNativeDriver: true })
      : Animated.timing(card, { toValue: 0, duration: 160, easing: Easing.in(Easing.cubic), useNativeDriver: true });
    animation.start(({ finished }) => { if (finished && !open) setMounted(false); });
    return () => animation.stop();
  }, [open, card]);
  if (!mounted) return null;
  const Panel = GLASS ? GlassView : View;
  const dark = theme.background === '#131417';
  return (
    <View pointerEvents={open ? 'auto' : 'none'} style={[StyleSheet.absoluteFill, { bottom }]}>
      {/* Invisible: a touch outside the card closes it. */}
      <Pressable accessibilityRole="button" accessibilityLabel={s.close} onPress={onClose} style={StyleSheet.absoluteFill} />
      {/* Grows out of the button, at the bottom right. */}
      <Animated.View style={[styles.place, { transform: [{ translateY: card.interpolate({ inputRange: [0, 1], outputRange: [46, 0] }) }, { scale: card.interpolate({ inputRange: [0, 1], outputRange: [0.02, 1] }) }] }]}>
        <Panel {...(GLASS ? { glassEffectStyle: 'regular' as const, colorScheme: dark ? 'dark' as const : 'light' as const } : null)} style={[styles.panel, dark ? styles.edgeDark : styles.edge, !GLASS && { backgroundColor: theme.surface }]}>
          <View accessible accessibilityLabel={`Within Intelligence, ${s.soonLabel}`} style={styles.item}>
            <Image source={require('@/assets/images/mascot.png')} style={[styles.mascot, { tintColor: theme.text }]} />
            <Text style={[styles.label, { color: theme.text }]}>Within Intelligence</Text>
            <Text style={[styles.tag, { color: theme.secondaryText }]}>{s.soon}</Text>
          </View>
        </Panel>
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  place: { position: 'absolute', right: 21, bottom: 0, transformOrigin: 'right bottom' },
  panel: { paddingVertical: 18, paddingHorizontal: 26, borderRadius: 34, borderCurve: 'continuous' },
  edge: { borderWidth: 1, borderColor: 'rgba(255,255,255,0.95)', boxShadow: '0 4px 24px rgba(16, 18, 22, 0.10)' },
  edgeDark: { borderWidth: 1, borderColor: 'rgba(255,255,255,0.12)', boxShadow: '0 4px 24px rgba(0, 0, 0, 0.4)' },
  item: { alignItems: 'center', gap: 4 },
  mascot: { width: 56, height: 56 },
  label: { fontSize: 14, lineHeight: 18, fontWeight: '600' },
  tag: { fontFamily: HANDWRITTEN, fontSize: 15, lineHeight: 19 },
});
