import { useEffect, useState } from 'react';
import { Image, StyleSheet, Text, View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaView } from 'react-native-safe-area-context';
import Animated, { cancelAnimation, Easing, useAnimatedStyle, useReducedMotion, useSharedValue, withRepeat, withTiming } from 'react-native-reanimated';
import { finishCode } from '@/features/auth/service';
import { useAuth } from '@/features/auth/provider';
import { authErrorMessage } from '@/features/auth/errors';
import { WelcomeButton } from '@/components/welcome-button';
import { appTheme as theme, useAppTheme, useAppThemeStyles, softPrimary } from '@/theme/app-theme';
import { strings } from '@/i18n';

const s = strings({
  pt: {
    title: 'Quase lá',
    confirming: 'A confirmar o teu acesso…',
    failedTitle: 'Não conseguimos entrar',
    back: 'Voltar',
  },
  en: {
    title: 'Almost there',
    confirming: 'Confirming your sign-in…',
    failedTitle: 'We couldn’t sign you in',
    back: 'Back',
  },
  es: {
    title: 'Ya casi está',
    confirming: 'Confirmando tu acceso…',
    failedTitle: 'No hemos podido entrar',
    back: 'Volver',
  },
  fr: {
    title: 'On y est presque',
    confirming: 'Vérification de ta connexion…',
    failedTitle: 'Connexion impossible',
    back: 'Retour',
  },
  de: {
    title: 'Fast geschafft',
    confirming: 'Dein Zugang wird bestätigt…',
    failedTitle: 'Anmeldung nicht möglich',
    back: 'Zurück',
  },
  it: {
    title: 'Ci siamo quasi',
    confirming: 'Conferma dell’accesso…',
    failedTitle: 'Non siamo riusciti ad accedere',
    back: 'Indietro',
  },
});

/** The mascot, running on the spot while the link is checked and standing still if it failed. */
function Runner({ still }: { still: boolean }) {
  const theme = useAppTheme();
  const styles = useAppThemeStyles(baseStyles);
  const reduceMotion = useReducedMotion();
  const height = useSharedValue(0);
  const moving = !still && !reduceMotion;
  useEffect(() => {
    // Always from the ground: a repeat started mid-air would take that height as its floor.
    height.set(0);
    // Rises slowing down and falls speeding up, like a real hop.
    if (moving) height.set(withRepeat(withTiming(1, { duration: 300, easing: Easing.out(Easing.quad) }), -1, true));
    return () => cancelAnimation(height);
  }, [height, moving]);
  const body = useAnimatedStyle(() => ({ transform: [{ translateY: -18 * height.get() }, { rotate: `${3 * height.get()}deg` }] }));
  const shadow = useAnimatedStyle(() => ({ opacity: 0.14 - 0.07 * height.get(), transform: [{ scaleX: 1 - 0.28 * height.get() }, { scaleY: 0.1 }] }));
  return <View accessible={false} accessibilityElementsHidden style={styles.runner}>
    <Animated.View style={[styles.shadow, shadow]} />
    <Animated.View style={body}>
      <Image source={still ? require('@/assets/images/mascot/thinking.png') : require('@/assets/images/mascot/run.png')} resizeMode="contain" tintColor={theme.text} style={styles.mascot} />
    </Animated.View>
  </View>;
}

export default function CallbackRoute() {
  const params = useLocalSearchParams<{ code?: string; flow?: string; sb_flow_id?: string; error?: string }>();
  const { setRecovery } = useAuth();
  const theme = useAppTheme();
  const styles = useAppThemeStyles(baseStyles);
  const [message, setMessage] = useState(s.confirming);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    let active = true;
    void (async () => {
      if (params.error || typeof params.code !== 'string' || !params.code) throw new Error('invalid_callback');
      const result = await finishCode(params.code, typeof params.sb_flow_id === 'string' ? params.sb_flow_id : undefined);
      if (!active) return;
      await setRecovery(result.recovery);
      if (active) router.replace(result.recovery ? '/reset-password' : '/(tabs)');
    })().catch(error => { if (active) { setMessage(authErrorMessage(error)); setFailed(true); } });
    return () => { active = false; };
    // Only the callback parameters trigger an exchange; context updates must not restart it.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [params.code, params.error, params.sb_flow_id]);
  return <SafeAreaView style={styles.root}>
    <StatusBar style={theme.statusBar} />
    <View style={styles.center}>
      <Runner still={failed} />
      <Text accessibilityRole="header" style={styles.title}>{failed ? s.failedTitle : s.title}</Text>
      <Text style={styles.text}>{message}</Text>
    </View>
    <View style={styles.footer}>
      {failed
        ? <WelcomeButton style={styles.button} onPress={() => router.replace('/sign-in')}><Text style={styles.buttonText}>{s.back}</Text></WelcomeButton>
        : <Image accessibilityLabel="Within" source={require('@/assets/images/wordmark-white.png')} resizeMode="contain" tintColor={theme.text} style={styles.wordmark} />}
    </View>
  </SafeAreaView>;
}

const baseStyles = StyleSheet.create({
  root: { flex: 1, backgroundColor: theme.background, paddingHorizontal: 24 },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  runner: { alignItems: 'center', marginBottom: 28 },
  mascot: { width: 190, height: 190 },
  shadow: { position: 'absolute', bottom: -36, width: 100, height: 100, borderRadius: 50, backgroundColor: theme.text },
  title: { fontSize: 30, lineHeight: 38, fontWeight: '600', letterSpacing: -0.7, color: theme.text, textAlign: 'center' },
  text: { fontSize: 16, lineHeight: 24, color: theme.secondaryText, textAlign: 'center', marginTop: 10, maxWidth: 320 },
  footer: { minHeight: 72, justifyContent: 'center', paddingBottom: 12 },
  wordmark: { width: 96, height: 32, alignSelf: 'center' },
  button: { minHeight: 56, borderRadius: 999, backgroundColor: theme.primary, ...softPrimary, alignItems: 'center', justifyContent: 'center', padding: 14 },
  buttonText: { color: theme.onPrimary, fontSize: 16, fontWeight: '600' },
});
