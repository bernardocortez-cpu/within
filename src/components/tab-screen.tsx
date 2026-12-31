import { StyleSheet, View, type ViewProps } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { SafeAreaView } from 'react-native-screens/experimental';
import { useAddMenuOpen } from '@/components/add-menu-state';

/** Screens can extend scrollable content behind the floating iOS bar and adjust scroll insets themselves. */
export function TabScreen({ style, children, ...props }: ViewProps) {
  const dimmed = useAddMenuOpen();
  const insets = useSafeAreaInsets();
  return <SafeAreaView {...props} style={[{ flex: 1 }, style]} edges={{ top: true, bottom: false, left: true, right: true }}>
    {children}
    {/* Drawn inside the screen so it reaches under the floating bar, which then sits on the same shade as the menu. */}
    {dimmed ? <View pointerEvents="none" style={[StyleSheet.absoluteFill, { top: -insets.top, backgroundColor: 'rgba(16, 18, 22, 0.12)' }]} /> : null}
  </SafeAreaView>;
}
