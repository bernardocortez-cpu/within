import { useCallback, useRef, useState } from 'react';
import { Alert, Image, Pressable, StyleSheet, Text, View } from 'react-native';
import { router, useFocusEffect } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import Ionicons from '@expo/vector-icons/Ionicons';
import { TabScreen } from '@/components/tab-screen';
import { BrandHeader } from '@/components/brand-header';
import { SettingsRow, SettingsSectionTitle, SettingsSurface } from '@/components/settings-ui';
import { useAuth } from '@/features/auth/provider';
import { signOut } from '@/features/auth/service';
import { WelcomeButton } from '@/components/welcome-button';
import { authErrorMessage } from '@/features/auth/errors';
import { profileInitials, profileName } from '@/features/profile/model';
import { getProfileAvatarUrl } from '@/features/profile/service';
import { appTheme as theme, useAppTheme, useAppThemeStyles, softButton } from '@/theme/app-theme';
import { ScribbleScrollView } from '@/components/scribble-scroll';
import { strings } from '@/i18n';

const s = strings({
  pt: {
    profile: 'Perfil',
    editAccountLabel: 'Editar os dados da conta',
    yourAccount: 'A tua conta Within',
    edit: 'Editar',
    account: 'Conta',
    accountData: 'Dados da conta',
    accountDataDetail: 'Nome e fotografia',
    security1: 'Acesso e segurança',
    security1Detail: 'Métodos de acesso e palavra-passe',
    application: 'Aplicação',
    preferences: 'Preferências',
    preferencesDetail: 'Aparência, idioma e lembretes',
    healthDetail: 'Sono, recuperação, treinos e mais',
    integrations: 'Integrações',
    permissions: 'Permissões da app',
    permissionsDetail: 'Localização e câmara',
    privacy: 'Privacidade e dados',
    privacyDetail: 'Consulta e gere a tua informação',
    about: 'Sobre a Within',
    aboutDetail: 'Versão, programador e créditos',
    security: 'Segurança',
    deleteTitle: 'Eliminar conta e dados',
    deleteDetail: 'Apagar permanentemente a tua conta',
    signOutTitle: 'Terminar sessão?',
    signOutMessage: 'Vais precisar de entrar novamente para aceder à tua conta.',
    cancel: 'Cancelar',
    signOut: 'Terminar sessão',
    signingOut: 'A sair…',
  },
  en: {
    profile: 'Profile',
    editAccountLabel: 'Edit account details',
    yourAccount: 'Your Within account',
    edit: 'Edit',
    account: 'Account',
    accountData: 'Account details',
    accountDataDetail: 'Name and photo',
    security1: 'Sign-in and security',
    security1Detail: 'Sign-in methods and password',
    application: 'App',
    preferences: 'Preferences',
    preferencesDetail: 'Appearance, language and reminders',
    healthDetail: 'Sleep, recovery, workouts and more',
    integrations: 'Integrations',
    permissions: 'App permissions',
    permissionsDetail: 'Location and camera',
    privacy: 'Privacy and data',
    privacyDetail: 'View and manage your information',
    about: 'About Within',
    aboutDetail: 'Version, developer and credits',
    security: 'Security',
    deleteTitle: 'Delete account and data',
    deleteDetail: 'Permanently delete your account',
    signOutTitle: 'Sign out?',
    signOutMessage: 'You’ll need to sign in again to access your account.',
    cancel: 'Cancel',
    signOut: 'Sign out',
    signingOut: 'Signing out…',
  },
  es: {
    profile: 'Perfil',
    editAccountLabel: 'Editar los datos de la cuenta',
    yourAccount: 'Tu cuenta de Within',
    edit: 'Editar',
    account: 'Cuenta',
    accountData: 'Datos de la cuenta',
    accountDataDetail: 'Nombre y foto',
    security1: 'Acceso y seguridad',
    security1Detail: 'Métodos de acceso y contraseña',
    application: 'Aplicación',
    preferences: 'Preferencias',
    preferencesDetail: 'Apariencia, idioma y recordatorios',
    healthDetail: 'Sueño, recuperación, entrenos y más',
    integrations: 'Integraciones',
    permissions: 'Permisos de la app',
    permissionsDetail: 'Ubicación y cámara',
    privacy: 'Privacidad y datos',
    privacyDetail: 'Consulta y gestiona tu información',
    about: 'Acerca de Within',
    aboutDetail: 'Versión, desarrollador y créditos',
    security: 'Seguridad',
    deleteTitle: 'Eliminar cuenta y datos',
    deleteDetail: 'Borrar permanentemente tu cuenta',
    signOutTitle: '¿Cerrar sesión?',
    signOutMessage: 'Tendrás que volver a iniciar sesión para acceder a tu cuenta.',
    cancel: 'Cancelar',
    signOut: 'Cerrar sesión',
    signingOut: 'Cerrando sesión…',
  },
  fr: {
    profile: 'Profil',
    editAccountLabel: 'Modifier les informations du compte',
    yourAccount: 'Ton compte Within',
    edit: 'Modifier',
    account: 'Compte',
    accountData: 'Informations du compte',
    accountDataDetail: 'Nom et photo',
    security1: 'Accès et sécurité',
    security1Detail: 'Méthodes de connexion et mot de passe',
    application: 'Application',
    preferences: 'Préférences',
    preferencesDetail: 'Apparence, langue et rappels',
    healthDetail: 'Sommeil, récupération, séances, etc.',
    integrations: 'Intégrations',
    permissions: 'Autorisations de l’app',
    permissionsDetail: 'Localisation et appareil photo',
    privacy: 'Confidentialité et données',
    privacyDetail: 'Consulte et gère tes informations',
    about: 'À propos de Within',
    aboutDetail: 'Version, développeur et crédits',
    security: 'Sécurité',
    deleteTitle: 'Supprimer le compte et les données',
    deleteDetail: 'Supprimer définitivement ton compte',
    signOutTitle: 'Se déconnecter ?',
    signOutMessage: 'Tu devras te reconnecter pour accéder à ton compte.',
    cancel: 'Annuler',
    signOut: 'Se déconnecter',
    signingOut: 'Déconnexion…',
  },
  de: {
    profile: 'Profil',
    editAccountLabel: 'Kontodaten bearbeiten',
    yourAccount: 'Dein Within-Konto',
    edit: 'Bearbeiten',
    account: 'Konto',
    accountData: 'Kontodaten',
    accountDataDetail: 'Name und Foto',
    security1: 'Zugang und Sicherheit',
    security1Detail: 'Anmeldemethoden und Passwort',
    application: 'App',
    preferences: 'Einstellungen',
    preferencesDetail: 'Darstellung, Sprache und Erinnerungen',
    healthDetail: 'Schlaf, Erholung, Training und mehr',
    integrations: 'Integrationen',
    permissions: 'App-Berechtigungen',
    permissionsDetail: 'Standort und Kamera',
    privacy: 'Datenschutz und Daten',
    privacyDetail: 'Deine Informationen ansehen und verwalten',
    about: 'Über Within',
    aboutDetail: 'Version, Entwickler und Credits',
    security: 'Sicherheit',
    deleteTitle: 'Konto und Daten löschen',
    deleteDetail: 'Dein Konto dauerhaft löschen',
    signOutTitle: 'Abmelden?',
    signOutMessage: 'Du musst dich erneut anmelden, um auf dein Konto zuzugreifen.',
    cancel: 'Abbrechen',
    signOut: 'Abmelden',
    signingOut: 'Abmeldung…',
  },
  it: {
    profile: 'Profilo',
    editAccountLabel: 'Modifica i dati dell’account',
    yourAccount: 'Il tuo account Within',
    edit: 'Modifica',
    account: 'Account',
    accountData: 'Dati dell’account',
    accountDataDetail: 'Nome e foto',
    security1: 'Accesso e sicurezza',
    security1Detail: 'Metodi di accesso e password',
    application: 'App',
    preferences: 'Preferenze',
    preferencesDetail: 'Aspetto, lingua e promemoria',
    healthDetail: 'Sonno, recupero, allenamenti e altro',
    integrations: 'Integrazioni',
    permissions: 'Autorizzazioni dell’app',
    permissionsDetail: 'Posizione e fotocamera',
    privacy: 'Privacy e dati',
    privacyDetail: 'Consulta e gestisci le tue informazioni',
    about: 'Informazioni su Within',
    aboutDetail: 'Versione, sviluppatore e crediti',
    security: 'Sicurezza',
    deleteTitle: 'Elimina account e dati',
    deleteDetail: 'Elimina definitivamente il tuo account',
    signOutTitle: 'Uscire dall’account?',
    signOutMessage: 'Dovrai accedere di nuovo per entrare nel tuo account.',
    cancel: 'Annulla',
    signOut: 'Esci',
    signingOut: 'Uscita in corso…',
  },
});

export default function ProfileTab() {
  const theme = useAppTheme();
  const styles = useAppThemeStyles(baseStyles);
  const { session } = useAuth();
  const name = profileName(session?.user.user_metadata);
  const userId = session?.user.id;
  const avatarPath = session?.user.user_metadata.avatar_path;
  const providerAvatar = session?.user.user_metadata.avatar_url;
  const providerPicture = session?.user.user_metadata.picture;
  const [avatarUrl, setAvatarUrl] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const lock = useRef(false);
  useFocusEffect(useCallback(() => {
    let active = true;
    const metadata = { avatar_path: avatarPath, avatar_url: providerAvatar, picture: providerPicture };
    if (!userId) { setAvatarUrl(null); return () => { active = false; }; }
    void getProfileAvatarUrl(userId, metadata)
      .then(url => { if (active) setAvatarUrl(url); })
      .catch(() => { if (active) setAvatarUrl(null); });
    return () => { active = false; };
  }, [userId, avatarPath, providerAvatar, providerPicture]));
  async function logout() {
    if (lock.current) return;
    lock.current = true; setBusy(true); setError('');
    try { await signOut(); }
    catch (cause) { setError(authErrorMessage(cause)); }
    finally { lock.current = false; setBusy(false); }
  }
  return <TabScreen style={styles.root}>
    <StatusBar style={theme.statusBar} /><BrandHeader />
    <ScribbleScrollView contentInsetAdjustmentBehavior="automatic" contentContainerStyle={styles.content}>
      <Text accessibilityRole="header" style={styles.title}>{s.profile}</Text>
      <Pressable accessibilityRole="button" accessibilityLabel={s.editAccountLabel} onPress={() => router.push('/account')} style={({ pressed }) => [styles.identity, pressed && styles.pressed]}>
        <View style={styles.avatar}>{avatarUrl ? <Image source={{ uri: avatarUrl }} style={styles.avatarImage} /> : name ? <Text style={styles.initials}>{profileInitials(name)}</Text> : <Ionicons name="person-outline" size={25} color={theme.primary} />}</View>
        <View style={styles.identityCopy}><Text style={styles.name}>{name || s.yourAccount}</Text></View>
        <View style={styles.edit}><Text style={styles.editText}>{s.edit}</Text><Ionicons name="chevron-forward" size={16} color={theme.secondaryText} /></View>
      </Pressable>
      <View style={styles.section}><SettingsSectionTitle>{s.account}</SettingsSectionTitle><SettingsSurface>
        <SettingsRow icon="person-circle-outline" title={s.accountData} detail={s.accountDataDetail} onPress={() => router.push('/account')} />
        <SettingsRow icon="lock-closed-outline" title={s.security1} detail={s.security1Detail} onPress={() => router.push({ pathname: '/account', params: { section: 'security' } })} />
      </SettingsSurface></View>
      <View style={styles.section}><SettingsSectionTitle>{s.application}</SettingsSectionTitle><SettingsSurface>
        <SettingsRow icon="color-palette-outline" title={s.preferences} detail={s.preferencesDetail} onPress={() => router.push('/preferences')} />
        <SettingsRow icon="fitness-outline" title={s.integrations} detail={s.healthDetail} onPress={() => router.push('/health-app')} />
        <SettingsRow icon="options-outline" title={s.permissions} detail={s.permissionsDetail} onPress={() => router.push('/permissions')} />
        <SettingsRow icon="shield-checkmark-outline" title={s.privacy} detail={s.privacyDetail} onPress={() => router.push('/privacy')} />
        <SettingsRow icon="information-circle-outline" title={s.about} detail={s.aboutDetail} onPress={() => router.push('/about')} />
      </SettingsSurface></View>
      <View style={styles.section}><SettingsSectionTitle>{s.security}</SettingsSectionTitle><SettingsSurface>
        <SettingsRow icon="trash-outline" title={s.deleteTitle} detail={s.deleteDetail} onPress={() => router.push('/delete-account')} destructive />
      </SettingsSurface></View>
      {!!error && <Text style={styles.error}>{error}</Text>}
      <WelcomeButton disabled={busy} onPress={() => Alert.alert(s.signOutTitle, s.signOutMessage, [{ text: s.cancel, style: 'cancel' }, { text: s.signOut, style: 'destructive', onPress: () => { void logout(); } }])} style={styles.logout}><Ionicons name="log-out-outline" size={19} color={theme.onPrimary} /><Text style={styles.logoutText}>{busy ? s.signingOut : s.signOut}</Text></WelcomeButton>
    </ScribbleScrollView>
  </TabScreen>;
}
const baseStyles = StyleSheet.create({
  root: { flex: 1, backgroundColor: theme.background },
  content: { paddingHorizontal: 22, paddingTop: 12, paddingBottom: 36, gap: 15, width: '100%', maxWidth: 640, alignSelf: 'center' },
  title: { color: theme.text, fontSize: 35, fontWeight: '600', letterSpacing: -1.45 },
  identity: { minHeight: 76, flexDirection: 'row', alignItems: 'center', gap: 15, paddingVertical: 5 },
  avatar: { width: 52, height: 52, borderRadius: 26, ...softButton, alignItems: 'center', justifyContent: 'center' },
  avatarImage: { width: '100%', height: '100%', borderRadius: 26 },
  initials: { color: theme.primary, fontSize: 18, fontWeight: '600' },
  identityCopy: { flex: 1 }, name: { color: theme.text, fontSize: 17, fontWeight: '600', letterSpacing: -0.2 },
  edit: { flexDirection: 'row', alignItems: 'center', gap: 3 }, editText: { color: theme.secondaryText, fontSize: 13, fontWeight: '500' },
  section: { gap: 0 }, pressed: { opacity: 0.55 }, logout: { minHeight: 48, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 12, borderRadius: 999, backgroundColor: theme.primary, paddingHorizontal: 18, paddingVertical: 12 },
  logoutText: { color: theme.onPrimary, fontSize: 14, fontWeight: '600' }, error: { color: theme.error, fontSize: 13, lineHeight: 20 },
});
