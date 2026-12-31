import { BrandHeader } from '@/components/brand-header';
import { useEffect, useRef, useState } from 'react';
import { useAuth } from '@/features/auth/provider';
import * as authService from '@/features/auth/service';
import { isAppleNativeAvailable } from '@/features/auth/apple';
import { authErrorMessage } from '@/features/auth/errors';
import Ionicons from '@expo/vector-icons/Ionicons';
import {
  Animated, Keyboard, KeyboardAvoidingView, Pressable,
  ScrollView, StyleSheet, Text, TextInput, View,
} from 'react-native';
import { Redirect, router } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { SymbolView } from 'expo-symbols';
import { SafeAreaView } from 'react-native-safe-area-context';
import { WelcomeButton } from './welcome-button';
import { PrivacyLink } from './privacy-link';
import { appTheme as theme, useAppTheme, useAppThemeStyles, softButton, inputText, softPrimary } from '@/theme/app-theme';
import { authStrings as s } from './auth-screen.strings';

type Mode = 'sign-up' | 'sign-in' | 'recover';

const copy = {
  'sign-up': { title: s.signUpTitle, subtitle: s.signUpSubtitle, action: s.createAccount },
  'sign-in': { title: s.signInTitle, subtitle: s.signInSubtitle, action: s.signIn },
  recover: { title: s.recoverTitle, subtitle: s.recoverSubtitle, action: s.recoverAction },
};

function PrimaryLabel({ text }: { text: string }) {
  const styles = useAppThemeStyles(baseStyles);
  return <Text style={styles.primaryLabel}>{text} →</Text>;
}

export function AuthScreen({ mode }: { mode: Mode }) {
  const theme = useAppTheme();
  const styles = useAppThemeStyles(baseStyles);
  const auth = useAuth();
  const [busy, setBusy] = useState(false);
  const operation = useRef(false);
  const [confirmationEmail, setConfirmationEmail] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [visible, setVisible] = useState(false);
  const [focused, setFocused] = useState<string | null>(null);
  const [errors, setErrors] = useState<{ email?: string; password?: string }>({});
  const [notice, setNotice] = useState('');
  const [noticeIsError, setNoticeIsError] = useState(false);
  useEffect(() => {
    if (!notice || noticeIsError) return;
    const timer = setTimeout(() => setNotice(''), 4000);
    return () => clearTimeout(timer);
  }, [notice, noticeIsError]);
  const [shake] = useState(() => new Animated.Value(0));
  useEffect(() => {
    if (!notice || !noticeIsError) return;
    Animated.sequence([10, -10, 8, -8, 4, 0].map(v => Animated.timing(shake, { toValue: v, duration: 55, useNativeDriver: true }))).start();
  }, [notice, noticeIsError, shake]);
  const showFieldError = noticeIsError && !!notice;
  const passwordInput = useRef<TextInput>(null);
  const [appleNative, setAppleNative] = useState(false);
  useEffect(() => { void isAppleNativeAvailable().then(setAppleNative); }, []);
  const isSignUp = mode === 'sign-up';
  const isRecovery = mode === 'recover';
  const [headerHeight, setHeaderHeight] = useState(0);
  const content = copy[mode];

  async function run(task: () => Promise<void>) {
    if (operation.current) return;
    operation.current = true;
    setBusy(true);
    setNotice('');
    Keyboard.dismiss();
    try { await task(); }
    catch (error) { setNoticeIsError(true); setNotice(authErrorMessage(error)); }
    finally { operation.current = false; setBusy(false); }
  }

  function submit() {
    const next: typeof errors = {};
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) next.email = s.invalidEmail;
    if (!isRecovery && !password) next.password = s.enterPassword;
    else if (isSignUp && password.length < 8) next.password = s.shortPassword;
    setErrors(next);
    if (Object.keys(next).length) return;
    void run(async () => {
      if (isRecovery) {
        await authService.recover(email);
        setNoticeIsError(false);
        setNotice(s.recoverSent);
      } else if (isSignUp) {
        const data = await authService.signUp(email, password);
        setPassword('');
        if (!data.session) {
          setConfirmationEmail(email.trim());
          setNotice('');
        }
      } else {
        await authService.signIn(email, password);
        setPassword('');
      }
    });
  }

  function provider(name: 'google' | 'apple') {
    void run(() => authService.signInWithProvider(name));
  }

  if (auth.session) return <Redirect href={auth.recovery ? '/reset-password' : '/(tabs)'} />;

  return (
    <View style={styles.root}>
      <StatusBar style={theme.statusBar} />
      <SafeAreaView style={styles.safeArea}>
        <View style={styles.header} onLayout={(e) => setHeaderHeight(e.nativeEvent.layout.height)}><BrandHeader leading={
          <Pressable accessibilityRole="button" accessibilityLabel={s.back} style={styles.back}
            disabled={busy} onPress={() => {
              if (confirmationEmail) { setConfirmationEmail(''); setNotice(''); return; }
              if (router.canGoBack()) router.back();
              else router.replace('/');
            }}>
            <SymbolView
              name={'chevron.left'}
              size={20} tintColor={theme.text} weight="light" accessible={false}
            />
          </Pressable>
        } />
        </View>
        <KeyboardAvoidingView style={styles.flex} behavior="padding">
          <ScrollView contentContainerStyle={[styles.scrollContent, { paddingBottom: 24 + headerHeight }]} keyboardShouldPersistTaps="handled"
            keyboardDismissMode="on-drag" showsVerticalScrollIndicator={false}>
              {confirmationEmail ? <View style={styles.confirmation}>
              <View style={styles.mailBadge}>
                <SymbolView name={'envelope'} size={32} weight="light" tintColor={theme.text} accessible={false} />
              </View>
              <Text accessibilityRole="header" style={styles.confirmationTitle}>{s.checkEmail}</Text>
              <Text style={styles.confirmationDescription}>{s.confirmAddress}</Text>
              <View style={styles.emailBadge}>
                <Text selectable style={styles.confirmationEmail}>{confirmationEmail}</Text>
              </View>
              <Text style={styles.confirmationHint}>{notice || s.confirmHint}</Text>
              <View style={styles.confirmationActions}>
                <WelcomeButton disabled={busy} style={styles.primary} onPress={() => router.replace('/sign-in')}>
                  <PrimaryLabel text={s.signIn} />
                </WelcomeButton>
                <Pressable accessibilityRole="button" disabled={busy} style={styles.resendButton} onPress={() => void run(async () => {
                  await authService.resendConfirmation(confirmationEmail);
                  setNoticeIsError(false);
                  setNotice(s.resent);
                })}>
                  <Text style={styles.resendText}>{busy ? s.wait : s.resend}</Text>
                </Pressable>
              </View>
            </View> : <>
            <View style={styles.intro}>
              <Text accessibilityRole="header" style={[styles.title, isRecovery && styles.centeredText]}>{content.title}</Text>
              <Text style={[styles.description, isRecovery && styles.centeredText]}>{content.subtitle}</Text>
            </View>

            <Animated.View style={[styles.form, { transform: [{ translateX: shake }] }]}>
              <View style={styles.fieldGroup}>
                <TextInput accessibilityLabel={s.email} editable={!busy} value={email} placeholder={s.yourEmail} placeholderTextColor={theme.placeholder} selectionColor={theme.link}
                  keyboardType="email-address" autoCapitalize="none" autoCorrect={false} autoComplete="email"
                  textContentType="emailAddress" returnKeyType={isRecovery ? 'done' : 'next'}
                  onFocus={() => setFocused('email')} onBlur={() => setFocused(null)}
                  onChangeText={(value) => { setEmail(value); setErrors((old) => ({ ...old, email: undefined })); setNotice(''); }}
                  onSubmitEditing={() => isRecovery ? submit() : passwordInput.current?.focus()}
                  style={[styles.input, focused === 'email' && styles.focused, (!!errors.email || showFieldError) && styles.invalid]} />
                {!!errors.email && <Text style={styles.error}>{errors.email}</Text>}
              </View>

              {!isRecovery && <View style={styles.fieldGroup}>
                <Text style={styles.label}>{s.password}</Text>
                <View style={[styles.passwordRow, focused === 'password' && styles.focused, (!!errors.password || showFieldError) && styles.invalid]}>
                  <TextInput ref={passwordInput} accessibilityLabel={s.password} editable={!busy} value={password}
                    placeholder={isSignUp ? s.min8 : s.yourPassword} placeholderTextColor={theme.placeholder} selectionColor={theme.link}
                    secureTextEntry={!visible} autoCapitalize="none" autoCorrect={false}
                    autoComplete={isSignUp ? 'new-password' : 'current-password'}
                    textContentType={isSignUp ? 'newPassword' : 'password'} returnKeyType="done"
                    onFocus={() => setFocused('password')} onBlur={() => setFocused(null)}
                    onChangeText={(value) => { setPassword(value); setErrors((old) => ({ ...old, password: undefined })); setNotice(''); }}
                    onSubmitEditing={submit} style={styles.passwordInput} />
                  <Pressable accessibilityRole="button" accessibilityLabel={visible ? s.hidePassword : s.showPassword}
                    onPress={() => setVisible(!visible)} style={styles.visibilityButton}>
                    <SymbolView
                      name={visible ? 'eye' : 'eye.slash'}
                      size={22} tintColor={theme.link} accessible={false}
                    />
                  </Pressable>
                </View>
                {!!errors.password && <Text style={styles.error}>{errors.password}</Text>}
              </View>}

              {mode === 'sign-in' && <Pressable accessibilityRole="button" style={styles.forgot} hitSlop={12}
                onPress={() => router.push('/forgot-password')}>
                <Text style={styles.link}>{s.forgot}</Text>
              </Pressable>}

              <WelcomeButton disabled={busy} onPress={submit} style={styles.primary}>
                {busy ? <Text style={styles.primaryLabel}>{s.wait}</Text> : <PrimaryLabel text={content.action} />}
              </WelcomeButton>
              {!!notice && !confirmationEmail && <Text style={[styles.inlineError, !noticeIsError && styles.inlineSuccess]}>{notice}</Text>}
            </Animated.View>

            {!isRecovery && <>
              <View style={styles.divider}><View style={styles.line} /><Text style={styles.or}>{s.or_}</Text><View style={styles.line} /></View>
              <View style={styles.socialGroup}>
                <WelcomeButton disabled={busy} onPress={() => provider('google')} style={styles.secondary}>
                  <View style={styles.providerContent}>
                  <View style={styles.providerIcon} accessibilityElementsHidden>
                    <Ionicons name="logo-google" size={20} color={theme.brandIcon} accessible={false} />
                  </View>
                  <Text style={styles.secondaryLabel}>{s.google}</Text>
                  </View>
                </WelcomeButton>
                {appleNative && (
                  <WelcomeButton disabled={busy} onPress={() => provider('apple')} style={styles.secondary}>
                    <View style={styles.providerContent}>
                      <View style={styles.providerIcon} accessibilityElementsHidden>
                        <Ionicons name="logo-apple" size={22} color={theme.brandIcon} accessible={false} />
                      </View>
                      <Text style={styles.secondaryLabel}>{s.apple}</Text>
                    </View>
                  </WelcomeButton>
                )}
              </View>
              <View style={styles.footer}>
                <Text style={styles.footerText}>{isSignUp ? s.haveAccount : s.noAccount}</Text>
                <Pressable accessibilityRole="button" style={styles.footerLink}
                  onPress={() => router.replace(isSignUp ? '/sign-in' : '/sign-up')}>
                  <Text style={styles.footerLinkText}>{isSignUp ? s.signIn : s.createAccount}</Text>
                </Pressable>
              </View>
              <PrivacyLink style={styles.privacyText} />
            </>}
            </>}
          </ScrollView>
        </KeyboardAvoidingView>
      </SafeAreaView>
    </View>
  );
}

const baseStyles = StyleSheet.create({
  root: { flex: 1, backgroundColor: theme.background },
  flex: { flex: 1 },
  safeArea: { flex: 1 },
  header: { paddingHorizontal: 8 },
  back: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  scrollContent: { flexGrow: 1, justifyContent: 'center', paddingHorizontal: 24, paddingVertical: 24 },
  confirmation: { alignItems: 'center', paddingVertical: 20 },
  mailBadge: { width: 80, height: 80, borderRadius: 28, ...softButton, borderWidth: 1, borderColor: theme.subtleBorder, alignItems: 'center', justifyContent: 'center', marginBottom: 28 },
  confirmationTitle: { fontSize: 30, lineHeight: 38, fontWeight: '600', letterSpacing: -0.7, color: theme.text, textAlign: 'center' },
  confirmationDescription: { fontSize: 16, lineHeight: 25, color: theme.secondaryText, textAlign: 'center', marginTop: 12 },
  emailBadge: { alignSelf: 'stretch', backgroundColor: theme.subtleSurface, borderRadius: 16, paddingHorizontal: 16, paddingVertical: 16, marginTop: 24, marginBottom: 18 },
  confirmationEmail: { fontSize: 15, lineHeight: 22, fontWeight: '500', color: theme.text, textAlign: 'center' },
  confirmationHint: { fontSize: 13, lineHeight: 21, color: theme.secondaryText, textAlign: 'center', paddingHorizontal: 10 },
  confirmationActions: { alignSelf: 'stretch', marginTop: 28, gap: 8 },
  resendButton: { minHeight: 44, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 8, paddingVertical: 10 },
  resendText: { fontSize: 14, fontWeight: '500', color: theme.text },
  intro: { paddingBottom: 32 },
  title: { color: theme.text, fontSize: 32, lineHeight: 39, fontWeight: '600', letterSpacing: -0.8 },
  description: { color: theme.secondaryText, fontSize: 15, lineHeight: 23, marginTop: 10 },
  centeredText: { textAlign: 'center' },
  form: { gap: 18 },
  fieldGroup: { gap: 9 },
  label: { fontSize: 13, fontWeight: '500', color: theme.label, marginLeft: 4 },
  input: { ...inputText, minHeight: 56, borderRadius: 18, ...softButton, backgroundColor: theme.surface, paddingHorizontal: 18, paddingVertical: 15, color: theme.text, fontSize: 16 },
  passwordRow: { flexDirection: 'row', alignItems: 'center', minHeight: 56, borderRadius: 18, ...softButton, backgroundColor: theme.surface },
  passwordInput: { ...inputText, flex: 1, minWidth: 0, minHeight: 54, paddingLeft: 18, paddingVertical: 15, color: theme.text, fontSize: 16 },
  visibilityButton: { minHeight: 48, justifyContent: 'center', paddingHorizontal: 14 },
  focused: { borderColor: theme.focusBorder },
  invalid: { borderColor: theme.error },
  error: { color: theme.error, fontSize: 13, lineHeight: 18, paddingHorizontal: 4 },
  forgot: { alignSelf: 'flex-end', marginTop: -7, marginBottom: -4 },
  link: { color: theme.link, fontSize: 13 },
  primary: { minHeight: 56, padding: 14, borderRadius: 999, backgroundColor: theme.primary, ...softPrimary, alignItems: 'center', justifyContent: 'center', marginTop: 4 },
  primaryLabel: { color: theme.onPrimary, fontSize: 16, fontWeight: '700', textAlign: 'center' },
  inlineError: { color: '#B42318', fontSize: 13, lineHeight: 19, textAlign: 'center', marginTop: 2 },
  inlineSuccess: { color: '#2E7D4F' },
  divider: { flexDirection: 'row', alignItems: 'center', gap: 16, marginVertical: 24 },
  line: { flex: 1, height: 1, backgroundColor: theme.subtleBorder },
  or: { color: theme.secondaryText, fontSize: 13 },
  socialGroup: { gap: 12 },
  secondary: { minHeight: 54, paddingVertical: 14, paddingHorizontal: 22, borderRadius: 999, ...softButton, backgroundColor: theme.surface, alignItems: 'center', justifyContent: 'center' },
  providerContent: { width: 194, maxWidth: '100%', flexDirection: 'row', alignItems: 'center', gap: 8 },
  providerIcon: { width: 24, height: 24, alignItems: 'center', justifyContent: 'center' },
  secondaryLabel: { flex: 1, color: theme.text, fontSize: 15, lineHeight: 22, fontWeight: '500', textAlign: 'left' },
  footer: { paddingTop: 24, flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', alignItems: 'center', columnGap: 6 },
  footerText: { color: theme.secondaryText, fontSize: 14 },
  footerLink: { minHeight: 44, justifyContent: 'center' },
  footerLinkText: { color: theme.text, fontSize: 14, fontWeight: '600' },
  privacyText: { color: theme.secondaryText, fontSize: 12, textDecorationLine: 'underline' },
});
