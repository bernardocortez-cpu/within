import { useEffect, useMemo, useRef, useState, type RefObject } from 'react';
import { ActivityIndicator, Alert, Image, Pressable, ScrollView, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import Svg, { Defs, Path, Pattern, Rect } from 'react-native-svg';
import { captureRef, releaseCapture } from 'react-native-view-shot';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useLocalSearchParams } from 'expo-router';
import { useAuth } from '@/features/auth/provider';
import { useActivities } from '@/features/activity/provider';
import { kilometres, pace, type Activity, type TrackPoint } from '@/features/activity/model';
import { shareRoutePath } from '@/features/activity/share-route';
import { loadDisplayTrack } from '@/features/activity/sync';
import { ActivityHeader, PrimaryAction, activityStyles as sharedBase } from '@/components/activity/ui';
import { appTheme as theme, useAppTheme, useAppThemeStyles } from '@/theme/app-theme';
import { userMessage } from '@/lib/user-message';
import { strings } from '@/i18n';

const s = strings({
  pt: { distance: 'Distância', pace: 'Ritmo', time: 'Tempo', loadFailed: 'Não foi possível carregar o percurso. A imagem ainda pode ser partilhada com as métricas.', noSharing: 'A partilha de imagens não está disponível neste dispositivo.', dialog: 'Partilhar atividade Within', prepareFailed: 'Não foi possível preparar a imagem.', shareFailed: 'Não foi possível partilhar', title: 'Partilhar atividade', loading: 'A carregar…', notFound: 'Não foi possível encontrar esta atividade.', classic: 'PNG clássico', alternative: 'PNG alternativo', preparing: 'A preparar imagem…', share: 'Guardar ou partilhar' },
  en: { distance: 'Distance', pace: 'Pace', time: 'Time', loadFailed: 'Could not load the route. The image can still be shared with the metrics.', noSharing: 'Image sharing is not available on this device.', dialog: 'Share Within activity', prepareFailed: 'Could not prepare the image.', shareFailed: 'Could not share', title: 'Share activity', loading: 'Loading…', notFound: 'Could not find this activity.', classic: 'Classic PNG', alternative: 'Alternative PNG', preparing: 'Preparing image…', share: 'Save or share' },
  es: { distance: 'Distancia', pace: 'Ritmo', time: 'Tiempo', loadFailed: 'No se ha podido cargar el recorrido. Aun así, puedes compartir la imagen con las métricas.', noSharing: 'Compartir imágenes no está disponible en este dispositivo.', dialog: 'Compartir actividad de Within', prepareFailed: 'No se ha podido preparar la imagen.', shareFailed: 'No se ha podido compartir', title: 'Compartir actividad', loading: 'Cargando…', notFound: 'No se ha podido encontrar esta actividad.', classic: 'PNG clásico', alternative: 'PNG alternativo', preparing: 'Preparando imagen…', share: 'Guardar o compartir' },
  fr: { distance: 'Distance', pace: 'Allure', time: 'Temps', loadFailed: 'Impossible de charger le parcours. L’image peut quand même être partagée avec les mesures.', noSharing: 'Le partage d’images n’est pas disponible sur cet appareil.', dialog: 'Partager l’activité Within', prepareFailed: 'Impossible de préparer l’image.', shareFailed: 'Impossible de partager', title: 'Partager l’activité', loading: 'Chargement…', notFound: 'Impossible de trouver cette activité.', classic: 'PNG classique', alternative: 'PNG alternatif', preparing: 'Préparation de l’image…', share: 'Enregistrer ou partager' },
  de: { distance: 'Distanz', pace: 'Pace', time: 'Zeit', loadFailed: 'Die Strecke konnte nicht geladen werden. Das Bild lässt sich trotzdem mit den Messwerten teilen.', noSharing: 'Das Teilen von Bildern ist auf diesem Gerät nicht verfügbar.', dialog: 'Within-Aktivität teilen', prepareFailed: 'Das Bild konnte nicht erstellt werden.', shareFailed: 'Teilen nicht möglich', title: 'Aktivität teilen', loading: 'Wird geladen…', notFound: 'Diese Aktivität wurde nicht gefunden.', classic: 'Klassisches PNG', alternative: 'Alternatives PNG', preparing: 'Bild wird erstellt…', share: 'Speichern oder teilen' },
  it: { distance: 'Distanza', pace: 'Passo', time: 'Tempo', loadFailed: 'Impossibile caricare il percorso. Puoi comunque condividere l’immagine con le metriche.', noSharing: 'La condivisione di immagini non è disponibile su questo dispositivo.', dialog: 'Condividi attività Within', prepareFailed: 'Impossibile preparare l’immagine.', shareFailed: 'Impossibile condividere', title: 'Condividi attività', loading: 'Caricamento…', notFound: 'Impossibile trovare questa attività.', classic: 'PNG classico', alternative: 'PNG alternativo', preparing: 'Preparazione immagine…', share: 'Salva o condividi' },
});

const MAP_SIZE = 640;
const ROUTE_SIZE = 150;
const EXPORT_SCALE = 1.125;
type CardVariant = 'classic' | 'alternative';

function ShareCard({ activity, points, cardRef, scale, variant }: { activity: Activity; points: TrackPoint[]; cardRef?: RefObject<View | null>; scale: number; variant: CardVariant }) {
  const styles = useAppThemeStyles(baseStyles);
  const routePath = useMemo(() => shareRoutePath(points), [points]);
  const logo = require('../../../../assets/images/wordmark-white.png');
  const alternative = variant === 'alternative';
  return <View ref={cardRef} collapsable={false} style={[styles.card, { width: 320 * scale, height: 569 * scale }]}>
    {alternative && <View style={[styles.cardBrand, { top: 54 * scale, height: 32 * scale }]}><Image source={logo} resizeMode="contain" style={{ width: 104 * scale, height: 28 * scale }} /></View>}
    <View style={[styles.metricOne, { top: (alternative ? 164 : 112) * scale }]}><Text style={[styles.metricLabel, { fontSize: 15 * scale, lineHeight: 19 * scale }]}>{s.distance}</Text><Text style={[styles.metricValue, { fontSize: (alternative ? 36 : 34) * scale, lineHeight: (alternative ? 42 : 40) * scale }]}>{activity.distanceKnown === false ? '—' : `${kilometres(activity.distanceM)} km`}</Text></View>
    <View style={[styles.metricTwo, alternative && { left: 8 * scale, width: 144 * scale }, { top: (alternative ? 260 : 190) * scale }]}><Text style={[styles.metricLabel, { fontSize: 15 * scale, lineHeight: 19 * scale }]}>{s.pace}</Text><Text style={[styles.metricValue, { fontSize: (alternative ? 23 : 34) * scale, lineHeight: (alternative ? 30 : 40) * scale }]}>{activity.distanceKnown === false ? '—' : `${pace(activity.activeMs, activity.distanceM)} /km`}</Text></View>
    <View style={[styles.metricThree, alternative && { left: 168 * scale, width: 144 * scale }, { top: (alternative ? 260 : 268) * scale }]}><Text style={[styles.metricLabel, { fontSize: 15 * scale, lineHeight: 19 * scale }]}>{s.time}</Text><Text style={[styles.metricValue, { fontSize: (alternative ? 23 : 34) * scale, lineHeight: (alternative ? 30 : 40) * scale }]}>{Math.floor(activity.activeMs / 60_000)}m {Math.floor(activity.activeMs % 60_000 / 1000)}s</Text></View>
    <View style={[styles.route, { top: (alternative ? 322 : 330) * scale, width: 320 * scale, height: 208 * scale }]}>
      {routePath !== '' && <Svg viewBox={`0 0 ${MAP_SIZE} ${MAP_SIZE}`} style={{ width: ROUTE_SIZE * scale, height: ROUTE_SIZE * scale }}>
        <Path d={routePath} fill="none" stroke="#F56826" strokeWidth={34 * scale} strokeLinecap="round" strokeLinejoin="round" />
      </Svg>}
    </View>
    {!alternative && <View style={[styles.cardBrand, { top: 525 * scale, height: 32 * scale }]}><Image source={logo} resizeMode="contain" style={{ width: 104 * scale, height: 28 * scale }} /></View>}
  </View>;
}

function TransparencyGrid({ scale }: { scale: number }) {
  const tile = 32 * scale;
  const half = tile / 2;
  return <Svg pointerEvents="none" width={320 * scale} height={569 * scale} style={StyleSheet.absoluteFill}>
    <Defs><Pattern id="transparency-grid" width={tile} height={tile} patternUnits="userSpaceOnUse">
      <Rect width={tile} height={tile} fill="#37393D" />
      <Rect width={half} height={half} fill="#4A4C51" />
      <Rect x={half} y={half} width={half} height={half} fill="#4A4C51" />
    </Pattern></Defs>
    <Rect width="100%" height="100%" fill="url(#transparency-grid)" />
  </Svg>;
}

export default function ShareActivity() {
  const theme = useAppTheme();
  const styles = useAppThemeStyles(baseStyles);
  const shared = useAppThemeStyles(sharedBase);
  const { id } = useLocalSearchParams<{ id: string }>();
  const { session } = useAuth();
  const data = useActivities();
  const { width: screenWidth } = useWindowDimensions();
  const cardScale = Math.min(0.5, Math.max(0.44, (screenWidth - 68) / 640));
  const activity = data.activities.find(entry => entry.id === id);
  const exportCardRef = useRef<View>(null);
  const [points, setPoints] = useState<TrackPoint[]>([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [selectedVariant, setSelectedVariant] = useState<CardVariant>('classic');
  const [error, setError] = useState('');

  useEffect(() => {
    let alive = true;
    if (activity && session) void loadDisplayTrack(activity.id, session.user.id, activity.pointCount, activity.environment !== 'indoor' && activity.source !== 'manual' && activity.distanceM > 0)
      .then(result => { if (alive) setPoints(result); })
      .catch(() => { if (alive) setError(s.loadFailed); })
      .finally(() => { if (alive) setLoading(false); });
    else if (!data.loading) queueMicrotask(() => { if (alive) setLoading(false); });
    return () => { alive = false; };
  }, [activity, session, data.loading]);

  async function shareImage() {
    if (!activity || busy || !exportCardRef.current) return;
    setBusy(true); setError('');
    try {
      const sharing = await import('expo-sharing');
      if (!await sharing.isAvailableAsync()) throw new Error(s.noSharing);
      const uri = await captureRef(exportCardRef, { format: 'png', quality: 1, result: 'tmpfile', width: 1080, height: 1920 });
      // The picture shows the route: it does not stay on the phone after the share sheet closes.
      try { await sharing.shareAsync(uri, { mimeType: 'image/png', UTI: 'public.png', dialogTitle: s.dialog }); }
      finally { releaseCapture(uri); }
    } catch (cause) {
      const message = userMessage(cause, s.prepareFailed);
      setError(message); Alert.alert(s.shareFailed, message);
    } finally { setBusy(false); }
  }

  return <SafeAreaView style={shared.root} edges={['top', 'bottom', 'left', 'right']}>
    <ActivityHeader title={s.title} back />
    <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
      {!activity ? <Text style={shared.secondary}>{data.loading ? s.loading : s.notFound}</Text> : <>
        {loading ? <View style={styles.loadingRow}><ActivityIndicator color={theme.text} /></View> : <View style={styles.choices}>
          {(['classic', 'alternative'] as const).map(variant => <Pressable key={variant} accessibilityRole="radio" accessibilityState={{ selected: selectedVariant === variant }} accessibilityLabel={variant === 'classic' ? s.classic : s.alternative} onPress={() => setSelectedVariant(variant)} style={[styles.choice, selectedVariant === variant && styles.choiceSelected]}>
            <View style={[styles.previewCanvas, { width: 320 * cardScale, height: 569 * cardScale }]}>
              <TransparencyGrid scale={cardScale} />
              <ShareCard activity={activity} points={points} scale={cardScale} variant={variant} />
            </View>
          </Pressable>)}
        </View>}
      </>}
    </ScrollView>
    {activity && <View pointerEvents="none" style={styles.exportCanvas}>
      <ShareCard activity={activity} points={points} cardRef={exportCardRef} scale={EXPORT_SCALE} variant={selectedVariant} />
    </View>}
    {activity && <View style={styles.footer}>
      {!!error && <Text style={shared.error}>{error}</Text>}
      <PrimaryAction label={busy ? s.preparing : s.share} onPress={() => void shareImage()} disabled={busy || loading} icon="share-social-outline" />
    </View>}
  </SafeAreaView>;
}

const baseStyles = StyleSheet.create({
  content: { flex: 1, paddingHorizontal: 22, paddingTop: 0, paddingBottom: 20, justifyContent: 'center', gap: 24, alignItems: 'center' },
  footer: { paddingHorizontal: 22, paddingTop: 12, paddingBottom: 8 },
  choices: { width: '100%', flexDirection: 'row', justifyContent: 'center', alignItems: 'center', gap: 10 },
  choice: { borderWidth: 2, borderColor: theme.border, borderRadius: 10, padding: 3, overflow: 'hidden' },
  choiceSelected: { borderColor: theme.text },
  previewCanvas: { position: 'relative', overflow: 'hidden' },
  exportCanvas: { position: 'absolute', left: -1200, top: 0, width: 360, height: 641 },
  loadingRow: { height: 300, justifyContent: 'center' },
  card: { position: 'absolute', top: 0, left: 0, backgroundColor: 'transparent', overflow: 'hidden', alignItems: 'center' },
  metricOne: { position: 'absolute', alignItems: 'center', gap: 2 },
  metricTwo: { position: 'absolute', alignItems: 'center', gap: 2 },
  metricThree: { position: 'absolute', alignItems: 'center', gap: 2 },
  metricLabel: { color: '#FFFFFF', fontWeight: '800', textShadowColor: 'rgba(0,0,0,0.48)', textShadowOffset: { width: 0, height: 1 }, textShadowRadius: 2 },
  metricValue: { color: '#FFFFFF', fontWeight: '800', letterSpacing: -0.4, fontVariant: ['tabular-nums'], textShadowColor: 'rgba(0,0,0,0.48)', textShadowOffset: { width: 0, height: 1 }, textShadowRadius: 2 },
  route: { position: 'absolute', alignItems: 'center', justifyContent: 'center' },
  cardBrand: { position: 'absolute', width: '100%', height: 32, alignItems: 'center', justifyContent: 'center' },
});
