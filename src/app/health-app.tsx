import { useState } from 'react';
import { Alert, Image, Pressable, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import Ionicons from '@expo/vector-icons/Ionicons';
import { appTheme as theme, useAppTheme, useAppThemeStyles, softPrimary, softCard } from '@/theme/app-theme';
import { ComingIntegrations } from '@/components/coming-integrations';
import { HealthPartnerLogo } from '@/components/health-partner-logo';
import { TileFrame } from '@/components/tile-frame';
import { SettingsNavigation } from '@/components/settings-ui';
import { useHealth } from '@/features/health/context';
import { ScribbleScrollView } from '@/components/scribble-scroll';
import { strings } from '@/i18n';

const s = strings({
  pt: {
    readSleep: 'Sono e fases do sono', readHeart: 'Frequência cardíaca e variabilidade', readBreath: 'Respiração, oxigénio no sangue e temperatura do pulso', readActivity: 'Passos, calorias ativas, minutos de exercício e treinos',
    checking: 'A verificar…', on: 'Ligado', off: 'Desligado', disable: 'Desativar', disableTitle: (name: string) => `Desativar ${name}?`, disableText: (name: string) => `A Within deixa de ler os teus dados de saúde e os anéis deixam de atualizar. Para retirar também a permissão do sistema, usa as definições do ${name}.`,
    cancel: 'Cancelar', openSettings: 'Abrir definições', integrate: (name: string) => `Integrar ${name}`, backToProfile: 'Voltar ao perfil',
    status: 'Estado', whatReads: 'O que a Within lê',
    failed: 'Não foi possível ligar. Confirma que a app Saúde está disponível neste telemóvel.', },
  en: {
    readSleep: 'Sleep and sleep stages', readHeart: 'Heart rate and variability', readBreath: 'Breathing, blood oxygen and wrist temperature', readActivity: 'Steps, active calories, exercise minutes and workouts',
    checking: 'Checking…', on: 'Connected', off: 'Disconnected', disable: 'Turn off', disableTitle: (name: string) => `Turn off ${name}?`, disableText: (name: string) => `Within will stop reading your health data and the rings will stop updating. To remove the system permission too, use the ${name} settings.`,
    cancel: 'Cancel', openSettings: 'Open settings', integrate: (name: string) => `Connect ${name}`, backToProfile: 'Back to profile',
    status: 'Status', whatReads: 'What Within reads',
    failed: 'Couldn’t connect. Check that the Health app is available on this phone.', },
  es: {
    readSleep: 'Sueño y fases del sueño', readHeart: 'Frecuencia cardíaca y variabilidad', readBreath: 'Respiración, oxígeno en sangre y temperatura de la muñeca', readActivity: 'Pasos, calorías activas, minutos de ejercicio y entrenamientos',
    checking: 'Comprobando…', on: 'Conectado', off: 'Desconectado', disable: 'Desactivar', disableTitle: (name: string) => `¿Desactivar ${name}?`, disableText: (name: string) => `Within dejará de leer tus datos de salud y los anillos dejarán de actualizarse. Para quitar también el permiso del sistema, usa los ajustes de ${name}.`,
    cancel: 'Cancelar', openSettings: 'Abrir ajustes', integrate: (name: string) => `Conectar ${name}`, backToProfile: 'Volver al perfil',
    status: 'Estado', whatReads: 'Qué lee Within',
    failed: 'No se pudo conectar. Comprueba que la app Salud está disponible en este móvil.', },
  fr: {
    readSleep: 'Sommeil et phases du sommeil', readHeart: 'Fréquence cardiaque et variabilité', readBreath: 'Respiration, oxygène dans le sang et température du poignet', readActivity: 'Pas, calories actives, minutes d’exercice et entraînements',
    checking: 'Vérification…', on: 'Connecté', off: 'Déconnecté', disable: 'Désactiver', disableTitle: (name: string) => `Désactiver ${name} ?`, disableText: (name: string) => `Within ne lira plus tes données de santé et les anneaux ne seront plus mis à jour. Pour retirer aussi l’autorisation du système, passe par les réglages de ${name}.`,
    cancel: 'Annuler', openSettings: 'Ouvrir les réglages', integrate: (name: string) => `Connecter ${name}`, backToProfile: 'Retour au profil',
    status: 'État', whatReads: 'Ce que Within lit',
    failed: 'Connexion impossible. Vérifie que l’app Santé est disponible sur ce téléphone.', },
  de: {
    readSleep: 'Schlaf und Schlafphasen', readHeart: 'Herzfrequenz und Variabilität', readBreath: 'Atmung, Sauerstoff im Blut und Handgelenktemperatur', readActivity: 'Schritte, Aktivkalorien, Trainingsminuten und Trainings',
    checking: 'Wird geprüft…', on: 'Verbunden', off: 'Getrennt', disable: 'Deaktivieren', disableTitle: (name: string) => `${name} deaktivieren?`, disableText: (name: string) => `Within liest dann deine Gesundheitsdaten nicht mehr und die Ringe werden nicht mehr aktualisiert. Um auch die Systemberechtigung zu entziehen, nutze die Einstellungen von ${name}.`,
    cancel: 'Abbrechen', openSettings: 'Einstellungen öffnen', integrate: (name: string) => `${name} verbinden`, backToProfile: 'Zurück zum Profil',
    status: 'Status', whatReads: 'Was Within liest',
    failed: 'Verbindung nicht möglich. Prüfe, ob die Health-App auf diesem Handy verfügbar ist.', },
  it: {
    readSleep: 'Sonno e fasi del sonno', readHeart: 'Frequenza cardiaca e variabilità', readBreath: 'Respirazione, ossigeno nel sangue e temperatura del polso', readActivity: 'Passi, calorie attive, minuti di esercizio e allenamenti',
    checking: 'Verifica in corso…', on: 'Collegato', off: 'Scollegato', disable: 'Disattiva', disableTitle: (name: string) => `Disattivare ${name}?`, disableText: (name: string) => `Within smetterà di leggere i tuoi dati di salute e gli anelli non si aggiorneranno più. Per togliere anche il permesso di sistema, usa le impostazioni di ${name}.`,
    cancel: 'Annulla', openSettings: 'Apri impostazioni', integrate: (name: string) => `Collega ${name}`, backToProfile: 'Torna al profilo',
    status: 'Stato', whatReads: 'Cosa legge Within',
    failed: 'Collegamento non riuscito. Controlla che l’app Salute sia disponibile su questo telefono.', },
});

const GREEN = '#2FB872';
const RED = '#E5484D';
const NAME = 'Apple Health';
const READS: { icon: 'moon-outline' | 'pulse-outline' | 'water-outline' | 'footsteps-outline'; text: string }[] = [
  { icon: 'moon-outline', text: s.readSleep },
  { icon: 'pulse-outline', text: s.readHeart },
  { icon: 'water-outline', text: s.readBreath },
  { icon: 'footsteps-outline', text: s.readActivity },
];

export default function HealthAppRoute() {
  const theme = useAppTheme();
  const styles = useAppThemeStyles(baseStyles);
  const health = useHealth();
  const [tried, setTried] = useState(false);
  const state = health.state;
  const connected = state === 'ready';
  const unavailable = state === 'unavailable';
  const status = state === null ? s.checking : connected ? s.on : s.off;

  const primary = connected
    ? { label: s.disable, onPress: () => Alert.alert(s.disableTitle(NAME), s.disableText(NAME), [
        { text: s.cancel, style: 'cancel' },
        { text: s.disable, style: 'destructive', onPress: () => void health.disconnect() },
        { text: s.openSettings, onPress: () => { void health.disconnect(); health.openSettings(); } },
      ]) }
    : { label: s.integrate(NAME), onPress: () => { setTried(true); void health.connect(); } };

  return <SafeAreaView style={styles.root} edges={['top', 'left', 'right', 'bottom']}>
    <StatusBar style={theme.statusBar} />
    <SettingsNavigation label={s.backToProfile} />
    <ScribbleScrollView contentContainerStyle={styles.content}>
      <View style={styles.hero}>
        <Text accessibilityRole="header" style={styles.heroTitle}>{NAME}</Text>
        <View accessibilityElementsHidden style={styles.pair}>
          <TileFrame size={88} radius={20}><Image source={require('../../assets/images/icon.png')} style={styles.tile} /></TileFrame>
          <View style={styles.link}>
            <View style={styles.dot} /><View style={styles.line} />
            <View style={[styles.badge, connected && styles.badgeOn]}><Ionicons name={connected ? 'checkmark' : 'swap-horizontal'} size={16} color={connected ? '#FFFFFF' : theme.secondaryText} /></View>
            <View style={styles.line} /><View style={styles.dot} />
          </View>
          <HealthPartnerLogo />
        </View>
      </View>

      <View style={styles.card}>
        <View style={styles.statusRow}>
          <Text style={styles.cardLabel}>{s.status}</Text>
          <View style={styles.chip}>
            <View style={[styles.chipDot, state !== null && { backgroundColor: connected ? GREEN : RED }]} />
            <Text style={[styles.chipText, state !== null && { color: connected ? GREEN : RED }]}>{status}</Text>
          </View>
        </View>
      </View>

      <View style={styles.card}>
        <Text style={styles.cardLabel}>{s.whatReads}</Text>
        {READS.map(r => <View key={r.text} style={styles.readRow}>
          <View style={styles.readIcon}><Ionicons name={r.icon} size={22} color={theme.text} /></View>
          <Text style={styles.readText}>{r.text}</Text>
        </View>)}
      </View>

      <Pressable accessibilityRole="button" disabled={health.busy} onPress={primary.onPress} style={({ pressed }) => [styles.action, { backgroundColor: theme.primary }, (pressed || health.busy) && styles.pressed]}><Text style={[styles.actionText, { color: theme.onPrimary }]}>{primary.label}</Text></Pressable>
      {unavailable && tried ? <Text style={styles.note}>{s.failed}</Text> : null}
      <ComingIntegrations />
    </ScribbleScrollView>
  </SafeAreaView>;
}

const baseStyles = StyleSheet.create({
  root: { flex: 1, backgroundColor: theme.background },
  content: { paddingHorizontal: 22, paddingTop: 0, paddingBottom: 36, gap: 16, width: '100%', maxWidth: 640, alignSelf: 'center' },
  hero: { alignItems: 'center', paddingTop: 20, paddingBottom: 6, gap: 12 },
  pair: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 12, marginTop: 14 },
  tile: { width: 88, height: 88, borderRadius: 20, overflow: 'hidden' },
  link: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  line: { width: 14, height: 2, borderRadius: 1, backgroundColor: theme.subtleBorder },
  dot: { width: 5, height: 5, borderRadius: 3, backgroundColor: theme.subtleBorder },
  badge: { width: 32, height: 32, borderRadius: 16, backgroundColor: theme.subtleSurface, alignItems: 'center', justifyContent: 'center' },
  badgeOn: { backgroundColor: GREEN },
  heroTitle: { color: theme.text, fontSize: 32, fontWeight: '700', letterSpacing: -1, textAlign: 'center' },
  card: { ...softCard, backgroundColor: theme.surface, borderRadius: 22, padding: 18, gap: 12 },
  cardLabel: { color: theme.text, fontSize: 15, fontWeight: '600' },
  statusRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  chip: { flexDirection: 'row', alignItems: 'center', gap: 7 },
  chipDot: { width: 9, height: 9, borderRadius: 5, backgroundColor: theme.secondaryText },
  chipText: { color: theme.secondaryText, fontSize: 15, fontWeight: '600' },
  readRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  readIcon: { width: 34, height: 34, alignItems: 'center', justifyContent: 'center' },
  readText: { flex: 1, color: theme.text, fontSize: 14.5, lineHeight: 20 },
  action: { minHeight: 54, borderRadius: 999, backgroundColor: theme.primary, ...softPrimary, alignItems: 'center', justifyContent: 'center' }, actionText: { color: theme.onPrimary, fontSize: 16, fontWeight: '600' },
  note: { color: theme.secondaryText, fontSize: 13, lineHeight: 20, paddingHorizontal: 2 }, pressed: { opacity: 0.55 },
});
