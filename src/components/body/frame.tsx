import { type ReactNode, useMemo, useState } from 'react';
import { Image, type ImageSourcePropType, Pressable, RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';
import { LinearGradient as Fade } from 'expo-linear-gradient';
import { goBack } from '@/lib/go-back';
import { StatusBar } from 'expo-status-bar';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Ionicons from '@expo/vector-icons/Ionicons';
import Svg, { Circle, Line } from 'react-native-svg';
import { RingArc } from '../ring-arc';
import { useAppThemeContext } from '@/theme/app-theme';
import { useHealth } from '@/features/health/context';
import { Tween } from '@/components/tween';
import { locale, strings } from '@/i18n';
import { BodyCalendar, sameDay } from './calendar';
import { common } from './common.strings';

const s2 = strings({
  pt: { noDataFor: (label: string) => `Sem dados de ${label.toLowerCase()}`, weekAverage: (n: number) => `Média da semana: ${n}%` },
  en: { noDataFor: (label: string) => `No ${label.toLowerCase()} data`, weekAverage: (n: number) => `Week average: ${n}%` },
  es: { noDataFor: (label: string) => `Sin datos de ${label.toLowerCase()}`, weekAverage: (n: number) => `Media de la semana: ${n}%` },
  fr: { noDataFor: (label: string) => `Aucune donnée : ${label.toLowerCase()}`, weekAverage: (n: number) => `Moyenne de la semaine : ${n} %` },
  de: { noDataFor: (label: string) => `Keine Daten: ${label}`, weekAverage: (n: number) => `Wochenschnitt: ${n} %` },
  it: { noDataFor: (label: string) => `Nessun dato: ${label.toLowerCase()}`, weekAverage: (n: number) => `Media della settimana: ${n}%` },
});

/** Colours of one detail screen (recovery, strain…). Each screen has its own photo and palette, but the same layout. */
export type BodyPalette = {
  light: boolean;
  root: string;
  text: string;
  secondaryText: string;
  border: string;
  subtle: string;
  glass: string;
  glassBorder: string;
  accent: string;
  /** Photo fade, from transparent to the root colour, as "r,g,b". */
  fade: string;
  sheet: string;
  ringTrack: string;
  /** The rings of the calendar, when they are not in the accent colour. */
  dayRing?: string;
};

const PALETTE_RECOVERY: BodyPalette = {
  light: true, root: '#E7EEF3', text: '#10283A', secondaryText: 'rgba(16,40,58,0.62)', border: 'rgba(16,40,58,0.14)', subtle: 'rgba(16,40,58,0.10)',
  glass: 'rgba(255,255,255,0.62)', glassBorder: 'rgba(255,255,255,0.85)', accent: '#2FB872', fade: '231,238,243', sheet: '#F4F8FA', ringTrack: 'rgba(16,40,58,0.10)',
};
const PALETTE_STRAIN: BodyPalette = {
  light: true, root: '#FBEEE0', text: '#3A2012', secondaryText: 'rgba(58,32,18,0.62)', border: 'rgba(58,32,18,0.14)', subtle: 'rgba(58,32,18,0.10)',
  glass: 'rgba(255,255,255,0.6)', glassBorder: 'rgba(255,255,255,0.85)', accent: '#F26B1D', fade: '251,238,224', sheet: '#FFF8F1', ringTrack: 'rgba(58,32,18,0.10)',
};

const PALETTE_RECOVERY_DARK: BodyPalette = {
  light: false, root: '#0B1620', text: '#EAF2F7', secondaryText: 'rgba(234,242,247,0.62)', border: 'rgba(255,255,255,0.12)', subtle: 'rgba(255,255,255,0.10)',
  glass: 'rgba(255,255,255,0.07)', glassBorder: 'rgba(255,255,255,0.13)', accent: '#34C77B', fade: '11,22,32', sheet: '#14212D', ringTrack: 'rgba(255,255,255,0.10)',
};
const PALETTE_STRAIN_DARK: BodyPalette = {
  light: false, root: '#150F10', text: '#FBEEE4', secondaryText: 'rgba(251,238,228,0.62)', border: 'rgba(255,255,255,0.12)', subtle: 'rgba(255,255,255,0.10)',
  glass: 'rgba(255,255,255,0.07)', glassBorder: 'rgba(255,255,255,0.13)', accent: '#FFB020', fade: '21,15,16', sheet: '#221719', ringTrack: 'rgba(255,255,255,0.10)',
};

const PALETTE_STRESS: BodyPalette = {
  light: true, root: '#E9EDF7', text: '#1B2340', secondaryText: 'rgba(27,35,64,0.62)', border: 'rgba(27,35,64,0.14)', subtle: 'rgba(27,35,64,0.10)',
  glass: 'rgba(255,255,255,0.62)', glassBorder: 'rgba(255,255,255,0.85)', accent: '#5B6EE1', fade: '233,237,247', sheet: '#F4F6FC', ringTrack: 'rgba(27,35,64,0.10)',
};
const PALETTE_STRESS_DARK: BodyPalette = {
  light: false, root: '#0E1220', text: '#E8ECFA', secondaryText: 'rgba(232,236,250,0.62)', border: 'rgba(255,255,255,0.12)', subtle: 'rgba(255,255,255,0.10)',
  glass: 'rgba(255,255,255,0.07)', glassBorder: 'rgba(255,255,255,0.13)', accent: '#8C9CFF', fade: '14,18,32', sheet: '#171C2F', ringTrack: 'rgba(255,255,255,0.10)',
};

/** Palette and photo of a body screen for the active appearance. */
export function useBodyLook(kind: 'recovery' | 'strain' | 'stress') {
  const { scheme } = useAppThemeContext();
  const dark = scheme === 'dark';
  if (kind === 'stress') return { p: dark ? PALETTE_STRESS_DARK : PALETTE_STRESS, image: dark ? require('../../../assets/images/stress-calm-dark.jpg') : require('../../../assets/images/stress-calm.jpg') };
  if (kind === 'recovery') return { p: dark ? PALETTE_RECOVERY_DARK : PALETTE_RECOVERY, image: dark ? require('../../../assets/images/recovery-fog-dark.jpg') : require('../../../assets/images/recovery-fog.jpg') };
  return { p: dark ? PALETTE_STRAIN_DARK : PALETTE_STRAIN, image: dark ? require('../../../assets/images/strain-sunrise-dark.jpg') : require('../../../assets/images/strain-sunrise.jpg') };
}

/** Ring colours, the same as the three rings on the home tab. */
export const RING_COLORS = { sleep: '#7C66FF', recovery: '#34C77B', strain: '#FFB020' } as const;

export function makeBodyStyles(p: BodyPalette) {
  return StyleSheet.create({
    root: { flex: 1, backgroundColor: p.root },
    sky: { position: 'absolute', top: 0, left: 0, right: 0, aspectRatio: 390 / 440, overflow: 'hidden' },
    skyImage: { width: '100%', height: '100%' },
    // A short hero puts the cards higher, so the photo and its fade move up to end before them.
    skyLifted: { top: -100 },
    topBar: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
    back: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center', backgroundColor: p.glass, borderWidth: 1, borderColor: p.glassBorder },
    title: { color: p.text, fontSize: 30, fontWeight: '600', letterSpacing: -1, textAlign: 'center' },
    dateRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, marginTop: -12 },
    dateText: { color: p.secondaryText, fontSize: 15, fontWeight: '500' },
    ringWrap: { alignItems: 'center', paddingVertical: 8 },
    disc: { alignItems: 'center', justifyContent: 'center', backgroundColor: p.glass, borderWidth: 1, borderColor: p.glassBorder },
    scoreValue: { color: p.text, fontSize: 52, fontWeight: '600', letterSpacing: -2, fontVariant: ['tabular-nums'] },
    scoreUnit: { fontSize: 24, fontWeight: '500' },
    scoreLabel: { color: p.secondaryText, fontSize: 14, fontWeight: '500', marginTop: -2 },
    pair: { flexDirection: 'row', gap: 12 },
    stat: { flex: 1, padding: 14, gap: 10 },
    statHead: { flexDirection: 'row', alignItems: 'center', gap: 6 },
    statLabel: { color: p.secondaryText, fontSize: 13, fontWeight: '500' },
    statValue: { color: p.text, fontSize: 24, fontWeight: '600', letterSpacing: -0.8, fontVariant: ['tabular-nums'] },
    unit: { color: p.secondaryText, fontSize: 13, fontWeight: '500', letterSpacing: 0 },
    hint: { fontSize: 12, fontWeight: '500', color: p.secondaryText },
    softCard: { backgroundColor: p.glass, borderWidth: 1, borderColor: p.glassBorder, borderRadius: 22 },
    card: { padding: 16, gap: 12 },
    cardHead: { flexDirection: 'row', alignItems: 'center', gap: 8 },
    cardKicker: { fontSize: 15, fontWeight: '600', letterSpacing: -0.3 },
    cardTitle: { color: p.text, fontSize: 18, fontWeight: '600', letterSpacing: -0.5, lineHeight: 24 },
    body: { color: p.secondaryText, fontSize: 15, lineHeight: 22 },
    rule: { height: StyleSheet.hairlineWidth, backgroundColor: p.border },
    small: { color: p.secondaryText, fontSize: 12, fontWeight: '500' },
    bigTime: { color: p.text, fontSize: 34, fontWeight: '600', letterSpacing: -1.2, fontVariant: ['tabular-nums'], marginTop: 2 },
    bigUnit: { color: p.secondaryText, fontSize: 16, fontWeight: '500', letterSpacing: 0 },
    avgLine: { position: 'absolute', left: 0, right: 0, height: 3, borderRadius: 2 },
    weekRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 8 },
    weekBars: { flex: 1, flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'space-between', height: 130 },
    weekCol: { alignItems: 'center', gap: 6, flex: 1 },
    weekBar: { width: 14, borderRadius: 4 },
    between: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
    track: { height: 8, borderRadius: 4, backgroundColor: p.subtle, overflow: 'hidden' },
    fill: { height: 8, borderRadius: 4 },
    rowLabel: { flex: 1, color: p.text, fontSize: 14, fontWeight: '500' },
    rowValue: { color: p.text, fontSize: 14, fontWeight: '600', fontVariant: ['tabular-nums'] },
    metrics: { flexDirection: 'row', flexWrap: 'wrap', gap: 12 },
    metric: { width: '48%', flexGrow: 1, padding: 14, gap: 8 },
  });
}

/** The big ring in the middle of the screen: an arc only when there is a value, a short dash when there is none. */
function BodyRing({ p, value, color, label }: { p: BodyPalette; value: number | null; color: string; label: string }) {
  const s = useMemo(() => makeBodyStyles(p), [p]);
  const outer = 236, size = 196, stroke = 22;
  const r = (size - stroke) / 2;
  return <View style={[s.disc, { width: outer, height: outer, borderRadius: outer / 2 }]}>
    <Svg width={size} height={size} style={{ position: 'absolute' }}>
      <Circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke={p.ringTrack} strokeWidth={stroke} />
      {value != null && value > 0 ? <RingArc cx={size / 2} cy={size / 2} r={r} stroke={stroke} value={value} color={color} /> : null}
    </Svg>
    {value == null
      ? <View accessible accessibilityLabel={s2.noDataFor(label)} style={{ width: 64, height: 20, borderRadius: 10, backgroundColor: p.ringTrack }} />
      : <>
        <Text style={s.scoreValue}>{value}<Text style={s.scoreUnit}>%</Text></Text>
        <Text style={s.scoreLabel}>{label}</Text>
      </>}
  </View>;
}

/** Photo header, back button, title, date picker and the ring; the cards of each screen go inside as children. */
export function BodyFrame({ p, title, image, ringValue, ringColor, ringLabel, hero, scrollEnabled = true, picked, onPick, scoreFor, dayColor, imageLift = false, children }: {
  dayColor?: (v: number) => string;
  p: BodyPalette; title: string; image: ImageSourcePropType; ringValue: number | null; ringColor: string; ringLabel: string;
  /** Replaces the ring (the Stress screen puts its dial here). */
  hero?: ReactNode; scrollEnabled?: boolean;
  /** Moves the photo up, for screens whose cards start higher than under a ring. */
  imageLift?: boolean;
  picked: Date; onPick: (d: Date) => void; scoreFor: (d: Date) => number | null; children: ReactNode;
}) {
  const s = useMemo(() => makeBodyStyles(p), [p]);
  const insets = useSafeAreaInsets();
  const [calOpen, setCalOpen] = useState(false);
  const health = useHealth();
  const [pulling, setPulling] = useState(false);
  const label = (sameDay(picked, new Date()) ? common.today : '') + picked.toLocaleDateString(locale, { day: 'numeric', month: 'long' });
  return <View style={s.root}>
    <StatusBar style={p.light ? 'dark' : 'light'} />
    <ScrollView scrollEnabled={scrollEnabled} refreshControl={<RefreshControl refreshing={pulling} onRefresh={() => { setPulling(true); void health.refresh({ full: true }).finally(() => setPulling(false)); }} tintColor={p.secondaryText} />} contentContainerStyle={{ paddingTop: insets.top + 10, paddingHorizontal: 16, paddingBottom: insets.bottom + 36, gap: 14 }} showsVerticalScrollIndicator={false}>
      <View style={[s.sky, imageLift && s.skyLifted]} pointerEvents="none">
        <Image source={image} resizeMode="cover" style={s.skyImage} />
        <Fade colors={[`rgba(${p.fade},0)`, `rgba(${p.fade},0.6)`, `rgb(${p.fade})`]} locations={[0.3, 0.75, 1]} style={StyleSheet.absoluteFill} />
      </View>
      <View style={s.topBar}>
        <Pressable accessibilityRole="button" accessibilityLabel={common.back} hitSlop={8} onPress={() => goBack()} style={s.back}><Ionicons name="chevron-back" size={22} color={p.text} /></Pressable>
        <Text accessibilityRole="header" style={s.title}>{title}</Text>
        <View style={{ width: 44, height: 44 }} pointerEvents="none" />
      </View>
      <Pressable accessibilityRole="button" accessibilityLabel={common.chooseDate} hitSlop={10} onPress={() => setCalOpen(true)} style={s.dateRow}><Text style={s.dateText}>{label}</Text><Ionicons name="chevron-down" size={16} color={p.secondaryText} /></Pressable>
      <BodyCalendar p={p} visible={calOpen} selected={picked} onSelect={onPick} onClose={() => setCalOpen(false)} scoreFor={scoreFor} dayColor={dayColor} />
      <View style={s.ringWrap}>{hero ?? <BodyRing p={p} value={ringValue} color={ringColor} label={ringLabel} />}</View>
      {children}
    </ScrollView>
  </View>;
}

/** Small metric card: icon + label, then the value (or "--"), then an optional hint line. */
export function MetricCard({ p, icon, color, label, value, unit, hint, hintColor }: { p: BodyPalette; icon: keyof typeof Ionicons.glyphMap; color: string; label: string; value: string | null; unit?: string; hint?: string | null; hintColor?: string }) {
  const s = useMemo(() => makeBodyStyles(p), [p]);
  return <View style={[s.metric, s.softCard]}>
    <View style={s.statHead}><Ionicons name={icon} size={15} color={color} /><Text style={s.statLabel}>{label}</Text></View>
    <Text style={s.statValue}>{value ?? '--'}{value != null && unit ? <Text style={s.unit}> {unit}</Text> : null}</Text>
    {hint ? <Text style={[s.hint, hintColor ? { color: hintColor } : null]}>{hint}</Text> : null}
  </View>;
}

const BAR_H = 120;
/** Seven-day bar chart: value above each bar, a track behind it, the last day (the one on screen) in full colour, and the average as a dashed line with its label. */
export function WeekBars({ p, bars, average, color, unit = '' }: { p: BodyPalette; bars: { initial: string; ratio: number | null; color: string | null }[]; average: number | null; color: string; unit?: string }) {
  const top = 22;
  const lineY = average == null ? null : top + BAR_H * (1 - average / 100);
  return <View>
    <View style={{ flexDirection: 'row', gap: 8 }}>
      {bars.map((b, i) => {
        const last = i === bars.length - 1;
        const has = b.ratio != null;
        return <View key={i} style={{ flex: 1, alignItems: 'center' }}>
          <Text style={{ height: 16, color: last ? p.text : p.secondaryText, fontSize: 12, fontWeight: last ? '700' : '500', fontVariant: ['tabular-nums'], marginBottom: 6 }}>{has ? `${Math.round((b.ratio as number) * 100)}${unit}` : ''}</Text>
          <View style={{ width: '100%', maxWidth: 34, height: BAR_H, borderRadius: 12, backgroundColor: p.subtle, justifyContent: 'flex-end', overflow: 'hidden' }}>
            {has ? <Tween value={b.ratio as number}>{shown => <View style={{ height: Math.max(8, BAR_H * shown), borderRadius: 12, backgroundColor: b.color ?? color, opacity: last ? 1 : 0.55 }} />}</Tween> : null}
          </View>
          <Text style={{ marginTop: 8, color: last ? p.text : p.secondaryText, fontSize: 12, fontWeight: last ? '700' : '500' }}>{b.initial}</Text>
        </View>;
      })}
    </View>
    {lineY == null ? null : <>
      <Svg pointerEvents="none" width="100%" height={2} style={{ position: 'absolute', left: 0, top: lineY - 1 }}>
        <Line x1="0" y1="1" x2="100%" y2="1" stroke={p.text} strokeOpacity={0.45} strokeWidth={1.5} strokeDasharray="5 5" />
      </Svg>
    </>}
    {average == null ? null : <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 12 }}>
      <Svg width={22} height={2}><Line x1="0" y1="1" x2="22" y2="1" stroke={p.text} strokeOpacity={0.45} strokeWidth={1.5} strokeDasharray="5 4" /></Svg>
      <Text style={{ color: p.secondaryText, fontSize: 12, fontWeight: '500' }}>{s2.weekAverage(average)}</Text>
    </View>}
  </View>;
}
