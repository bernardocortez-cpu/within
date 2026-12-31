import { useState } from 'react';
import { Linking, Pressable, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import Ionicons from '@expo/vector-icons/Ionicons';
import { appTheme as theme, useAppTheme, useAppThemeStyles, softPrimary } from '@/theme/app-theme';

import { SettingsIntro, SettingsNavigation, SettingsSurface } from '@/components/settings-ui';
import { ScribbleScrollView } from '@/components/scribble-scroll';
import { strings } from '@/i18n';

const s = strings({
  pt: {
    back: 'Voltar ao perfil',
    location: 'Localização',
    locationDetail: 'Usada para registar o percurso nas atividades que inicias.',
    camera: 'Câmara',
    cameraDetail: 'Usada para ler códigos de barras de alimentos.',
    photos: 'Fotografias',
    photosDetail: 'Usadas para a foto de perfil e para guardar imagens.',
    notifications: 'Notificações',
    notificationsDetail: 'Usadas para os lembretes que ligares e para avisar se uma gravação for interrompida.',
    openFailed: 'Não foi possível abrir as definições do telemóvel. Abre as Definições e procura Within.',
    title: 'Permissões',
    description: 'Escolhe no telemóvel a que funcionalidades a Within pode aceder. Só são pedidas quando usas a função correspondente.',
    open: 'Abrir definições do telemóvel',
  },
  en: {
    back: 'Back to profile',
    location: 'Location',
    locationDetail: 'Used to record the route of the activities you start.',
    camera: 'Camera',
    cameraDetail: 'Used to scan food barcodes.',
    photos: 'Photos',
    photosDetail: 'Used for your profile photo and to save images.',
    notifications: 'Notifications',
    notificationsDetail: 'Used for the reminders you turn on and to tell you if a recording is interrupted.',
    openFailed: 'Couldn’t open your phone’s settings. Open Settings and look for Within.',
    title: 'Permissions',
    description: 'Choose on your phone what Within can access. Permissions are only requested when you use the related feature.',
    open: 'Open phone settings',
  },
  es: {
    back: 'Volver al perfil',
    location: 'Ubicación',
    locationDetail: 'Para registrar el recorrido de las actividades que inicias.',
    camera: 'Cámara',
    cameraDetail: 'Se usa para leer códigos de barras de alimentos.',
    photos: 'Fotos',
    photosDetail: 'Para tu foto de perfil y para guardar imágenes.',
    notifications: 'Notificaciones',
    notificationsDetail: 'Para los recordatorios que actives y para avisarte si se interrumpe una grabación.',
    openFailed: 'No se han podido abrir los ajustes del teléfono. Abre Ajustes y busca Within.',
    title: 'Permisos',
    description: 'Elige en el teléfono a qué puede acceder Within. Solo se piden cuando usas la función correspondiente.',
    open: 'Abrir ajustes del teléfono',
  },
  fr: {
    back: 'Retour au profil',
    location: 'Localisation',
    locationDetail: 'Pour enregistrer le parcours des activités que tu démarres.',
    camera: 'Appareil photo',
    cameraDetail: 'Utilisé pour lire les codes-barres des aliments.',
    photos: 'Photos',
    photosDetail: 'Pour ta photo de profil et pour enregistrer des images.',
    notifications: 'Notifications',
    notificationsDetail: 'Pour les rappels que tu actives et pour te prévenir si un enregistrement est interrompu.',
    openFailed: 'Impossible d’ouvrir les réglages du téléphone. Ouvre les Réglages et cherche Within.',
    title: 'Autorisations',
    description: 'Choisis sur ton téléphone ce à quoi Within peut accéder. Les autorisations ne sont demandées que lorsque tu utilises la fonction concernée.',
    open: 'Ouvrir les réglages du téléphone',
  },
  de: {
    back: 'Zurück zum Profil',
    location: 'Standort',
    locationDetail: 'Zeichnet die Strecke deiner gestarteten Aktivitäten auf.',
    camera: 'Kamera',
    cameraDetail: 'Wird zum Scannen von Lebensmittel-Barcodes verwendet.',
    photos: 'Fotos',
    photosDetail: 'Für dein Profilfoto und zum Speichern von Bildern.',
    notifications: 'Mitteilungen',
    notificationsDetail: 'Für Erinnerungen, die du einschaltest, und als Hinweis, wenn eine Aufzeichnung unterbrochen wird.',
    openFailed: 'Die Telefoneinstellungen konnten nicht geöffnet werden. Öffne die Einstellungen und suche Within.',
    title: 'Berechtigungen',
    description: 'Lege auf deinem Telefon fest, worauf Within zugreifen darf. Berechtigungen werden erst angefragt, wenn du die jeweilige Funktion nutzt.',
    open: 'Telefoneinstellungen öffnen',
  },
  it: {
    back: 'Torna al profilo',
    location: 'Posizione',
    locationDetail: 'Per registrare il percorso delle attività che avvii.',
    camera: 'Fotocamera',
    cameraDetail: 'Usata per leggere i codici a barre degli alimenti.',
    photos: 'Foto',
    photosDetail: 'Per la foto del profilo e per salvare le immagini.',
    notifications: 'Notifiche',
    notificationsDetail: 'Per i promemoria che attivi e per avvisarti se una registrazione si interrompe.',
    openFailed: 'Impossibile aprire le impostazioni del telefono. Apri Impostazioni e cerca Within.',
    title: 'Autorizzazioni',
    description: 'Scegli sul telefono a cosa può accedere Within. Vengono richieste solo quando usi la funzione corrispondente.',
    open: 'Apri impostazioni del telefono',
  },
});

const permissions = [
  { icon: 'location-outline' as const, title: s.location, detail: s.locationDetail },
  { icon: 'camera-outline' as const, title: s.camera, detail: s.cameraDetail },
  { icon: 'images-outline' as const, title: s.photos, detail: s.photosDetail },
  { icon: 'notifications-outline' as const, title: s.notifications, detail: s.notificationsDetail },
];

export default function PermissionsRoute() {
  const theme = useAppTheme();
  const styles = useAppThemeStyles(baseStyles);
  const [error, setError] = useState('');
  async function openSystemSettings() {
    try { await Linking.openSettings(); }
    catch { setError(s.openFailed); }
  }
  return <SafeAreaView style={styles.root} edges={['top', 'left', 'right', 'bottom']}>
    <StatusBar style={theme.statusBar} />
    <SettingsNavigation label={s.back} />
    <ScribbleScrollView contentContainerStyle={styles.content}>
      <SettingsIntro title={s.title} description={s.description} />
      <SettingsSurface>
        {permissions.map((item) => <View key={item.title} style={styles.permissionRow}>
          <View style={styles.icon}><Ionicons name={item.icon} size={19} color={theme.text} /></View>
          <View style={styles.copy}><Text style={styles.title}>{item.title}</Text><Text style={styles.detail}>{item.detail}</Text></View>
        </View>)}
      </SettingsSurface>
      {!!error && <Text style={styles.error}>{error}</Text>}
      <Pressable accessibilityRole="button" onPress={() => void openSystemSettings()} style={({ pressed }) => [styles.action, pressed && styles.pressed]}><Text style={styles.actionText}>{s.open}</Text><Ionicons name="open-outline" size={18} color={theme.onPrimary} /></Pressable>
    </ScribbleScrollView>
  </SafeAreaView>;
}

const baseStyles = StyleSheet.create({
  root: { flex: 1, backgroundColor: theme.background },
  content: { paddingHorizontal: 22, paddingTop: 24, paddingBottom: 36, gap: 19, width: '100%', maxWidth: 640, alignSelf: 'center' },
  permissionRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 13, paddingHorizontal: 16, paddingVertical: 16, borderRadius: 20, borderWidth: 1, borderColor: theme.subtleBorder, backgroundColor: theme.surface },
  icon: { width: 23, alignItems: 'center', paddingTop: 2 },
  copy: { flex: 1, gap: 5, paddingTop: 2 }, title: { color: theme.text, fontSize: 15, fontWeight: '600' }, detail: { color: theme.secondaryText, fontSize: 14, lineHeight: 20 },
  action: { minHeight: 54, borderRadius: 999, backgroundColor: theme.primary, ...softPrimary, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 9 }, actionText: { color: theme.onPrimary, fontSize: 14, fontWeight: '600' },
  error: { color: theme.error, fontSize: 13, lineHeight: 19 }, pressed: { opacity: 0.55 },
});
