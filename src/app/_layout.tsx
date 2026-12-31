import { WellnessProvider } from '@/features/wellness/provider';
import { HealthProvider } from '@/features/health/context';
import '@/features/activity/task';
import { ActivityProvider } from '@/features/activity/provider';
import { useEffect, useRef } from 'react';
import { cancelDailyReminders, readReminders, syncDailyReminders } from '@/features/reminders/daily';
import { installDiagnostics, setDiagnosticsUser } from '@/features/diagnostics';
import { noteDiagnostic } from '@/features/diagnostics/note';
import { DarkTheme, DefaultTheme, ThemeProvider, Stack } from 'expo-router';
import { AppState } from 'react-native';
import * as Notifications from 'expo-notifications';
import { StatusBar } from 'expo-status-bar';
import * as SystemUI from 'expo-system-ui';
import { AuthProvider, useAuth } from '@/features/auth/provider';
import { saveAccountLanguage } from '@/features/auth/service';
import { useAppThemeContext } from '@/theme/app-theme';
import { AppThemeProvider } from '@/theme/theme-provider';
import { AppErrorScreen } from '@/components/app-error-screen';
import { language, strings } from '@/i18n';
import { useCycleReminders } from '@/features/cycle/reminders';

const s = strings({
  pt: {
    title: 'Algo correu mal',
    message: 'A Within teve um problema inesperado. Os teus dados estão guardados. Tenta novamente.',
    retry: 'Tentar novamente',
  },
  en: {
    title: 'Something went wrong',
    message: 'Within ran into an unexpected problem. Your data is saved. Try again.',
    retry: 'Try again',
  },
  es: {
    title: 'Algo ha ido mal',
    message: 'Within ha tenido un problema inesperado. Tus datos están guardados. Vuelve a intentarlo.',
    retry: 'Volver a intentar',
  },
  fr: {
    title: 'Un problème est survenu',
    message: 'Within a rencontré un problème inattendu. Tes données sont enregistrées. Réessaie.',
    retry: 'Réessayer',
  },
  de: {
    title: 'Etwas ist schiefgelaufen',
    message: 'In Within ist ein unerwartetes Problem aufgetreten. Deine Daten sind gespeichert. Versuche es erneut.',
    retry: 'Erneut versuchen',
  },
  it: {
    title: 'Qualcosa è andato storto',
    message: 'Within ha riscontrato un problema imprevisto. I tuoi dati sono salvati. Riprova.',
    retry: 'Riprova',
  },
});

// Without a handler, reminders that arrive while the app is open are dropped silently.
Notifications.setNotificationHandler({
  handleNotification: async () => ({ shouldShowBanner: true, shouldShowList: true, shouldPlaySound: true, shouldSetBadge: false }),
});

/** Shown instead of a blank or English crash screen when a screen throws while rendering. */
export function ErrorBoundary({ error, retry }: { error: Error; retry: () => Promise<void> }) {
  useEffect(() => { noteDiagnostic('screen_crash', { detail: `${error.name}: ${error.message}`, urgent: true }); }, [error]);
  return <AppErrorScreen title={s.title} message={s.message} action={s.retry} onAction={() => { void retry(); }} />;
}

function Navigation() {
  const { session, recovery } = useAuth();
  const { scheme: activeScheme, theme: appTheme } = useAppThemeContext();

  useEffect(() => {
    void SystemUI.setBackgroundColorAsync(appTheme.background).catch(() => undefined);
  }, [appTheme.background]);

  useEffect(() => { installDiagnostics(); }, []);
  const diagnosticsUserId = session?.user.id ?? null;
  useEffect(() => { setDiagnosticsUser(diagnosticsUserId); }, [diagnosticsUserId]);

  const navigationTheme = {
    ...({ light: DefaultTheme, dark: DarkTheme }[activeScheme]),
    colors: {
      ...({ light: DefaultTheme, dark: DarkTheme }[activeScheme].colors),
      background: appTheme.background,
      card: appTheme.background,
      text: appTheme.text,
      border: appTheme.border,
    },
  };

  return (
    <ThemeProvider value={navigationTheme}>
      <StatusBar style={appTheme.statusBar} />
      <Stack
        screenOptions={{
          headerShown: false,
          contentStyle: { backgroundColor: appTheme.background },
          animation: 'fade',
        }}
      >
        <Stack.Screen name="index" />
        <Stack.Screen name="sign-in" />
        <Stack.Screen name="sign-up" />
        <Stack.Screen name="forgot-password" />
        <Stack.Screen name="auth/callback" />
        <Stack.Screen name="privacy" />
        <Stack.Screen name="delete-account" />
        <Stack.Protected guard={Boolean(session)}>
          <Stack.Screen name="reset-password" />
        </Stack.Protected>
        <Stack.Protected guard={Boolean(session) && !recovery}>
          <Stack.Screen name="(tabs)" />
          <Stack.Screen name="strength" options={{ animation: 'slide_from_right' }} />
          <Stack.Screen name="nutrition" options={{ animation: 'slide_from_right', gestureEnabled: false }} />
          <Stack.Screen name="activity" options={{ animation: 'slide_from_right', gestureEnabled: false }} />
          <Stack.Screen name="sleep" options={{ animation: 'slide_from_right' }} />
          <Stack.Screen name="recovery" options={{ animation: 'slide_from_right' }} />
          <Stack.Screen name="strain" options={{ animation: 'slide_from_right' }} />
          <Stack.Screen name="energy" options={{ animation: 'slide_from_right' }} />
          <Stack.Screen name="cycle/index" options={{ animation: 'slide_from_right' }} />
          <Stack.Screen name="cycle/log" options={{ animation: 'slide_from_right' }} />
          <Stack.Screen name="cycle/history" options={{ animation: 'slide_from_right' }} />
          <Stack.Screen name="cycle/settings" options={{ animation: 'slide_from_right' }} />
          <Stack.Screen name="cycle/partner" options={{ animation: 'slide_from_right' }} />
          <Stack.Screen name="partner" options={{ animation: 'slide_from_right' }} />
          <Stack.Screen name="stress" options={{ animation: 'slide_from_right' }} />
          <Stack.Screen name="account" options={{ animation: 'slide_from_right' }} />
          <Stack.Screen name="about" options={{ animation: 'slide_from_right' }} />
          <Stack.Screen name="preferences" options={{ animation: 'slide_from_right' }} />
          <Stack.Screen name="permissions" options={{ animation: 'slide_from_right' }} />
          <Stack.Screen name="health-app" options={{ animation: 'slide_from_right' }} />
        </Stack.Protected>
      </Stack>
    </ThemeProvider>
  );
}

/** Keeps the cycle reminders in step with the settings, and cancels them on leaving or changing account. */
function CycleReminders() {
  useCycleReminders();
  return null;
}

/**
 * Schedules the account's daily reminders again after a reinstall or on another phone, and cancels them without a
 * session. Runs again on coming back to the app, in case the permission was given meanwhile.
 */
function DailyReminders() {
  const { session, loading, error } = useAuth();
  const saved = session ? JSON.stringify(readReminders(session.user.user_metadata)) : '';
  useEffect(() => {
    // A session that could not be read (no network) is not a sign-out: what is scheduled stays as it is.
    if (loading || (error && !saved)) return;
    const apply = () => { (saved ? syncDailyReminders(JSON.parse(saved)) : cancelDailyReminders()).catch(() => undefined); };
    apply();
    const subscription = AppState.addEventListener('change', state => { if (state === 'active') apply(); });
    return () => subscription.remove();
  }, [loading, error, saved]);
  return null;
}

/**
 * Keeps the account's language in step with the app, for the emails. Once per account each time the app opens, so two
 * phones in different languages do not keep overwriting each other. Without a network, it goes on the next opening.
 */
function AccountLanguage() {
  const { session, loading } = useAuth();
  const checked = useRef<string | null>(null);
  const userId = session?.user.id;
  const saved = session?.user.user_metadata?.language;
  useEffect(() => {
    if (loading || !userId || checked.current === userId) return;
    checked.current = userId;
    if (saved !== language) saveAccountLanguage().catch(() => undefined);
  }, [loading, userId, saved]);
  return null;
}

export default function RootLayout() {
  return <AuthProvider><ActivityProvider><WellnessProvider><HealthProvider><AppThemeProvider><CycleReminders /><DailyReminders /><AccountLanguage /><Navigation /></AppThemeProvider></HealthProvider></WellnessProvider></ActivityProvider></AuthProvider>;
}
