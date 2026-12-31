import { Stack } from 'expo-router';
import { useAppThemeContext } from '@/theme/app-theme';

export default function ActivityLayout() {
  const { theme: appTheme } = useAppThemeContext();
  return <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: appTheme.background }, animation: 'slide_from_right' }}>
    <Stack.Screen name="settings" options={{ gestureEnabled: false }} />
  </Stack>;
}
