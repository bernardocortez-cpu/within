import { useEffect } from 'react';
import { View } from 'react-native';
import { Redirect } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { useAuth } from '@/features/auth/provider';
import { LoginScreen } from '@/components/login-screen';
import { useAppTheme } from '@/theme/app-theme';

// Keep the native splash up until the saved session is known, so a signed-in person never sees the login screen flash by.
void SplashScreen.preventAutoHideAsync().catch(() => undefined);

export default function IndexRoute() {
  const { session, recovery, loading } = useAuth();
  const theme = useAppTheme();
  useEffect(() => {
    if (!loading) { void SplashScreen.hideAsync().catch(() => undefined); return; }
    // Never leave the splash up if the session check hangs.
    const fallback = setTimeout(() => { void SplashScreen.hideAsync().catch(() => undefined); }, 5000);
    return () => clearTimeout(fallback);
  }, [loading]);
  if (loading) return <View style={{ flex: 1, backgroundColor: theme.background }} />;
  if (session) return <Redirect href={recovery ? '/reset-password' : '/(tabs)'} />;
  return <LoginScreen />;
}
