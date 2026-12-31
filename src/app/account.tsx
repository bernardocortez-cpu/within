import { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Image, KeyboardAvoidingView, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router, useLocalSearchParams } from 'expo-router';
import { goBack } from '@/lib/go-back';
import { StatusBar } from 'expo-status-bar';
import Ionicons from '@expo/vector-icons/Ionicons';
import type { User } from '@supabase/supabase-js';
import { SettingsIntro, SettingsNavigation, SettingsRow, SettingsSurface } from '@/components/settings-ui';
import { useAuth } from '@/features/auth/provider';
import { changePassword } from '@/features/auth/service';
import { authErrorMessage } from '@/features/auth/errors';
import { normalizeProfileName, profileErrors, profileInitials, profileName } from '@/features/profile/model';
import { getProfileAvatarUrl, saveProfile, type ProfilePhotoChange } from '@/features/profile/service';
import { appTheme as theme, useAppTheme, useAppThemeStyles, softButton, inputText, softPrimary, themes, DARK_CARD } from '@/theme/app-theme';
import { locale } from '@/i18n';
import { s } from '@/components/account.strings';

const ACCESS_ACTIVE_COLOR = '#2F8F52';

function profileSaveErrorMessage(cause: unknown) {
  const value = cause as { code?: string; error?: string; message?: string; statusCode?: string | number } | null;
  const code = `${value?.code ?? ''} ${value?.error ?? ''}`;
  const message = value?.message ?? '';
  if (/NoSuchBucket|bucket not found/iu.test(`${code} ${message}`)) {
    return s.noStorage;
  }
  if (/row-level security|unauthorized|not authorized/iu.test(`${code} ${message}`)) {
    return s.noPermission;
  }
  if (message && Object.values(profileErrors).includes(message)) return message;
  if (/network|fetch|timeout/iu.test(message)) return s.noService;
  if (value?.statusCode === 413 || value?.statusCode === '413') return s.photoTooLarge;
  return authErrorMessage(cause);
}

export default function AccountRoute() {
  const user = useAuth().session?.user;
  const { section } = useLocalSearchParams<{ section?: string }>();
  if (!user) return null;
  return <AccountForm key={`${user.id}:${section}`} user={user} security={section === 'security'} />;
}
function AccountForm({ user, security }: { user: User; security: boolean }) {
  const theme = useAppTheme();
  const styles = useAppThemeStyles(baseStyles);
  const [name, setName] = useState(profileName(user.user_metadata));
  const [avatarUrl, setAvatarUrl] = useState<string | null>(null);
  const [avatarUri, setAvatarUri] = useState<string | null>(null);
  const [avatarMimeType, setAvatarMimeType] = useState<string | null>(null);
  const [avatarRemoved, setAvatarRemoved] = useState(false);
  const [password, setPassword] = useState('');
  const [confirmation, setConfirmation] = useState('');
  const [passwordVisible, setPasswordVisible] = useState(false);
  const [confirmationVisible, setConfirmationVisible] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [saved, setSaved] = useState(false);
  const lock = useRef(false);
  const providers = [...new Set(user.identities?.map(identity => identity.provider) ?? user.app_metadata.providers ?? [])] as string[];
  const emailAccess = providers.includes('email');
  const providerLabels = providers.map(provider => ({ email: s.emailAndPassword, google: 'Google', apple: 'Apple' })[provider] ?? provider);
  const createdAt = user.created_at ? new Date(user.created_at).toLocaleDateString(locale, { day: 'numeric', month: 'long', year: 'numeric' }) : null;
  const hasChanges = name !== profileName(user.user_metadata) || Boolean(avatarUri) || avatarRemoved;
  const avatarSource = avatarUri ?? (avatarRemoved ? null : avatarUrl);
  const canRemoveAvatar = Boolean(avatarUrl || user.user_metadata.avatar_url || user.user_metadata.picture || user.user_metadata.avatar_path);

  useEffect(() => {
    if (security) return;
    let active = true;
    void getProfileAvatarUrl(user.id, user.user_metadata)
      .then(url => { if (active) setAvatarUrl(url); })
      .catch(() => { if (active) setAvatarUrl(null); });
    return () => { active = false; };
  }, [security, user.id, user.user_metadata]);

  async function choosePhoto() {
    setError('');
    try {
      const ImagePicker = await import('expo-image-picker');
      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ['images'],
        allowsEditing: true,
        aspect: [1, 1],
        quality: 0.85,
      });
      if (result.canceled) return;
      const image = result.assets[0];
      if (!image) return;
      setAvatarUri(image.uri);
      setAvatarMimeType(image.mimeType ?? 'image/jpeg');
      setAvatarRemoved(false);
    } catch {
      setError(s.libraryFailed);
    }
  }
  async function submit() {
    if (lock.current) return;
    setError(''); setSaved(false);
    if (security && (password.length < 8 || password !== confirmation)) { setError(s.passwordInvalid); return; }
    if (!security) { try { normalizeProfileName(name); } catch (cause) { setError((cause as Error).message); return; } }
    lock.current = true; setBusy(true);
    try {
      if (security) { await changePassword(password); setPassword(''); setConfirmation(''); setSaved(true); }
      else {
        const photo: ProfilePhotoChange = avatarUri
          ? { kind: 'replace', uri: avatarUri, mimeType: avatarMimeType }
          : avatarRemoved ? { kind: 'remove' } : { kind: 'keep' };
        await saveProfile(user.id, name, photo);
        goBack();
      }
    } catch (cause) { setError(profileSaveErrorMessage(cause)); }
    finally { lock.current = false; setBusy(false); }
  }
  return <SafeAreaView edges={['top', 'left', 'right', 'bottom']} style={styles.root}>
    <StatusBar style={theme.statusBar} />
    <SettingsNavigation label={s.back} />
    <KeyboardAvoidingView style={styles.root} behavior="padding">
      <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={styles.content}>
        <SettingsIntro title={security ? s.accessAndSecurity : s.editProfile} />
        {!security ? <>
          <View style={styles.photoSection}>
            <Pressable accessibilityRole="button" accessibilityLabel={avatarSource ? s.changePhoto : s.addPhoto} onPress={() => { void choosePhoto(); }} style={({ pressed }) => [styles.avatarButton, pressed && styles.dimmed]}>
              {avatarSource
                ? <Image source={{ uri: avatarSource }} style={styles.avatarImage} />
                : profileInitials(name)
                  ? <Text style={styles.avatarInitials}>{profileInitials(name)}</Text>
                  : <Ionicons name="person-outline" size={38} color={theme.secondaryText} />}
            </Pressable>
            <View style={styles.photoCopy}>
              <Text style={styles.photoTitle}>{s.profilePhoto}</Text>
              <View style={styles.photoActions}>
              <Pressable accessibilityRole="button" onPress={() => { void choosePhoto(); }} hitSlop={8} style={({ pressed }) => [styles.photoActionButton, pressed && styles.dimmed]}>
                <Ionicons name="camera-outline" size={17} color={theme.text} />
                <Text style={styles.photoAction}>{avatarSource ? s.change : s.add}</Text>
              </Pressable>
              {canRemoveAvatar && !avatarRemoved && <Pressable accessibilityRole="button" onPress={() => { setAvatarRemoved(true); setAvatarUri(null); }} hitSlop={8} style={({ pressed }) => [styles.removePhotoButton, pressed && styles.dimmed]}><Ionicons name="trash-outline" size={14} color={theme.error} /><Text style={styles.removePhoto}>{s.remove}</Text></Pressable>}
              {avatarRemoved && <Pressable accessibilityRole="button" onPress={() => setAvatarRemoved(false)} hitSlop={10}><Text style={styles.photoAction}>{s.cancel}</Text></Pressable>}
              </View>
            </View>
          </View>
          <SettingsSurface style={styles.formCard}>
            <View style={styles.field}><Text style={styles.label}>{s.fullName}</Text><TextInput accessibilityLabel={s.fullName} value={name} onChangeText={setName} editable={!busy} maxLength={80} autoComplete="name" textContentType="name" autoCapitalize="words" returnKeyType="done" onSubmitEditing={() => { void submit(); }} placeholder={s.namePlaceholder} placeholderTextColor={theme.placeholder} style={styles.input} /></View>
          </SettingsSurface>
          <View style={styles.accountSection}>
            <Text accessibilityRole="header" style={styles.sectionTitle}>{s.account}</Text>
            <SettingsSurface style={[styles.accountCard, theme === themes.dark && DARK_CARD]}>
              <View style={styles.accountRow}>
                <View style={styles.accountIcon}><Ionicons name="mail-outline" size={19} color={theme.secondaryText} /></View>
                <View style={styles.accountCopy}>
                  <Text style={styles.accountLabel}>{s.email}</Text>
                  <Text selectable style={styles.accountValue}>{user.email || s.notAvailable}</Text>
                </View>
              </View>
            </SettingsSurface>
            {!!createdAt && <SettingsSurface style={[styles.accountCard, theme === themes.dark && DARK_CARD]}>
              <View style={styles.accountRow}>
                <View style={styles.accountIcon}><Ionicons name="calendar-outline" size={19} color={theme.secondaryText} /></View>
                <View style={styles.accountCopy}><Text style={styles.accountLabel}>{s.accountCreated}</Text><Text style={styles.accountValue}>{createdAt}</Text></View>
              </View>
            </SettingsSurface>}
          </View>
          <View style={styles.accountSection}>
            <Text accessibilityRole="header" style={styles.sectionTitle}>{s.access}</Text>
            <SettingsSurface>
              <SettingsRow icon="lock-closed-outline" title={s.accessMethod} detail={providerLabels.join(' · ') || s.authenticated} onPress={() => router.push({ pathname: '/account', params: { section: 'security' } })} />
            </SettingsSurface>
          </View>
        </> : <>
          <View style={styles.securitySection}>
            <View style={styles.securitySectionHeading}>
              <Text accessibilityRole="header" style={styles.securitySectionTitle}>{s.accessMethods}</Text>
              <Text style={styles.securitySectionDetail}>{s.linked}</Text>
            </View>
            <View style={styles.methodsList}>
              {(providers.length ? providers : ['session']).map(provider => {
                const providerLabel = ({ email: s.emailAndPassword, google: 'Google', apple: 'Apple', session: s.authenticated } as Record<string, string>)[provider] ?? provider;
                const providerIcon = ({ email: 'mail-outline', google: 'logo-google', apple: 'logo-apple', session: 'person-circle-outline' } as const)[provider as 'email' | 'google' | 'apple' | 'session'] ?? 'person-circle-outline';
                return <View key={provider} style={styles.methodRow}>
                  <View style={styles.methodIcon}><Ionicons name={providerIcon} size={19} color={theme.text} /></View>
                  <View style={styles.methodCopy}>
                    <Text style={styles.methodName}>{providerLabel}</Text>
                    <Text style={styles.methodStatus}>{s.active}</Text>
                  </View>
                  <Ionicons name="checkmark-circle" size={19} color={ACCESS_ACTIVE_COLOR} />
                </View>;
              })}
            </View>
          </View>
          {emailAccess ? <View style={styles.securitySection}>
            <View style={styles.securitySectionHeading}>
              <Text accessibilityRole="header" style={styles.securitySectionTitle}>{s.changePassword}</Text>
              <Text style={styles.securitySectionDetail}>{s.uniquePassword}</Text>
            </View>
            <View style={styles.passwordFields}>
              <View style={styles.field}>
                <Text style={styles.label}>{s.newPassword}</Text>
                <View style={styles.passwordInputWrap}>
                  <TextInput accessibilityLabel={s.newPassword} value={password} onChangeText={setPassword} editable={!busy} secureTextEntry={!passwordVisible} autoComplete="new-password" textContentType="newPassword" autoCapitalize="none" autoCorrect={false} placeholder={s.min8} placeholderTextColor={theme.placeholder} style={styles.passwordInput} />
                  <Pressable accessibilityRole="button" accessibilityLabel={passwordVisible ? s.hidePassword : s.showPassword} onPress={() => setPasswordVisible(value => !value)} hitSlop={10} style={styles.visibilityButton}>
                    <Ionicons name={passwordVisible ? 'eye-off-outline' : 'eye-outline'} size={19} color={theme.secondaryText} />
                  </Pressable>
                </View>
                <View style={styles.passwordRule}>
                  <Ionicons name={password.length >= 8 ? 'checkmark-circle' : 'information-circle-outline'} size={15} color={password.length >= 8 ? theme.notice : theme.secondaryText} />
                  <Text style={styles.passwordRuleText}>{s.min8}</Text>
                </View>
              </View>
              <View style={styles.divider} />
              <View style={styles.field}>
                <Text style={styles.label}>{s.confirmPassword}</Text>
                <View style={styles.passwordInputWrap}>
                  <TextInput accessibilityLabel={s.confirmPassword} value={confirmation} onChangeText={setConfirmation} editable={!busy} secureTextEntry={!confirmationVisible} autoComplete="new-password" textContentType="newPassword" autoCapitalize="none" autoCorrect={false} returnKeyType="done" onSubmitEditing={() => { void submit(); }} placeholder={s.repeatNew} placeholderTextColor={theme.placeholder} style={styles.passwordInput} />
                  <Pressable accessibilityRole="button" accessibilityLabel={confirmationVisible ? s.hideConfirmation : s.showConfirmation} onPress={() => setConfirmationVisible(value => !value)} hitSlop={10} style={styles.visibilityButton}>
                    <Ionicons name={confirmationVisible ? 'eye-off-outline' : 'eye-outline'} size={19} color={theme.secondaryText} />
                  </Pressable>
                </View>
                {!!confirmation && <View style={styles.passwordRule}>
                  <Ionicons name={confirmation === password ? 'checkmark-circle' : 'close-circle'} size={15} color={confirmation === password ? theme.notice : theme.error} />
                  <Text style={[styles.passwordRuleText, confirmation !== password && styles.passwordMismatch]}>{confirmation === password ? s.match : s.mismatch}</Text>
                </View>}
              </View>
            </View>
          </View> : <View style={styles.externalPasswordCard}>
            <View style={styles.externalPasswordIcon}><Ionicons name="information-circle-outline" size={20} color={theme.secondaryText} /></View>
            <View style={styles.externalPasswordCopy}>
              <Text style={styles.methodName}>{s.managedPassword}</Text>
              <Text style={styles.hint}>{s.managedHint(providerLabels.join(` ${s.and} `))}</Text>
            </View>
          </View>}
        </>}
        {!!error && <Text style={styles.error}>{error}</Text>}
        {saved && <Text style={styles.notice}>{s.passwordChanged}</Text>}
        {(!security || emailAccess) && <Pressable accessibilityRole="button" disabled={busy || (!security && !hasChanges)} onPress={() => { void submit(); }} style={({ pressed }) => [styles.save, (pressed || busy || (!security && !hasChanges)) && styles.dimmed]}>{busy ? <ActivityIndicator color={theme.onPrimary} /> : <Text style={styles.saveText}>{security ? s.savePassword : s.saveChanges}</Text>}</Pressable>}
      </ScrollView>
    </KeyboardAvoidingView>
  </SafeAreaView>;
}
const baseStyles = StyleSheet.create({
  root: { flex: 1, backgroundColor: theme.background },
  content: { paddingHorizontal: 22, paddingTop: 22, paddingBottom: 38, gap: 22, width: '100%', maxWidth: 640, alignSelf: 'center' },
  photoSection: { flexDirection: 'row', alignItems: 'center', gap: 16, paddingVertical: 2 },
  avatarButton: { width: 72, height: 72, borderRadius: 20, ...softButton, alignItems: 'center', justifyContent: 'center', position: 'relative', overflow: 'visible' },
  avatarImage: { width: '100%', height: '100%', borderRadius: 19 },
  avatarInitials: { color: theme.text, fontSize: 21, fontWeight: '600' },
  photoCopy: { flex: 1, gap: 7 }, photoTitle: { color: theme.text, fontSize: 14, fontWeight: '600' }, photoActions: { flexDirection: 'row', alignItems: 'center', justifyContent: 'flex-start', gap: 18 }, photoActionButton: { minHeight: 28, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 5 }, photoAction: { color: theme.text, fontSize: 12, fontWeight: '600' }, removePhotoButton: { minHeight: 28, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 5 }, removePhoto: { color: theme.error, fontSize: 12, fontWeight: '500' },
  formCard: { paddingVertical: 5, gap: 19 }, field: { gap: 10 }, label: { color: theme.text, fontSize: 14, fontWeight: '600' }, input: { ...inputText, minHeight: 56, ...softButton, borderRadius: 15, color: theme.text, fontSize: 16, paddingHorizontal: 16, paddingVertical: 14 }, divider: { height: StyleSheet.hairlineWidth, backgroundColor: theme.subtleBorder },
  accountSection: { gap: 8 }, sectionTitle: { color: theme.text, fontSize: 16, fontWeight: '600', letterSpacing: -0.2 }, accountCard: { paddingHorizontal: 16, paddingVertical: 4, borderRadius: 20, borderWidth: 1, borderColor: theme.subtleBorder, backgroundColor: theme.surface }, accountRow: { minHeight: 58, flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 9 }, accountIcon: { width: 28, alignItems: 'center', justifyContent: 'center' }, accountCopy: { flex: 1, gap: 3 }, accountLabel: { color: theme.secondaryText, fontSize: 12, fontWeight: '500' }, accountValue: { color: theme.text, fontSize: 14, fontWeight: '500', flexShrink: 1 }, 
  hint: { color: theme.secondaryText, fontSize: 14, lineHeight: 21 },
  securitySection: { gap: 12 }, securitySectionHeading: { gap: 4 }, securitySectionTitle: { color: theme.text, fontSize: 19, fontWeight: '600', letterSpacing: -0.35 }, securitySectionDetail: { color: theme.secondaryText, fontSize: 13, lineHeight: 19 },
  methodsList: { gap: 10 }, methodRow: { minHeight: 64, flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 16, paddingVertical: 10, borderRadius: 20, borderWidth: 1, borderColor: theme.subtleBorder, backgroundColor: theme.surface }, methodIcon: { width: 26, alignItems: 'center', justifyContent: 'center' }, methodCopy: { flex: 1, gap: 3 }, methodName: { color: theme.text, fontSize: 14, fontWeight: '600' }, methodStatus: { color: theme.secondaryText, fontSize: 12 },
  passwordFields: { gap: 15 }, passwordInputWrap: { minHeight: 54, flexDirection: 'row', alignItems: 'center', ...softButton, borderRadius: 14, backgroundColor: theme.surface, paddingLeft: 14, paddingRight: 12 }, passwordInput: { ...inputText, flex: 1, minHeight: 52, color: theme.text, fontSize: 15, paddingVertical: 12 }, visibilityButton: { width: 34, height: 42, alignItems: 'center', justifyContent: 'center' }, passwordRule: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 1 }, passwordRuleText: { color: theme.secondaryText, fontSize: 12 }, passwordMismatch: { color: theme.error },
  externalPasswordCard: { flexDirection: 'row', alignItems: 'flex-start', gap: 11, paddingVertical: 8 }, externalPasswordIcon: { paddingTop: 1 }, externalPasswordCopy: { flex: 1, gap: 6 },
  error: { color: theme.error, fontSize: 13, lineHeight: 20 }, notice: { color: theme.notice, fontSize: 13, lineHeight: 20 },
  save: { minHeight: 56, borderRadius: 999, backgroundColor: theme.primary, ...softPrimary, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 20, marginTop: 4 }, saveText: { color: theme.onPrimary, fontSize: 15, fontWeight: '600' }, dimmed: { opacity: 0.45 },
});
