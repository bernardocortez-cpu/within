import type { ReactNode } from 'react';
import { Image, StyleSheet, View } from 'react-native';
import { HEADER_WORDMARK_SIZE } from '@/theme/branding';
import { appTheme as theme, useAppThemeStyles } from '@/theme/app-theme';

/** Always placed directly below the screen's top safe area. */
export function BrandHeader({ leading, trailing }: { leading?: ReactNode; trailing?: ReactNode }) {
  const styles = useAppThemeStyles(baseStyles);
  return <View style={styles.header}>
    <View style={styles.leading}>{leading}</View>
    <Image accessibilityLabel="Within" source={require('@/assets/images/wordmark-white.png')} resizeMode="contain" style={styles.logo} />
    <View style={styles.trailing}>{trailing}</View>
  </View>;
}
const baseStyles = StyleSheet.create({
  header: { height: 44, width: '100%', position: 'relative' },
  logo: { ...HEADER_WORDMARK_SIZE, position: 'absolute', top: 0, left: '50%', marginLeft: -HEADER_WORDMARK_SIZE.width / 2, tintColor: theme.brandIcon },
  leading: { position: 'absolute', left: 0, top: 0, height: 44, justifyContent: 'center' },
  trailing: { position: 'absolute', right: 0, top: 0, height: 44, justifyContent: 'center' },
});
