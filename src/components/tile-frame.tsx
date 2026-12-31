import type { ReactNode } from 'react';
import { View } from 'react-native';
import { themes, useAppTheme, GLASS_RIM } from '@/theme/app-theme';

/**
 * A fine rim around an app icon, drawn outside the artwork (the icon itself is never touched),
 * in the same style as the app's glass cards. The frame is 1pt larger on each side than the icon.
 */
export function TileFrame({ size, radius, children }: { size: number; radius: number; children: ReactNode }) {
  const theme = useAppTheme();
  const rim = theme === themes.dark ? { borderColor: 'rgba(255,255,255,0.12)' } : GLASS_RIM;
  return <View style={{ width: size + 2, height: size + 2, borderRadius: radius + 1, borderWidth: 1, ...rim, alignItems: 'center', justifyContent: 'center' }}>{children}</View>;
}
