import { useMemo } from 'react';
import { Alert, Pressable, StyleSheet, Text, View } from 'react-native';
import Svg, { G, Line, Path, Text as SvgText } from 'react-native-svg';
import Ionicons from '@expo/vector-icons/Ionicons';
import { paceScale, routeAnalysis, type Sample } from '@/features/activity/analysis';
import { kilometres, pace, type Sport, type Split, type TrackPoint } from '@/features/activity/model';
import { appTheme as theme, useAppTheme, useAppThemeContext, useAppThemeStyles } from '@/theme/app-theme';
import { locale, strings } from '@/i18n';

const s = strings({
  pt: { splits: 'Parciais', pace: 'Ritmo', elev: 'Elev', speed: 'Velocidade', paceInfo: 'Calculado a partir dos pontos GPS. O gráfico mantém os espaços nas pausas e leituras sem precisão suficiente.', avgSpeed: 'Velocidade média', avgPace: 'Ritmo médio', movingTime: 'Tempo em movimento', elapsedSpeed: 'Velocidade média decorrida', elapsedPace: 'Ritmo médio decorrido', elapsedTime: 'Tempo decorrido', fastestRide: 'Parcial mais rápido', fastest: 'Parcial mais rápido', elevation: 'Elevação', elevationInfo: 'Altitude estimada pelos dados GPS da atividade. A precisão pode variar conforme o dispositivo e o local.', gain: 'Desnível positivo', loss: 'Desnível negativo', minAltitude: 'Altitude mínima', maxAltitude: 'Altitude máxima', infoAbout: (title: string) => `Informação sobre ${title.toLocaleLowerCase(locale)}` },
  en: { splits: 'Splits', pace: 'Pace', elev: 'Elev', speed: 'Speed', paceInfo: 'Calculated from GPS points. The chart keeps the gaps for pauses and readings that are not accurate enough.', avgSpeed: 'Average speed', avgPace: 'Average pace', movingTime: 'Moving time', elapsedSpeed: 'Elapsed average speed', elapsedPace: 'Elapsed average pace', elapsedTime: 'Elapsed time', fastestRide: 'Fastest split', fastest: 'Fastest split', elevation: 'Elevation', elevationInfo: 'Altitude estimated from the activity’s GPS data. Accuracy can vary with the device and the location.', gain: 'Elevation gain', loss: 'Elevation loss', minAltitude: 'Minimum altitude', maxAltitude: 'Maximum altitude', infoAbout: (title: string) => `About ${title.toLocaleLowerCase(locale)}` },
  es: { splits: 'Parciales', pace: 'Ritmo', elev: 'Elev', speed: 'Velocidad', paceInfo: 'Calculado a partir de los puntos GPS. El gráfico mantiene los huecos de las pausas y de las lecturas sin precisión suficiente.', avgSpeed: 'Velocidad media', avgPace: 'Ritmo medio', movingTime: 'Tiempo en movimiento', elapsedSpeed: 'Velocidad media total', elapsedPace: 'Ritmo medio total', elapsedTime: 'Tiempo transcurrido', fastestRide: 'Parcial más rápido', fastest: 'Parcial más rápido', elevation: 'Elevación', elevationInfo: 'Altitud estimada con los datos GPS de la actividad. La precisión puede variar según el dispositivo y el lugar.', gain: 'Desnivel positivo', loss: 'Desnivel negativo', minAltitude: 'Altitud mínima', maxAltitude: 'Altitud máxima', infoAbout: (title: string) => `Información sobre ${title.toLocaleLowerCase(locale)}` },
  fr: { splits: 'Temps intermédiaires', pace: 'Allure', elev: 'Dén.', speed: 'Vitesse', paceInfo: 'Calculé à partir des points GPS. Le graphique garde les vides des pauses et des mesures pas assez précises.', avgSpeed: 'Vitesse moyenne', avgPace: 'Allure moyenne', movingTime: 'Temps en mouvement', elapsedSpeed: 'Vitesse moyenne totale', elapsedPace: 'Allure moyenne totale', elapsedTime: 'Temps écoulé', fastestRide: 'Intervalle le plus rapide', fastest: 'Intervalle le plus rapide', elevation: 'Altitude', elevationInfo: 'Altitude estimée à partir des données GPS de l’activité. La précision peut varier selon l’appareil et le lieu.', gain: 'Dénivelé positif', loss: 'Dénivelé négatif', minAltitude: 'Altitude minimale', maxAltitude: 'Altitude maximale', infoAbout: (title: string) => `Informations : ${title.toLocaleLowerCase(locale)}` },
  de: { splits: 'Zwischenzeiten', pace: 'Pace', elev: 'Höhe', speed: 'Geschwindigkeit', paceInfo: 'Berechnet aus den GPS-Punkten. Die Grafik lässt Lücken bei Pausen und zu ungenauen Messungen.', avgSpeed: 'Ø Geschwindigkeit', avgPace: 'Ø Pace', movingTime: 'Bewegungszeit', elapsedSpeed: 'Ø Geschwindigkeit gesamt', elapsedPace: 'Ø Pace gesamt', elapsedTime: 'Gesamtzeit', fastestRide: 'Schnellste Zwischenzeit', fastest: 'Schnellste Zwischenzeit', elevation: 'Höhenprofil', elevationInfo: 'Höhe, geschätzt aus den GPS-Daten der Aktivität. Die Genauigkeit kann je nach Gerät und Ort schwanken.', gain: 'Anstieg', loss: 'Abstieg', minAltitude: 'Niedrigste Höhe', maxAltitude: 'Höchste Höhe', infoAbout: (title: string) => `Info zu ${title}` },
  it: { splits: 'Parziali', pace: 'Passo', elev: 'Disl.', speed: 'Velocità', paceInfo: 'Calcolato dai punti GPS. Il grafico mantiene i vuoti delle pause e delle letture non abbastanza precise.', avgSpeed: 'Velocità media', avgPace: 'Passo medio', movingTime: 'Tempo in movimento', elapsedSpeed: 'Velocità media totale', elapsedPace: 'Passo medio totale', elapsedTime: 'Tempo trascorso', fastestRide: 'Parziale più veloce', fastest: 'Parziale più veloce', elevation: 'Altimetria', elevationInfo: 'Altitudine stimata dai dati GPS dell’attività. La precisione può variare in base al dispositivo e al luogo.', gain: 'Dislivello positivo', loss: 'Dislivello negativo', minAltitude: 'Altitudine minima', maxAltitude: 'Altitudine massima', infoAbout: (title: string) => `Informazioni su ${title.toLocaleLowerCase(locale)}` },
});

const PACE_BLUE = '#0866D5';
const ELEVATION_GREY = '#C8C9C6';
const CHART_WIDTH = 360;
const CHART_HEIGHT = 245;
const PLOT = { left: 48, right: 8, top: 12, bottom: 30 };

export function RouteAnalysis({ points, sport, splits, activeMs, elapsedMs, ascentM }: {
  points: TrackPoint[];
  sport: Sport;
  splits: Split[];
  activeMs: number;
  elapsedMs: number;
  ascentM: number;
}) {
  const { scheme } = useAppThemeContext();
  const styles = useAppThemeStyles(baseStyles);
  const chartBlue = scheme === 'dark' ? '#62A7FF' : PACE_BLUE;
  const analysis = useMemo(() => routeAnalysis(points), [points]);
  const paceSeries = useMemo(() => thin(analysis.speed), [analysis.speed]);
  const elevationSeries = useMemo(() => thin(analysis.elevation), [analysis.elevation]);
  if (!paceSeries.length && !elevationSeries.length) return null;

  const distance = points.at(-1)?.distanceM ?? 0;
  const visibleSplits = splits.filter(split => !split.partial || split.distanceM >= 100);
  const avgPace = pace(activeMs, distance);
  const elapsedPace = pace(elapsedMs, distance);
  const splitPaces = visibleSplits.map(split => split.timeMs / Math.max(1, split.distanceM));
  const slowestSplitPace = splitPaces.length ? Math.max(...splitPaces) : 0;
  const fastestSplitPace = splitPaces.length ? Math.min(...splitPaces) : 0;
  const fullSplits = visibleSplits.filter(split => !split.partial);
  const fastest = fullSplits.reduce<Split | null>((best, split) => !best || split.timeMs / split.distanceM < best.timeMs / best.distanceM ? split : best, null);

  return <View style={styles.container}>
    {visibleSplits.length > 0 && <View style={styles.section}>
      <Text accessibilityRole="header" style={styles.sectionTitle}>{s.splits}</Text>
      <View style={styles.splitHeader}>
        <Text style={[styles.tableLabel, styles.kmCol]}>Km</Text>
        <Text style={[styles.tableLabel, styles.paceCol]}>{s.pace}</Text>
        <View style={styles.barCol} />
        <Text style={[styles.tableLabel, styles.elevCol]}>{s.elev}</Text>
      </View>
      {visibleSplits.map((split, index) => {
        const value = pace(split.timeMs, split.distanceM);
        const numericPace = split.distanceM > 0 ? split.timeMs / split.distanceM : 0;
        const variation = slowestSplitPace - fastestSplitPace;
        const width = variation < 0.01 ? 80 : 54 + (slowestSplitPace - numericPace) / variation * 46;
        const delta = splitElevation(points, split, index, splits);
        return <View key={`${split.km}-${index}`} style={styles.splitRow}>
          <Text numberOfLines={1} style={[styles.splitText, styles.kmCol]}>{split.partial ? kilometres(split.distanceM) : split.km}</Text>
          <Text numberOfLines={1} style={[styles.splitText, styles.paceCol]}>{value}</Text>
          <View style={styles.barCol}><View style={[styles.splitBar, { width: `${Math.max(54, Math.min(100, width))}%`, backgroundColor: chartBlue }]} /></View>
          <Text numberOfLines={1} style={[styles.splitText, styles.elevCol]}>{delta === null ? '—' : delta === 0 ? '0' : `${delta > 0 ? '+' : ''}${delta}`}</Text>
        </View>;
      })}
      <View style={styles.separator} />
    </View>}

    {paceSeries.length > 1 && <View style={styles.section}>
      <SectionTitle title={sport === 'ride' ? `${s.speed} (km/h)` : s.pace} onInfo={() => Alert.alert(sport === 'ride' ? s.speed : s.pace, s.paceInfo)} />
      <ActivityChart series={paceSeries} elevation={elevationSeries} distanceM={distance} mode="pace" sport={sport} />
      <View style={styles.statistics}>
        <StatRow label={sport === 'ride' ? s.avgSpeed : s.avgPace} value={avgPace === '—' ? '—' : sport === 'ride' ? averageSpeed(activeMs, distance) : `${avgPace} /km`} />
        <StatRow label={s.movingTime} value={formatDuration(activeMs)} />
        <StatRow label={sport === 'ride' ? s.elapsedSpeed : s.elapsedPace} value={elapsedPace === '—' ? '—' : sport === 'ride' ? averageSpeed(elapsedMs, distance) : `${elapsedPace} /km`} />
        <StatRow label={s.elapsedTime} value={formatDuration(elapsedMs)} />
        {fastest && <StatRow label={sport === 'ride' ? s.fastestRide : s.fastest} value={`${pace(fastest.timeMs, fastest.distanceM)}${sport === 'ride' ? '' : ' /km'}`} />}
      </View>
      <View style={styles.separator} />
    </View>}

    {elevationSeries.length > 1 && <View style={styles.section}>
      <SectionTitle title={s.elevation} onInfo={() => Alert.alert(s.elevation, s.elevationInfo)} />
      <ActivityChart series={elevationSeries} distanceM={distance} mode="elevation" sport={sport} />
      <View style={styles.statistics}>
        <StatRow label={s.gain} value={`${Math.round(ascentM)} m`} />
        <StatRow label={s.loss} value={`${Math.round(analysis.descentM)} m`} />
        <StatRow label={s.minAltitude} value={analysis.minAltitude === null ? '—' : `${Math.round(analysis.minAltitude)} m`} />
        <StatRow label={s.maxAltitude} value={analysis.maxAltitude === null ? '—' : `${Math.round(analysis.maxAltitude)} m`} />
      </View>
    </View>}
  </View>;
}

function SectionTitle({ title, onInfo }: { title: string; onInfo: () => void }) {
  const theme = useAppTheme();
  const styles = useAppThemeStyles(baseStyles);
  return <View style={styles.sectionHeading}>
    <Text accessibilityRole="header" style={styles.sectionTitle}>{title}</Text>
    <Pressable accessibilityRole="button" accessibilityLabel={s.infoAbout(title)} onPress={onInfo} hitSlop={10} style={styles.infoButton}>
      <Ionicons name="information-circle-outline" size={24} color={theme.text} />
    </Pressable>
  </View>;
}

function ActivityChart({ series, elevation = [], distanceM, mode, sport }: { series: Sample[]; elevation?: Sample[]; distanceM: number; mode: 'pace' | 'elevation'; sport: Sport }) {
  const theme = useAppTheme();
  const { scheme } = useAppThemeContext();
  const styles = useAppThemeStyles(baseStyles);
  const chartBlue = scheme === 'dark' ? '#62A7FF' : PACE_BLUE;
  const elevationFill = scheme === 'dark' ? '#29303C' : ELEVATION_GREY;
  const plotWidth = CHART_WIDTH - PLOT.left - PLOT.right;
  const plotHeight = CHART_HEIGHT - PLOT.top - PLOT.bottom;
  const minElevation = Math.min(...series.map(sample => sample.value));
  const maxElevation = Math.max(...series.map(sample => sample.value));
  const elevationPadding = Math.max(2, (maxElevation - minElevation) * 0.14);
  const low = minElevation - elevationPadding;
  const high = maxElevation + elevationPadding;
  const scale = paceScale(mode === 'pace' ? series.map(sample => sample.value) : [], sport === 'ride');
  const xFor = (sample: Sample) => PLOT.left + Math.max(0, Math.min(1, sample.distanceM / Math.max(1, distanceM))) * plotWidth;
  const yFor = (value: number) => PLOT.top + (mode === 'pace' ? scale.position(value) : (high - value) / Math.max(1, high - low)) * plotHeight;
  const filled = mode === 'pace' && elevation.length > 1 ? elevation : series;
  const lowest = Math.min(...elevation.map(sample => sample.value)), highest = Math.max(...elevation.map(sample => sample.value));
  const elevationY = (value: number) => PLOT.top + (1 - (value - lowest) / Math.max(1, highest - lowest)) * plotHeight;
  const backgroundPath = mode === 'pace' && elevation.length > 1
    ? filledArea(filled, xFor, elevationY, CHART_HEIGHT - PLOT.bottom)
    : mode === 'elevation' ? filledArea(filled, xFor, yFor, CHART_HEIGHT - PLOT.bottom) : '';
  const foregroundPath = mode === 'pace' ? filledArea(series, xFor, yFor, CHART_HEIGHT - PLOT.bottom) : '';
  const profileLine = linePath(series, xFor, yFor);
  const elevationTicks = Array.from({ length: 5 }, (_, index) => high - index * (high - low) / 4);
  const ticks = mode === 'pace' ? scale.ticks : elevationTicks;
  // Far apart enough for the labels: at most about seven, however long the route.
  const kmStep = Math.max(1, Math.ceil(distanceM / 6000)) * 1000;
  const kmTicks = Array.from({ length: Math.floor(distanceM / kmStep) + 1 }, (_, index) => index * kmStep);
  const lastWholeKilometre = kmTicks.at(-1) ?? 0;
  if (distanceM - lastWholeKilometre >= kmStep * 0.6) kmTicks.push(distanceM);
  else if (distanceM > lastWholeKilometre && lastWholeKilometre > 0) kmTicks[kmTicks.length - 1] = distanceM;
  else if (distanceM > lastWholeKilometre) kmTicks.push(distanceM);
  return <View style={styles.chartWrap}>
    <Svg width="100%" height={CHART_HEIGHT} viewBox={`0 0 ${CHART_WIDTH} ${CHART_HEIGHT}`}>
      {ticks.map((tick, index) => {
        const y = PLOT.top + index / (ticks.length - 1) * plotHeight;
        const label = mode === 'elevation' ? `${Math.round(tick)} m` : sport === 'ride' ? `${tick}` : `${tick}:00`;
        return <G key={`${tick}-${index}`}>
          <Line x1={PLOT.left} x2={CHART_WIDTH - PLOT.right} y1={y} y2={y} stroke={theme.subtleBorder} strokeWidth={1} />
          <SvgText x={PLOT.left - 7} y={y + 4} textAnchor="end" fill={theme.secondaryText} fontSize={11}>{label}</SvgText>
        </G>;
      })}
      {backgroundPath && <Path d={backgroundPath} fill={elevationFill} fillOpacity={mode === 'pace' ? 0.72 : 0.88} />}
      {foregroundPath && <Path d={foregroundPath} fill={chartBlue} fillOpacity={0.78} />}
      {kmTicks.map((tick, index) => {
        const x = PLOT.left + tick / Math.max(1, distanceM) * plotWidth;
        const label = tick === distanceM && tick % 1000 !== 0 ? `${kilometres(tick)} km` : `${tick / 1000} km`;
        return <G key={`${tick}-${index}`}>
          <Line x1={x} x2={x} y1={PLOT.top} y2={CHART_HEIGHT - PLOT.bottom} stroke={theme.subtleBorder} strokeWidth={1} />
          <Line x1={x} x2={x} y1={CHART_HEIGHT - PLOT.bottom} y2={CHART_HEIGHT - PLOT.bottom + 4} stroke={theme.border} strokeWidth={1} />
          <SvgText x={x} y={CHART_HEIGHT - 5} textAnchor={index === 0 ? 'start' : index === kmTicks.length - 1 ? 'end' : 'middle'} fill={theme.secondaryText} fontSize={10}>{label}</SvgText>
        </G>;
      })}
      {profileLine && <Path d={profileLine} fill="none" stroke={mode === 'pace' ? chartBlue : scheme === 'dark' ? theme.secondaryText : '#969792'} strokeWidth={2.2} strokeLinejoin="round" strokeLinecap="round" />}
    </Svg>
  </View>;
}

function filledArea(series: Sample[], xFor: (sample: Sample) => number, yFor: (value: number) => number, baseline: number) {
  let path = '';
  let segment: number | undefined;
  let firstX = 0, lastX = 0;
  for (let index = 0; index < series.length; index++) {
    const sample = series[index];
    if (segment !== undefined && sample.segment !== segment) path += ` L${lastX.toFixed(1)},${baseline} L${firstX.toFixed(1)},${baseline} Z`;
    const x = xFor(sample), y = yFor(sample.value);
    if (segment === undefined || sample.segment !== segment) { path += ` M${x.toFixed(1)},${baseline} L${x.toFixed(1)},${y.toFixed(1)}`; firstX = x; segment = sample.segment; }
    else path += ` L${x.toFixed(1)},${y.toFixed(1)}`;
    lastX = x;
  }
  if (segment !== undefined) path += ` L${lastX.toFixed(1)},${baseline} L${firstX.toFixed(1)},${baseline} Z`;
  return path;
}

function linePath(series: Sample[], xFor: (sample: Sample) => number, yFor: (value: number) => number) {
  return series.map((sample, index) => `${index === 0 || sample.segment !== series[index - 1].segment ? 'M' : 'L'}${xFor(sample).toFixed(1)},${yFor(sample.value).toFixed(1)}`).join(' ');
}

function splitElevation(points: TrackPoint[], split: Split, index: number, splits: Split[]) {
  const start = splits.slice(0, index).reduce((sum, item) => sum + item.distanceM, 0);
  const end = start + split.distanceM;
  const pointsInLap = points.filter(point => point.distanceM >= start && (point.distanceM <= end || end === points.at(-1)?.distanceM));
  const valid = pointsInLap.filter(point => point.altitude !== null && Number.isFinite(point.altitude) && (point.altitudeAccuracy === null ? point.accuracy === 0 : point.altitudeAccuracy <= 15));
  if (valid.length < 2) return null;
  return Math.round(valid.at(-1)!.altitude! - valid[0].altitude!);
}

function thin(series: Sample[]) {
  if (series.length <= 240) return series;
  const stride = Math.ceil(series.length / 240);
  return series.filter((sample, index) => index % stride === 0 || index === series.length - 1 || sample.segment !== series[index - 1]?.segment || sample.segment !== series[index + 1]?.segment);
}

function averageSpeed(ms: number, distanceM: number) {
  return ms > 0 && distanceM > 0 ? `${(distanceM / ms * 3600).toLocaleString(locale, { maximumFractionDigits: 1 })} km/h` : '—';
}

function formatDuration(ms: number) {
  const totalSeconds = Math.floor(Math.max(0, ms) / 1000);
  const hours = Math.floor(totalSeconds / 3600);
  const minutes = Math.floor(totalSeconds % 3600 / 60);
  const seconds = totalSeconds % 60;
  return hours ? `${hours}:${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}` : `${minutes}:${String(seconds).padStart(2, '0')}`;
}

function StatRow({ label, value }: { label: string; value: string }) {
  const styles = useAppThemeStyles(baseStyles);
  return <View style={styles.statRow}><Text style={styles.statLabel}>{label}</Text><Text style={styles.statValue}>{value}</Text></View>;
}

const baseStyles = StyleSheet.create({
  container: { gap: 0 }, section: { paddingTop: 25, paddingBottom: 20 }, sectionHeading: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 18 }, sectionTitle: { color: theme.text, fontSize: 25, lineHeight: 31, fontWeight: '700', letterSpacing: -0.8 }, infoButton: { width: 34, height: 34, alignItems: 'center', justifyContent: 'center' },
  splitHeader: { flexDirection: 'row', alignItems: 'center', minHeight: 44, borderBottomWidth: 1, borderBottomColor: theme.subtleBorder, marginBottom: 9 }, tableLabel: { color: theme.secondaryText, fontSize: 12 }, splitRow: { minHeight: 37, flexDirection: 'row', alignItems: 'center', gap: 5 }, splitText: { color: theme.text, fontSize: 13, fontVariant: ['tabular-nums'] }, kmCol: { width: 44 }, paceCol: { width: 44 }, barCol: { flex: 1 }, elevCol: { width: 34, textAlign: 'right' }, splitBar: { height: 14, maxWidth: '100%', borderRadius: 5 }, separator: { height: 1, backgroundColor: theme.subtleBorder, marginTop: 22 },
  chartWrap: { width: '100%', marginLeft: -2 }, statistics: { gap: 0, paddingTop: 12 }, statRow: { minHeight: 52, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 14 }, statLabel: { flex: 1, color: theme.secondaryText, fontSize: 14 }, statValue: { color: theme.text, fontSize: 15, fontWeight: '600', fontVariant: ['tabular-nums'] },
});
