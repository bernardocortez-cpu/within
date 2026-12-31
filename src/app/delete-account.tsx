import { useRef, useState } from 'react';
import { ActivityIndicator, Alert, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import Ionicons from '@expo/vector-icons/Ionicons';
import { SettingsIntro, SettingsNavigation, SettingsSurface } from '@/components/settings-ui';
import { useAuth } from '@/features/auth/provider';
import { deleteAccountAndData } from '@/features/auth/account-deletion';
import { appTheme as theme, useAppTheme, useAppThemeStyles } from '@/theme/app-theme';
import { WelcomeButton } from '@/components/welcome-button';
import { strings } from '@/i18n';

const s = strings({
  pt: {
    back: 'Voltar ao perfil',
    cancel: 'Cancelar',
    noAppleTitle: 'Sem confirmação da Apple',
    noAppleMessage: 'A conta ainda não foi apagada. Se a eliminares sem confirmar, remove depois a Within nas definições do teu ID Apple, em Iniciar sessão com a Apple.',
    deleteAnyway: 'Eliminar mesmo assim',
    cleanupFailed: 'A conta foi apagada. Alguns ficheiros locais não foram removidos; fecha e volta a abrir a app para concluir a limpeza.',
    deleteFailed: 'Não foi possível apagar a conta. Verifica a ligação e tenta novamente.',
    confirmMessage: 'Esta ação apaga permanentemente a conta e os registos sincronizados e guardados pela Within. Cópias exportadas para Fotografias ficam na biblioteca do telemóvel.',
    confirmTitle: 'Eliminar conta Within?',
    deleteAccount: 'Eliminar conta',
    title: 'Eliminar conta e dados',
    willBeDeleted: (email: string) => `A conta ${email} será apagada permanentemente.`,
    requestWithout: 'Podes pedir a eliminação da conta Within sem reinstalar a app.',
    itemAccount: 'A conta de autenticação, os registos sincronizados e a foto de perfil.',
    itemActivity: 'Atividades, percursos, definições de treino e dados de bem-estar guardados pela Within.',
    itemFiles: 'Favoritos e estado de sincronização.',
    itemExports: 'As cópias exportadas para Fotografias permanecem no telemóvel; apaga-as na app Fotografias.',
    signInToContinue: 'Iniciar sessão para continuar',
    deletePermanently: 'Eliminar permanentemente',
    irreversible: 'A eliminação é irreversível. A Within não pode recuperar uma conta apagada.',
  },
  en: {
    back: 'Back to profile',
    cancel: 'Cancel',
    noAppleTitle: 'No confirmation from Apple',
    noAppleMessage: 'Your account hasn’t been deleted yet. If you delete it without confirming, remove Within afterwards in your Apple ID settings, under Sign in with Apple.',
    deleteAnyway: 'Delete anyway',
    cleanupFailed: 'Your account has been deleted. Some local files weren’t removed; close and reopen the app to finish cleaning up.',
    deleteFailed: 'Couldn’t delete the account. Check your connection and try again.',
    confirmMessage: 'This permanently deletes your account and the records synced and stored by Within. Copies exported to Photos stay in your phone’s library.',
    confirmTitle: 'Delete Within account?',
    deleteAccount: 'Delete account',
    title: 'Delete account and data',
    willBeDeleted: (email: string) => `The account ${email} will be permanently deleted.`,
    requestWithout: 'You can request deletion of your Within account without reinstalling the app.',
    itemAccount: 'Your sign-in account, synced records and profile photo.',
    itemActivity: 'Activities, routes, workout settings and wellbeing data stored by Within.',
    itemFiles: 'Favourites and sync status.',
    itemExports: 'Copies exported to Photos stay on your phone; delete them in the Photos app.',
    signInToContinue: 'Sign in to continue',
    deletePermanently: 'Delete permanently',
    irreversible: 'Deletion can’t be undone. Within can’t recover a deleted account.',
  },
  es: {
    back: 'Volver al perfil',
    cancel: 'Cancelar',
    noAppleTitle: 'Sin confirmación de Apple',
    noAppleMessage: 'La cuenta aún no se ha eliminado. Si la eliminas sin confirmar, quita después Within en los ajustes de tu ID de Apple, en Iniciar sesión con Apple.',
    deleteAnyway: 'Eliminar de todos modos',
    cleanupFailed: 'La cuenta se ha eliminado. Algunos archivos locales no se han borrado; cierra y vuelve a abrir la app para terminar la limpieza.',
    deleteFailed: 'No se ha podido eliminar la cuenta. Comprueba la conexión y vuelve a intentarlo.',
    confirmMessage: 'Esta acción elimina permanentemente la cuenta y los registros sincronizados y guardados por Within. Las copias exportadas a Fotos permanecen en la biblioteca del teléfono.',
    confirmTitle: '¿Eliminar la cuenta de Within?',
    deleteAccount: 'Eliminar cuenta',
    title: 'Eliminar cuenta y datos',
    willBeDeleted: (email: string) => `La cuenta ${email} se eliminará permanentemente.`,
    requestWithout: 'Puedes pedir la eliminación de tu cuenta de Within sin volver a instalar la app.',
    itemAccount: 'La cuenta de acceso, los registros sincronizados y la foto de perfil.',
    itemActivity: 'Actividades, recorridos, ajustes de entrenamiento y datos de bienestar guardados por Within.',
    itemFiles: 'Favoritos y estado de sincronización.',
    itemExports: 'Las copias exportadas a Fotos permanecen en el teléfono; bórralas en la app Fotos.',
    signInToContinue: 'Inicia sesión para continuar',
    deletePermanently: 'Eliminar permanentemente',
    irreversible: 'La eliminación es irreversible. Within no puede recuperar una cuenta eliminada.',
  },
  fr: {
    back: 'Retour au profil',
    cancel: 'Annuler',
    noAppleTitle: 'Aucune confirmation d’Apple',
    noAppleMessage: 'Le compte n’a pas encore été supprimé. Si tu le supprimes sans confirmer, retire ensuite Within dans les réglages de ton identifiant Apple, sous Se connecter avec Apple.',
    deleteAnyway: 'Supprimer quand même',
    cleanupFailed: 'Le compte a été supprimé. Certains fichiers locaux n’ont pas été effacés ; ferme puis rouvre l’app pour terminer le nettoyage.',
    deleteFailed: 'Impossible de supprimer le compte. Vérifie ta connexion et réessaie.',
    confirmMessage: 'Cette action supprime définitivement le compte et les données synchronisées et enregistrées par Within. Les copies exportées vers Photos restent dans la photothèque du téléphone.',
    confirmTitle: 'Supprimer le compte Within ?',
    deleteAccount: 'Supprimer le compte',
    title: 'Supprimer le compte et les données',
    willBeDeleted: (email: string) => `Le compte ${email} sera définitivement supprimé.`,
    requestWithout: 'Tu peux demander la suppression de ton compte Within sans réinstaller l’app.',
    itemAccount: 'Le compte de connexion, les données synchronisées et la photo de profil.',
    itemActivity: 'Activités, parcours, réglages d’entraînement et données de bien-être enregistrés par Within.',
    itemFiles: 'Favoris et état de synchronisation.',
    itemExports: 'Les copies exportées vers Photos restent sur le téléphone ; supprime-les dans l’app Photos.',
    signInToContinue: 'Se connecter pour continuer',
    deletePermanently: 'Supprimer définitivement',
    irreversible: 'La suppression est irréversible. Within ne peut pas récupérer un compte supprimé.',
  },
  de: {
    back: 'Zurück zum Profil',
    cancel: 'Abbrechen',
    noAppleTitle: 'Keine Bestätigung von Apple',
    noAppleMessage: 'Das Konto wurde noch nicht gelöscht. Wenn du es ohne Bestätigung löschst, entferne danach Within in den Einstellungen deiner Apple-ID unter „Mit Apple anmelden“.',
    deleteAnyway: 'Trotzdem löschen',
    cleanupFailed: 'Das Konto wurde gelöscht. Einige lokale Dateien wurden nicht entfernt; schließe die App und öffne sie erneut, um die Bereinigung abzuschließen.',
    deleteFailed: 'Das Konto konnte nicht gelöscht werden. Prüfe deine Verbindung und versuche es erneut.',
    confirmMessage: 'Diese Aktion löscht das Konto und die von Within synchronisierten und gespeicherten Einträge dauerhaft. Nach Fotos exportierte Kopien bleiben in der Mediathek des Telefons.',
    confirmTitle: 'Within-Konto löschen?',
    deleteAccount: 'Konto löschen',
    title: 'Konto und Daten löschen',
    willBeDeleted: (email: string) => `Das Konto ${email} wird dauerhaft gelöscht.`,
    requestWithout: 'Du kannst die Löschung deines Within-Kontos beantragen, ohne die App neu zu installieren.',
    itemAccount: 'Das Anmeldekonto, die synchronisierten Einträge und das Profilfoto.',
    itemActivity: 'Aktivitäten, Strecken, Trainingseinstellungen und von Within gespeicherte Wohlbefindensdaten.',
    itemFiles: 'Favoriten und Synchronisierungsstatus.',
    itemExports: 'Nach Fotos exportierte Kopien bleiben auf dem Telefon; lösche sie in der Fotos-App.',
    signInToContinue: 'Zum Fortfahren anmelden',
    deletePermanently: 'Dauerhaft löschen',
    irreversible: 'Die Löschung ist unwiderruflich. Within kann ein gelöschtes Konto nicht wiederherstellen.',
  },
  it: {
    back: 'Torna al profilo',
    cancel: 'Annulla',
    noAppleTitle: 'Nessuna conferma da Apple',
    noAppleMessage: 'L’account non è ancora stato eliminato. Se lo elimini senza confermare, rimuovi poi Within nelle impostazioni del tuo ID Apple, in Accedi con Apple.',
    deleteAnyway: 'Elimina comunque',
    cleanupFailed: 'L’account è stato eliminato. Alcuni file locali non sono stati rimossi; chiudi e riapri l’app per completare la pulizia.',
    deleteFailed: 'Impossibile eliminare l’account. Controlla la connessione e riprova.',
    confirmMessage: 'Questa azione elimina definitivamente l’account e le registrazioni sincronizzate e salvate da Within. Le copie esportate in Foto restano nella libreria del telefono.',
    confirmTitle: 'Eliminare l’account Within?',
    deleteAccount: 'Elimina account',
    title: 'Elimina account e dati',
    willBeDeleted: (email: string) => `L’account ${email} verrà eliminato definitivamente.`,
    requestWithout: 'Puoi richiedere l’eliminazione dell’account Within senza reinstallare l’app.',
    itemAccount: 'L’account di accesso, le registrazioni sincronizzate e la foto del profilo.',
    itemActivity: 'Attività, percorsi, impostazioni di allenamento e dati sul benessere salvati da Within.',
    itemFiles: 'Preferiti e stato di sincronizzazione.',
    itemExports: 'Le copie esportate in Foto restano sul telefono; eliminale nell’app Foto.',
    signInToContinue: 'Accedi per continuare',
    deletePermanently: 'Elimina definitivamente',
    irreversible: 'L’eliminazione è irreversibile. Within non può recuperare un account eliminato.',
  },
});

export default function DeleteAccountRoute() {
  const theme = useAppTheme();
  const styles = useAppThemeStyles(baseStyles);
  const { session } = useAuth();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const lock = useRef(false);

  async function erase(withoutApple = false) {
    if (!session || lock.current) return;
    lock.current = true; setBusy(true); setError('');
    try {
      await deleteAccountAndData(session.user.id, { withoutApple });
      router.replace('/sign-in');
    } catch (cause) {
      const code = (cause as { message?: string })?.message;
      if (code === 'apple_confirmation_cancelled') {
        Alert.alert(s.noAppleTitle, s.noAppleMessage, [
          { text: s.cancel, style: 'cancel' },
          { text: s.deleteAnyway, style: 'destructive', onPress: () => { void erase(true); } },
        ]);
        return;
      }
      setError(code === 'remote_deleted_local_cleanup_failed'
        ? s.cleanupFailed
        : s.deleteFailed);
    } finally { lock.current = false; setBusy(false); }
  }

  function confirmErase() {
    const message = s.confirmMessage;
    Alert.alert(s.confirmTitle, message, [
      { text: s.cancel, style: 'cancel' },
      { text: s.deleteAccount, style: 'destructive', onPress: () => { void erase(); } },
    ]);
  }

  return <SafeAreaView style={styles.root} edges={['top', 'left', 'right', 'bottom']}>
    <StatusBar style={theme.statusBar} />
    <SettingsNavigation label={s.back} />
    <ScrollView contentContainerStyle={styles.content}>
      <SettingsIntro title={s.title} description={session ? s.willBeDeleted(session.user.email ?? '') : s.requestWithout} />
      <SettingsSurface style={styles.list}>
        <View style={styles.item}><View style={styles.itemIcon}><Ionicons name="person-remove-outline" size={18} color={theme.text} /></View><Text style={styles.itemText}>{s.itemAccount}</Text></View>
        <View style={styles.item}><View style={styles.itemIcon}><Ionicons name="fitness-outline" size={18} color={theme.text} /></View><Text style={styles.itemText}>{s.itemActivity}</Text></View>
        <View style={styles.item}><View style={styles.itemIcon}><Ionicons name="images-outline" size={18} color={theme.text} /></View><Text style={styles.itemText}>{s.itemFiles}</Text></View>
        <View style={[styles.item, styles.itemLast]}><View style={styles.itemIcon}><Ionicons name="information-circle-outline" size={18} color={theme.secondaryText} /></View><Text style={styles.itemText}>{s.itemExports}</Text></View>
      </SettingsSurface>
      {!session && <Pressable accessibilityRole="button" onPress={() => router.push('/sign-in')} style={styles.action}><Text style={styles.actionText}>{s.signInToContinue}</Text></Pressable>}
      {!!error && <Text style={styles.error}>{error}</Text>}
      {!!session && <WelcomeButton disabled={busy} onPress={confirmErase} style={styles.delete}>{busy ? <ActivityIndicator color={theme.error} /> : <Text style={styles.deleteText}>{s.deletePermanently}</Text>}</WelcomeButton>}
      <View style={styles.warning}><Ionicons name="warning-outline" size={18} color={theme.error} /><Text style={styles.footnote}>{s.irreversible}</Text></View>
    </ScrollView>
  </SafeAreaView>;
}

const baseStyles = StyleSheet.create({
  root: { flex: 1, backgroundColor: theme.background },
  content: { paddingHorizontal: 22, paddingTop: 24, paddingBottom: 38, gap: 19, width: '100%', maxWidth: 640, alignSelf: 'center' },
  list: { paddingHorizontal: 14 }, item: { minHeight: 67, flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 12, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: theme.subtleBorder }, itemLast: { borderBottomWidth: 0 },
  itemIcon: { width: 23, alignItems: 'center' }, itemText: { flex: 1, color: theme.text, fontSize: 13, lineHeight: 19 },
  action: { minHeight: 54, backgroundColor: theme.primary, borderRadius: 999, alignItems: 'center', justifyContent: 'center' }, actionText: { color: theme.onPrimary, fontWeight: '600' },
  delete: { minHeight: 48, borderRadius: 999, backgroundColor: theme.surface, borderWidth: 1, borderColor: theme.error, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 18, paddingVertical: 12 }, deleteText: { color: theme.error, fontSize: 14, fontWeight: '600' },
  error: { color: theme.error, fontSize: 13, lineHeight: 20 }, warning: { flexDirection: 'row', alignItems: 'flex-start', gap: 9 }, footnote: { flex: 1, color: theme.error, fontSize: 12, lineHeight: 18 },
});
