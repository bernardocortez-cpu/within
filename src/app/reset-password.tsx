import { useRef, useState } from 'react';
import { Animated, KeyboardAvoidingView, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { router } from 'expo-router';
import { SymbolView } from 'expo-symbols';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useAuth } from '@/features/auth/provider';
import { changePassword, signOut } from '@/features/auth/service';
import { authErrorMessage } from '@/features/auth/errors';
import { BrandHeader } from '@/components/brand-header';
import { WelcomeButton } from '@/components/welcome-button';
import { appTheme as theme, useAppTheme, useAppThemeStyles, softButton, inputText, softPrimary } from '@/theme/app-theme';
import { strings } from '@/i18n';

const s = strings({
  pt: {
    hidePassword: 'Esconder palavra-passe',
    showPassword: 'Mostrar palavra-passe',
    tooShort: 'A palavra-passe precisa de pelo menos 8 caracteres.',
    mismatch: 'As palavras-passe não coincidem.',
    backHome: 'Voltar ao início',
    title: 'Nova palavra-passe.',
    description: 'Escolhe uma palavra-passe nova para a tua conta Within.',
    newPassword: 'Nova palavra-passe',
    min8: 'Pelo menos 8 caracteres',
    confirmPassword: 'Confirmar palavra-passe',
    repeat: 'Repete a palavra-passe',
    wait: 'Aguarda…',
    savePassword: 'Guardar palavra-passe',
  },
  en: {
    hidePassword: 'Hide password',
    showPassword: 'Show password',
    tooShort: 'The password needs at least 8 characters.',
    mismatch: 'The passwords don’t match.',
    backHome: 'Back to start',
    title: 'New password.',
    description: 'Choose a new password for your Within account.',
    newPassword: 'New password',
    min8: 'At least 8 characters',
    confirmPassword: 'Confirm password',
    repeat: 'Repeat the password',
    wait: 'Please wait…',
    savePassword: 'Save password',
  },
  es: {
    hidePassword: 'Ocultar contraseña',
    showPassword: 'Mostrar contraseña',
    tooShort: 'La contraseña necesita al menos 8 caracteres.',
    mismatch: 'Las contraseñas no coinciden.',
    backHome: 'Volver al inicio',
    title: 'Nueva contraseña.',
    description: 'Elige una contraseña nueva para tu cuenta de Within.',
    newPassword: 'Nueva contraseña',
    min8: 'Al menos 8 caracteres',
    confirmPassword: 'Confirmar contraseña',
    repeat: 'Repite la contraseña',
    wait: 'Espera…',
    savePassword: 'Guardar contraseña',
  },
  fr: {
    hidePassword: 'Masquer le mot de passe',
    showPassword: 'Afficher le mot de passe',
    tooShort: 'Le mot de passe doit comporter au moins 8 caractères.',
    mismatch: 'Les mots de passe ne correspondent pas.',
    backHome: 'Retour à l’accueil',
    title: 'Nouveau mot de passe.',
    description: 'Choisis un nouveau mot de passe pour ton compte Within.',
    newPassword: 'Nouveau mot de passe',
    min8: 'Au moins 8 caractères',
    confirmPassword: 'Confirmer le mot de passe',
    repeat: 'Répète le mot de passe',
    wait: 'Patiente…',
    savePassword: 'Enregistrer le mot de passe',
  },
  de: {
    hidePassword: 'Passwort verbergen',
    showPassword: 'Passwort anzeigen',
    tooShort: 'Das Passwort braucht mindestens 8 Zeichen.',
    mismatch: 'Die Passwörter stimmen nicht überein.',
    backHome: 'Zurück zum Start',
    title: 'Neues Passwort.',
    description: 'Wähle ein neues Passwort für dein Within-Konto.',
    newPassword: 'Neues Passwort',
    min8: 'Mindestens 8 Zeichen',
    confirmPassword: 'Passwort bestätigen',
    repeat: 'Passwort wiederholen',
    wait: 'Bitte warten…',
    savePassword: 'Passwort speichern',
  },
  it: {
    hidePassword: 'Nascondi password',
    showPassword: 'Mostra password',
    tooShort: 'La password deve avere almeno 8 caratteri.',
    mismatch: 'Le password non coincidono.',
    backHome: 'Torna all’inizio',
    title: 'Nuova password.',
    description: 'Scegli una nuova password per il tuo account Within.',
    newPassword: 'Nuova password',
    min8: 'Almeno 8 caratteri',
    confirmPassword: 'Conferma password',
    repeat: 'Ripeti la password',
    wait: 'Attendi…',
    savePassword: 'Salva password',
  },
});

function PasswordField({ label, value, onChangeText, placeholder, invalid, onSubmitEditing, returnKeyType, inputRef }: {
  label: string; value: string; onChangeText: (v: string) => void; placeholder: string; invalid: boolean;
  onSubmitEditing?: () => void; returnKeyType?: 'next' | 'done'; inputRef?: React.RefObject<TextInput | null>;
}) {
  const styles = useAppThemeStyles(baseStyles);
  const theme = useAppTheme();
  const [visible, setVisible] = useState(false);
  const [focused, setFocused] = useState(false);
  return <View style={styles.fieldGroup}>
    <Text style={styles.label}>{label}</Text>
    <View style={[styles.passwordRow, focused && styles.focused, invalid && styles.invalid]}>
      <TextInput ref={inputRef} style={styles.passwordInput} accessibilityLabel={label} placeholder={placeholder}
        placeholderTextColor={theme.placeholder} secureTextEntry={!visible} autoCapitalize="none" autoCorrect={false}
        textContentType="newPassword" value={value} onChangeText={onChangeText} onFocus={() => setFocused(true)}
        onBlur={() => setFocused(false)} onSubmitEditing={onSubmitEditing} returnKeyType={returnKeyType} />
      <Pressable accessibilityRole="button" accessibilityLabel={visible ? s.hidePassword : s.showPassword}
        onPress={() => setVisible(!visible)} style={styles.visibilityButton}>
        <SymbolView name={visible ? 'eye' : 'eye.slash'}
          size={20} tintColor={theme.secondaryText} accessible={false} />
      </Pressable>
    </View>
  </View>;
}

export default function ResetPasswordRoute() {
  const theme = useAppTheme();
  const styles = useAppThemeStyles(baseStyles);
  const { setRecovery } = useAuth();
  const [password, setPassword] = useState('');
  const [confirmation, setConfirmation] = useState('');
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const [shake] = useState(() => new Animated.Value(0));
  const [headerHeight, setHeaderHeight] = useState(0);
  const confirmRef = useRef<TextInput>(null);
  const lock = useRef(false);

  function fail(text: string) {
    setMessage(text);
    Animated.sequence([10, -10, 8, -8, 4, 0].map(v => Animated.timing(shake, { toValue: v, duration: 55, useNativeDriver: true }))).start();
  }
  async function submit(cancel = false) {
    if (lock.current) return;
    if (!cancel && password.length < 8) { fail(s.tooShort); return; }
    if (!cancel && password !== confirmation) { fail(s.mismatch); return; }
    lock.current = true; setBusy(true); setMessage('');
    try {
      if (cancel) await signOut();
      else { await changePassword(password); await setRecovery(false); }
      setPassword(''); setConfirmation('');
      router.replace(cancel ? '/' : '/(tabs)');
    } catch (error) { fail(authErrorMessage(error)); }
    finally { lock.current = false; setBusy(false); }
  }
  const mismatch = !!message && !!confirmation && password !== confirmation;
  const tooShort = !!message && password.length < 8;

  return <View style={styles.root}>
    <SafeAreaView style={styles.flex}>
      <View style={styles.header} onLayout={(e) => setHeaderHeight(e.nativeEvent.layout.height)}><BrandHeader leading={
        <Pressable accessibilityRole="button" accessibilityLabel={s.backHome} style={styles.back} disabled={busy} onPress={() => void submit(true)}>
          <SymbolView name={'chevron.left'} size={20} tintColor={theme.text} weight="light" accessible={false} />
        </Pressable>
      } /></View>
      <KeyboardAvoidingView style={styles.flex} behavior="padding">
        <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={[styles.scrollContent, { paddingBottom: 24 + headerHeight }]}>
          <View style={styles.intro}>
            <Text style={styles.title}>{s.title}</Text>
            <Text style={styles.description}>{s.description}</Text>
          </View>
          <Animated.View style={[styles.form, { transform: [{ translateX: shake }] }]}>
            <PasswordField label={s.newPassword} placeholder={s.min8} value={password}
              onChangeText={(v) => { setPassword(v); if (message) setMessage(''); }} invalid={tooShort}
              returnKeyType="next" onSubmitEditing={() => confirmRef.current?.focus()} />
            <PasswordField label={s.confirmPassword} placeholder={s.repeat} value={confirmation}
              onChangeText={(v) => { setConfirmation(v); if (message) setMessage(''); }} invalid={mismatch}
              returnKeyType="done" onSubmitEditing={() => void submit()} inputRef={confirmRef} />
            <WelcomeButton disabled={busy} onPress={() => void submit()} style={styles.primary}>
              <Text style={styles.primaryLabel}>{busy ? s.wait : s.savePassword}</Text>
            </WelcomeButton>
            {!!message && <Text style={styles.inlineError}>{message}</Text>}
          </Animated.View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  </View>;
}

const baseStyles = StyleSheet.create({
  root: { flex: 1, backgroundColor: theme.background },
  flex: { flex: 1 },
  header: { paddingHorizontal: 8 },
  scrollContent: { flexGrow: 1, justifyContent: 'center', paddingHorizontal: 24, paddingVertical: 24 },
  intro: { paddingBottom: 32 },
  title: { color: theme.text, fontSize: 32, lineHeight: 39, fontWeight: '600', letterSpacing: -0.8 },
  description: { color: theme.secondaryText, fontSize: 15, lineHeight: 23, marginTop: 10 },
  form: { gap: 18 },
  fieldGroup: { gap: 9 },
  label: { fontSize: 13, fontWeight: '500', color: theme.label, marginLeft: 4 },
  passwordRow: { flexDirection: 'row', alignItems: 'center', minHeight: 56, borderRadius: 18, ...softButton, backgroundColor: theme.surface },
  passwordInput: { ...inputText, flex: 1, minWidth: 0, minHeight: 54, paddingLeft: 18, paddingVertical: 15, color: theme.text, fontSize: 16 },
  visibilityButton: { minHeight: 48, justifyContent: 'center', paddingHorizontal: 14 },
  focused: { borderColor: theme.focusBorder },
  invalid: { borderColor: theme.error },
  primary: { minHeight: 56, padding: 14, borderRadius: 999, backgroundColor: theme.primary, ...softPrimary, alignItems: 'center', justifyContent: 'center', marginTop: 4 },
  primaryLabel: { color: theme.onPrimary, fontSize: 16, fontWeight: '700', textAlign: 'center' },
  inlineError: { color: '#B42318', fontSize: 13, lineHeight: 19, textAlign: 'center', marginTop: -6 },
  back: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
});
