import { useEffect, useMemo, useRef, useState } from 'react';
import { Modal, Pressable, StyleSheet, Text, View } from 'react-native';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import Ionicons from '@expo/vector-icons/Ionicons';
import { Camera, GeoJSONSource, Layer, Map, type CameraRef } from '@maplibre/maplibre-react-native';
import type { TrackPoint } from '@/features/activity/model';
import { accuracyGeometry, routeBounds, routeGeometry } from '@/features/activity/map-geometry';
import { appTheme as theme, useAppTheme, useAppThemeStyles, softCard } from '@/theme/app-theme';
import { strings } from '@/i18n';

const s = strings({
  pt: { failed: 'Não foi possível carregar o mapa', waiting: 'À espera do primeiro ponto GPS', empty: 'O teu percurso aparece aqui', stillWorks: 'O GPS e as métricas continuam a funcionar.', retry: 'Tentar novamente', map: 'Mapa do percurso da atividade', expand: 'Abrir mapa em ecrã inteiro', follow: 'Centrar na minha posição e acompanhar', whole: 'Ver percurso completo', route: 'O teu percurso', following: 'A acompanhar a tua atividade', everyKm: 'Cada quilómetro conta.', close: 'Fechar mapa' },
  en: { failed: 'Could not load the map', waiting: 'Waiting for the first GPS point', empty: 'Your route appears here', stillWorks: 'GPS and metrics keep working.', retry: 'Try again', map: 'Map of the activity route', expand: 'Open full-screen map', follow: 'Centre on my position and follow', whole: 'See the whole route', route: 'Your route', following: 'Following your activity', everyKm: 'Every kilometre counts.', close: 'Close map' },
  es: { failed: 'No se ha podido cargar el mapa', waiting: 'Esperando el primer punto GPS', empty: 'Tu recorrido aparecerá aquí', stillWorks: 'El GPS y las métricas siguen funcionando.', retry: 'Reintentar', map: 'Mapa del recorrido de la actividad', expand: 'Abrir el mapa a pantalla completa', follow: 'Centrar en mi posición y seguir', whole: 'Ver el recorrido completo', route: 'Tu recorrido', following: 'Siguiendo tu actividad', everyKm: 'Cada kilómetro cuenta.', close: 'Cerrar mapa' },
  fr: { failed: 'Impossible de charger la carte', waiting: 'En attente du premier point GPS', empty: 'Ton parcours apparaît ici', stillWorks: 'Le GPS et les mesures continuent de fonctionner.', retry: 'Réessayer', map: 'Carte du parcours de l’activité', expand: 'Ouvrir la carte en plein écran', follow: 'Centrer sur ma position et suivre', whole: 'Voir tout le parcours', route: 'Ton parcours', following: 'Suivi de ton activité', everyKm: 'Chaque kilomètre compte.', close: 'Fermer la carte' },
  de: { failed: 'Die Karte konnte nicht geladen werden', waiting: 'Warten auf den ersten GPS-Punkt', empty: 'Hier erscheint deine Strecke', stillWorks: 'GPS und Messwerte funktionieren weiter.', retry: 'Erneut versuchen', map: 'Karte der Strecke der Aktivität', expand: 'Karte im Vollbild öffnen', follow: 'Auf meine Position zentrieren und folgen', whole: 'Ganze Strecke ansehen', route: 'Deine Strecke', following: 'Deine Aktivität wird verfolgt', everyKm: 'Jeder Kilometer zählt.', close: 'Karte schließen' },
  it: { failed: 'Impossibile caricare la mappa', waiting: 'In attesa del primo punto GPS', empty: 'Il tuo percorso appare qui', stillWorks: 'Il GPS e le metriche continuano a funzionare.', retry: 'Riprova', map: 'Mappa del percorso dell’attività', expand: 'Apri la mappa a schermo intero', follow: 'Centra sulla mia posizione e segui', whole: 'Vedi il percorso completo', route: 'Il tuo percorso', following: 'Stiamo seguendo la tua attività', everyKm: 'Ogni chilometro conta.', close: 'Chiudi mappa' },
});

const padding = { top: 48, bottom: 40, left: 40, right: 60 };
const routeColor = '#F56826';

export function RouteMap({ points, live = false, height = 280, expandable = true, fullScreen = false, fullScreenControlsBottom = 315 }: { points: TrackPoint[]; live?: boolean; height?: number; expandable?: boolean; fullScreen?: boolean; fullScreenControlsBottom?: number }) {
  const theme = useAppTheme();
  const styles = useAppThemeStyles(baseStyles);
  const [expanded, setExpanded] = useState(false);
  const [failed, setFailed] = useState(false);
  const [ready, setReady] = useState(false);
  const [following, setFollowing] = useState(live);
  const camera = useRef<CameraRef>(null);
  const geometry = useMemo(() => routeGeometry(points), [points]);
  const bounds = useMemo(() => routeBounds(points), [points]);
  const last = points.at(-1), first = points[0];
  const accuracy = useMemo(() => last ? accuracyGeometry(last) : null, [last]);
  const longitude = last?.longitude, latitude = last?.latitude;

  useEffect(() => {
    if (ready && live && following && longitude !== undefined && latitude !== undefined) {
      // Preserve the athlete's zoom. Only GPS updates move the camera, never the timer.
      camera.current?.easeTo({ center: [longitude, latitude], duration: 1000, easing: 'linear' });
    }
  }, [ready, live, following, longitude, latitude]);

  if (!last || failed) return <View style={[styles.empty, fullScreen ? styles.fullBleed : { height }]}>
    <Ionicons name="navigate-outline" size={28} color={theme.secondaryText} />
    <Text style={styles.label}>{failed ? s.failed : live ? s.waiting : s.empty}</Text>
    {failed && <><Text style={styles.small}>{s.stillWorks}</Text><Pressable accessibilityRole="button" onPress={() => { setFailed(false); setReady(false); }} style={styles.retry}><Text style={styles.label}>{s.retry}</Text></Pressable></>}
  </View>;
  function recenter() {
    setFollowing(live);
    if (live) camera.current?.easeTo({ center: [last!.longitude, last!.latitude], zoom: 16.5, bearing: 0, duration: 700 });
    else camera.current?.fitBounds(bounds, { padding, duration: 700 });
  }
  function overview() {
    setFollowing(false);
    camera.current?.fitBounds(bounds, { padding, duration: 700 });
  }
  return <View style={[styles.frame, fullScreen ? styles.fullBleed : { height }]} accessibilityLabel={s.map}>
    <Map mapStyle="https://tiles.openfreemap.org/styles/liberty" style={styles.map} dragPan touchZoom doubleTapZoom touchRotate touchPitch attribution logo={false} compass scaleBar
      onDidFinishLoadingStyle={() => setReady(true)} onDidFailLoadingMap={() => setFailed(true)}
      onRegionWillChange={event => { if (event.nativeEvent.userInteraction) setFollowing(false); }}>
      <Camera ref={camera} initialViewState={live ? { center: [last.longitude, last.latitude], zoom: 16.5 } : { bounds, padding }} />
      {live && accuracy && <GeoJSONSource id="activity-accuracy" data={accuracy}>
        <Layer id="accuracy-fill" type="fill" paint={{ 'fill-color': '#2487F5', 'fill-opacity': 0.14 }} />
        <Layer id="accuracy-edge" type="line" paint={{ 'line-color': '#2487F5', 'line-opacity': 0.22, 'line-width': 1 }} />
      </GeoJSONSource>}
      <GeoJSONSource id="activity-route" data={geometry}>
        <Layer id="route-shadow" type="line" paint={{ 'line-color': '#7B351B', 'line-opacity': 0.12, 'line-width': 11, 'line-blur': 2 }} layout={{ 'line-join': 'round', 'line-cap': 'round' }} />
        <Layer id="route-outline" type="line" paint={{ 'line-color': '#FFFFFF', 'line-width': 8 }} layout={{ 'line-join': 'round', 'line-cap': 'round' }} />
        <Layer id="route-line" type="line" paint={{ 'line-color': routeColor, 'line-width': 5 }} layout={{ 'line-join': 'round', 'line-cap': 'round' }} />
      </GeoJSONSource>
      <GeoJSONSource id="activity-start" data={{ type: 'Feature', properties: {}, geometry: { type: 'Point', coordinates: [first.longitude, first.latitude] } }}>
        <Layer id="start-dot" type="circle" paint={{ 'circle-radius': 5, 'circle-color': '#FFFFFF', 'circle-stroke-width': 3, 'circle-stroke-color': '#31A66B' }} />
      </GeoJSONSource>
      <GeoJSONSource id="activity-end" data={{ type: 'Feature', properties: {}, geometry: { type: 'Point', coordinates: [last.longitude, last.latitude] } }}>
        <Layer id="position-halo" type="circle" paint={{ 'circle-radius': live ? 15 : 10, 'circle-color': live ? '#2487F5' : theme.text, 'circle-opacity': 0.12 }} />
        <Layer id="position-dot" type="circle" paint={{ 'circle-radius': live ? 7 : 5, 'circle-color': live ? '#2487F5' : theme.text, 'circle-stroke-width': 3, 'circle-stroke-color': theme.background }} />
      </GeoJSONSource>
    </Map>
    {expandable && <Pressable accessibilityRole="button" accessibilityLabel={s.expand} onPress={() => setExpanded(true)} style={[styles.control, styles.expand]}>
      <Ionicons name="expand-outline" size={20} color={theme.text} />
    </Pressable>}
    <View style={[styles.controls, fullScreen && styles.fullScreenControls, fullScreen && { bottom: fullScreenControlsBottom }]}>
      <Pressable accessibilityRole="button" accessibilityLabel={live ? s.follow : s.whole} accessibilityState={{ selected: following }} onPress={recenter} style={({ pressed }) => [styles.control, pressed && styles.pressed]}>
        <Ionicons name={live ? following ? 'locate' : 'locate-outline' : 'scan-outline'} size={21} color={following ? '#2487F5' : theme.text} />
      </Pressable>
      {live && <Pressable accessibilityRole="button" accessibilityLabel={s.whole} onPress={overview} style={({ pressed }) => [styles.control, pressed && styles.pressed]}>
        <Ionicons name="scan-outline" size={20} color={theme.text} />
      </Pressable>}
    </View>
    {expandable && <Modal visible={expanded} animationType="slide" onRequestClose={() => setExpanded(false)} presentationStyle="fullScreen">
      <SafeAreaProvider><ExpandedRouteMap points={points} live={live} onClose={() => setExpanded(false)} /></SafeAreaProvider>
    </Modal>}
  </View>;
}
function ExpandedRouteMap({ points, live, onClose }: { points: TrackPoint[]; live: boolean; onClose: () => void }) {
  const theme = useAppTheme();
  const styles = useAppThemeStyles(baseStyles);
  const [height, setHeight] = useState(0);
  return <SafeAreaView style={styles.fullscreen}>
    <View style={styles.fullscreenHeader}>
      <View><Text style={styles.title}>{s.route}</Text><Text style={styles.subtitle}>{live ? s.following : s.everyKm}</Text></View>
      <Pressable accessibilityRole="button" accessibilityLabel={s.close} onPress={onClose} style={styles.close}><Ionicons name="close-outline" size={23} color={theme.text} /></Pressable>
    </View>
    <View style={styles.map} onLayout={event => setHeight(event.nativeEvent.layout.height)}>
      {height > 0 && <RouteMap points={points} live={live} expandable={false} height={height} />}
    </View>
  </SafeAreaView>;
}
const baseStyles = StyleSheet.create({
  frame: { overflow: 'hidden', borderRadius: 22, borderWidth: 1, borderColor: theme.border },
  fullBleed: { position: 'absolute', top: 0, right: 0, bottom: 0, left: 0, borderRadius: 0, borderWidth: 0 },
  map: { flex: 1 },
  expand: { position: 'absolute', left: 12, top: 12 },
  fullscreen: { flex: 1, paddingHorizontal: 16, paddingBottom: 16, backgroundColor: theme.background },
  fullscreenHeader: { height: 80, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  title: { color: theme.text, fontSize: 24, fontWeight: '600', letterSpacing: -0.7 },
  subtitle: { color: theme.secondaryText, fontSize: 12, marginTop: 5 },
  close: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center', backgroundColor: theme.subtleSurface },
  controls: { position: 'absolute', right: 12, top: 12, gap: 9 },
  fullScreenControls: { top: undefined, right: 16 },
  control: { height: 44, width: 44, alignItems: 'center', justifyContent: 'center', backgroundColor: theme.background, borderRadius: 15, borderWidth: StyleSheet.hairlineWidth, borderColor: theme.border, boxShadow: '0 2px 8px rgba(0,0,0,0.12)' },
  pressed: { opacity: 0.7 },
  empty: { ...softCard, borderRadius: 22, alignItems: 'center', justifyContent: 'center', gap: 12, backgroundColor: theme.surface },
  label: { color: theme.secondaryText, fontSize: 13 },
  small: { color: theme.secondaryText, fontSize: 11 },
  retry: { padding: 12 },
});
