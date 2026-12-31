import { useBody } from '../../features/body/data';
import { RingArc } from '../ring-arc';
import { StressDial } from '../body/stress-dial';
import { StressSpark } from '../body/stress-spark';
import { EnergyBar } from '../energy/energy-bar';
import { energyTone } from '../energy/tone';
import Ionicons from '@expo/vector-icons/Ionicons';
import { HealthMonitor, monitorItems } from '../body/health-monitor';
import { useBodyLook } from '../body/frame';
import { Pressable, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import Svg, { Circle } from 'react-native-svg';
import { router } from 'expo-router';
import { appTheme as theme, themes, DARK_CARD, GLASS_CARD, useAppTheme, useAppThemeStyles, softCard, softFinish } from '@/theme/app-theme';
import { Tween } from '@/components/tween';
import { HANDWRITTEN } from '../scribble-scroll';
import { strings } from '@/i18n';

const txt = strings({
  pt: { today: 'Hoje', nutrition: 'Nutrição', openNutrition: 'Abrir Nutrição', water: 'Água', openWater: 'Abrir Nutrição, água', waterGoal: (n: number) => `Água: ${n}% da meta`, seeActivity: 'Ver atividade', activity: 'Atividade', thisMonth: 'Este mês', seeStress: 'Ver stress', stress: 'Stress', new: 'Novo!', sleep: 'Sono', recovery: 'Recuperação', strain: 'Esforço' },
  en: { today: 'Today', nutrition: 'Nutrition', openNutrition: 'Open Nutrition', water: 'Water', openWater: 'Open Nutrition, water', waterGoal: (n: number) => `Water: ${n}% of goal`, seeActivity: 'See activity', activity: 'Activity', thisMonth: 'This month', seeStress: 'See stress', stress: 'Stress', new: 'New!', sleep: 'Sleep', recovery: 'Recovery', strain: 'Strain' },
  es: { today: 'Hoy', nutrition: 'Nutrición', openNutrition: 'Abrir Nutrición', water: 'Agua', openWater: 'Abrir Nutrición, agua', waterGoal: (n: number) => `Agua: ${n}% del objetivo`, seeActivity: 'Ver actividad', activity: 'Actividad', thisMonth: 'Este mes', seeStress: 'Ver estrés', stress: 'Estrés', new: '¡Nuevo!', sleep: 'Sueño', recovery: 'Recuperación', strain: 'Esfuerzo' },
  fr: { today: 'Aujourd’hui', nutrition: 'Nutrition', openNutrition: 'Ouvrir Nutrition', water: 'Eau', openWater: 'Ouvrir Nutrition, eau', waterGoal: (n: number) => `Eau : ${n} % de l’objectif`, seeActivity: 'Voir l’activité', activity: 'Activité', thisMonth: 'Ce mois-ci', seeStress: 'Voir le stress', stress: 'Stress', new: 'Nouveau !', sleep: 'Sommeil', recovery: 'Récupération', strain: 'Effort' },
  de: { today: 'Heute', nutrition: 'Ernährung', openNutrition: 'Ernährung öffnen', water: 'Wasser', openWater: 'Ernährung öffnen, Wasser', waterGoal: (n: number) => `Wasser: ${n} % vom Ziel`, seeActivity: 'Aktivität ansehen', activity: 'Aktivität', thisMonth: 'Diesen Monat', seeStress: 'Stress ansehen', stress: 'Stress', new: 'Neu!', sleep: 'Schlaf', recovery: 'Erholung', strain: 'Belastung' },
  it: { today: 'Oggi', nutrition: 'Nutrizione', openNutrition: 'Apri Nutrizione', water: 'Acqua', openWater: 'Apri Nutrizione, acqua', waterGoal: (n: number) => `Acqua: ${n}% dell’obiettivo`, seeActivity: 'Vedi attività', activity: 'Attività', thisMonth: 'Questo mese', seeStress: 'Vedi stress', stress: 'Stress', new: 'Nuovo!', sleep: 'Sonno', recovery: 'Recupero', strain: 'Sforzo' },
});

// Text inside fixed-size rings and cards stops growing here, so large accessibility sizes do not clip it.
const TILE_TEXT = 1.15;

export const ACTIVITY_COLORS = { distance: '#FF4D6D', time: '#FFB020', energy: '#7B61FF' } as const;
const TAU = Math.PI * 2;

export type Segment = { key: string; label: string; color: string; fraction: number; valueText?: string };

const DOT_COLS = 10;
const DOT_ROWS = 4;
const DOT = 9;

/** A glass card in the light theme, solid in the dark one: the number is the headline, the content below shows progress. */
function TintCard({ title, href, label, ink, value, unit, children }: {
  title: string; href: '/(tabs)/nutrition'; label: string; ink: string; value: string; unit: string; children: React.ReactNode;
}) {
  const s = useAppThemeStyles(baseStyles);
  const appTheme = useAppTheme();
  const glass = appTheme !== themes.dark;
  return <Pressable accessibilityRole="button" accessibilityLabel={label} onPress={() => router.push(href)} style={({ pressed }) => [s.card, s.tinted, glass ? GLASS_CARD : DARK_CARD, pressed && { opacity: 0.75 }]}>
    <View style={s.head}>
      <View style={s.headTitle}><Text maxFontSizeMultiplier={TILE_TEXT} numberOfLines={1} style={[s.title, { color: ink }]}>{title}</Text><Text maxFontSizeMultiplier={TILE_TEXT} style={[s.subtitle, { color: ink, opacity: 0.6 }]}>{txt.today}</Text></View>
      <Text style={{ color: ink, fontSize: 18 }} accessible={false}>→</Text>
    </View>
    <View style={s.tintValue}>
      <Text maxFontSizeMultiplier={TILE_TEXT} numberOfLines={1} style={[s.tintNumber, { color: ink }, value.length > 5 && { fontSize: 30, lineHeight: 34 }]}>{value}</Text>
      <Text maxFontSizeMultiplier={TILE_TEXT} style={[s.tintUnit, { color: ink }]}>{unit}</Text>
    </View>
    {children}
  </Pressable>;
}

/** Nutrition today: calories as the headline and a wide bar per macro, on a soft green card. */
export function HomeNutritionCard({ kcalText, kcalUnit, macros }: { kcalText: string; kcalUnit: string; macros: Segment[] }) {
  const s = useAppThemeStyles(baseStyles);
  const dark = useAppTheme() === themes.dark;
  const ink = dark ? '#F7F9FC' : '#0E3B30';
  return <TintCard title={txt.nutrition} href="/(tabs)/nutrition" label={txt.openNutrition} ink={ink} value={kcalText} unit={kcalUnit}>
    <View style={s.bars}>
      {macros.map(m => <View key={m.key} accessible accessibilityRole="progressbar" accessibilityLabel={`${m.label}: ${Math.round(m.fraction * 100)}%`} accessibilityValue={{ min: 0, max: 100, now: Math.round(m.fraction * 100) }} style={s.barRow}>
        <Text maxFontSizeMultiplier={TILE_TEXT} style={[s.barLetter, { color: ink }]}>{m.label.charAt(0)}</Text>
        <View style={[s.barTrack, dark && { backgroundColor: 'rgba(255,255,255,0.14)' }]}><Tween value={Math.max(0, Math.min(1, m.fraction))}>{f => <View style={{ height: '100%', borderRadius: 4, width: `${f * 100}%`, backgroundColor: m.color }} />}</Tween></View>
        <Text maxFontSizeMultiplier={TILE_TEXT} numberOfLines={1} style={[s.barValue, { color: ink }]}>{m.valueText}</Text>
      </View>)}
    </View>
  </TintCard>;
}

export const WATER_COLOR = '#2F8FE0';

/** Water today: millilitres as the headline and a grid of dots that fills up, on a soft blue card. */
export function HomeWaterCard({ waterText, waterUnit, fraction }: { waterText: string; waterUnit: string; fraction: number }) {
  const s = useAppThemeStyles(baseStyles);
  const dark = useAppTheme() === themes.dark;
  const total = DOT_COLS * DOT_ROWS;
  const filled = Math.round(Math.max(0, Math.min(1, fraction)) * total);
  return <TintCard title={txt.water} href="/(tabs)/nutrition" label={txt.openWater} ink={dark ? '#F7F9FC' : '#0C3550'} value={waterText} unit={waterUnit}>
    <View accessible accessibilityRole="progressbar" accessibilityLabel={txt.waterGoal(Math.round(Math.max(0, Math.min(1, fraction)) * 100))} accessibilityValue={{ min: 0, max: 100, now: Math.round(Math.max(0, Math.min(1, fraction)) * 100) }} style={s.drops}>
      <Tween value={filled}>{shown => Array.from({ length: DOT_ROWS }, (_, row) => <View key={row} style={s.dotRow}>
        {Array.from({ length: DOT_COLS }, (_, col) => <View key={col} style={[s.dot, { backgroundColor: col * DOT_ROWS + row < Math.round(shown) ? WATER_COLOR : dark ? 'rgba(255,255,255,0.14)' : '#E6E9EF' }]} />)}
      </View>)}</Tween>
    </View>
  </TintCard>;
}

export type ActivityRow = { key: string; label: string; color: string; valueText: string; percent: string };
const BIG = 96;

/** Activity this month: the three goals as a list, and the three concentric rings. */
export function HomeActivityCard({ rows, fractions }: { rows: ActivityRow[]; fractions: [number, number, number] }) {
  const t = useAppTheme();
  const s = useAppThemeStyles(baseStyles);
  const sizes = [BIG, BIG - 24, BIG - 48] as const;
  const colors = [ACTIVITY_COLORS.distance, ACTIVITY_COLORS.time, ACTIVITY_COLORS.energy] as const;
  const glass = t !== themes.dark;
  return <Pressable accessibilityRole="button" accessibilityLabel={txt.seeActivity} onPress={() => router.push('/(tabs)/activity')} style={({ pressed }) => [s.card, s.bigCard, glass && GLASS_CARD, pressed && { opacity: 0.75 }]}>
    <View style={s.head}>
      <View style={s.headTitle}><Text maxFontSizeMultiplier={TILE_TEXT} style={s.title}>{txt.activity}</Text><Text maxFontSizeMultiplier={TILE_TEXT} style={s.subtitleInline}>{txt.thisMonth}</Text></View>
      <Text style={{ color: t.secondaryText, fontSize: 18 }} accessible={false}>→</Text>
    </View>
    <View style={s.bigBody}>
      <View style={s.list}>
        {rows.map(row => <View key={row.key} style={s.row}>
          <View style={[s.swatch, { backgroundColor: row.color }]} />
          <Text maxFontSizeMultiplier={TILE_TEXT} numberOfLines={1} style={s.rowLabel}>{row.label}</Text>
          <Text maxFontSizeMultiplier={TILE_TEXT} numberOfLines={1} adjustsFontSizeToFit style={s.rowValue}>{row.valueText}</Text>
          <Text maxFontSizeMultiplier={TILE_TEXT} numberOfLines={1} style={s.rowPercent}>{row.percent}</Text>
        </View>)}
      </View>
      <View style={{ width: BIG, height: BIG }}>
        {sizes.map((size, i) => <View key={size} style={{ position: 'absolute', width: size, height: size, left: (BIG - size) / 2, top: (BIG - size) / 2 }}>
          <Svg width={size} height={size}>
            <Circle cx={size / 2} cy={size / 2} r={(size - 8) / 2} fill="none" stroke={t === themes.dark ? 'rgba(255,255,255,0.16)' : '#E8EAEE'} strokeWidth={8} />
            {fractions[i] > 0 && <Tween value={fractions[i]}>{f => <Circle cx={size / 2} cy={size / 2} r={(size - 8) / 2} fill="none" stroke={colors[i]} strokeWidth={8} strokeLinecap="round" strokeDasharray={`${TAU * ((size - 8) / 2) * f} ${TAU * ((size - 8) / 2)}`} transform={`rotate(-90 ${size / 2} ${size / 2})`} />}</Tween>}
          </Svg>
        </View>)}
      </View>
    </View>
  </Pressable>;
}

/** Stress card: today's chart, and the same dial as the Stress screen (smaller) beside it. Dashes until there is data. */
export function HomeStressCard() {
  const { stressOf } = useBody();
  const t = useAppTheme();
  const s = useAppThemeStyles(baseStyles);
  const today = stressOf(new Date());
  return <HomeBigCard title={txt.stress} subtitle={txt.today} newTag={txt.new} label={txt.seeStress} onPress={() => router.push('/stress')}
    art={<View pointerEvents="none" style={{ position: 'absolute', right: 10, top: 26, bottom: 0, justifyContent: 'center' }}>
      <StressDial compact size={128} value={today ? today.avg : null} text={t.text} secondary={t.secondaryText} face={t === themes.dark ? DARK_CARD.backgroundColor : '#FBFCFE'} />
    </View>}>
    <View style={[s.bigBody, { paddingRight: 128 + 8 }]}>
      <StressSpark day={today ?? null} secondary={t.secondaryText} height={BIG} />
    </View>
  </HomeBigCard>;
}

const energyTxt = strings({
  pt: { title: "Energia", new: "Novo!", today: "Hoje", see: "Ver energia", none: "Sem dados" },
  en: { title: "Energy", new: "New!", today: "Today", see: "See energy", none: "No data" },
  es: { title: "Energía", new: "¡Nuevo!", today: "Hoy", see: "Ver energía", none: "Sin datos" },
  fr: { title: "Énergie", new: "Nouveau !", today: "Aujourd’hui", see: "Voir l’énergie", none: "Aucune donnée" },
  de: { title: "Energie", new: "Neu!", today: "Heute", see: "Energie ansehen", none: "Keine Daten" },
  it: { title: "Energia", new: "Nuovo!", today: "Oggi", see: "Vedi energia", none: "Nessun dato" },
});

/** The frame of the big cards under the rings: title, small subtitle, the handwritten "new" and the arrow, on the same glass. */
export function HomeBigCard({ title, subtitle, newTag, label, onPress, art, shorter = 0, children }: { title: string; subtitle: string; newTag: string; label: string; onPress: () => void; art?: React.ReactNode; shorter?: number; children: React.ReactNode }) {
  const t = useAppTheme();
  const s = useAppThemeStyles(baseStyles);
  const glass = t !== themes.dark;
  return <Pressable accessibilityRole="button" accessibilityLabel={label} onPress={onPress}
    style={({ pressed }) => [s.card, s.bigCard, glass && GLASS_CARD, pressed && { opacity: 0.75 }]}>
    <View style={s.head}>
      <View style={s.headTitle}><View style={s.newRow}><Text maxFontSizeMultiplier={TILE_TEXT} style={[s.title, { flex: 0 }]}>{title}</Text><Text maxFontSizeMultiplier={TILE_TEXT} style={s.newTag}>{newTag}</Text></View><Text maxFontSizeMultiplier={TILE_TEXT} style={s.subtitleInline}>{subtitle}</Text></View>
      <Text style={{ color: t.secondaryText, fontSize: 18 }} accessible={false}>→</Text>
    </View>
    {/* The same room under the title as the Stress card (its chart plus the margin above it), so the cards are one size. */}
    <View style={{ minHeight: BIG + 4 - shorter }}>{children}</View>
    {art}
  </Pressable>;
}

/** Energy card: deliberately small. A title line and, under it, the reserve as a row of ticks. */
export function HomeEnergyCard() {
  const { energyOf } = useBody();
  const t = useAppTheme();
  const s = useAppThemeStyles(baseStyles);
  const glass = t !== themes.dark;
  const today = energyOf(new Date());
  return <Pressable accessibilityRole="button" accessibilityLabel={today ? `${energyTxt.see}, ${today.current}%` : `${energyTxt.see}, ${energyTxt.none}`} onPress={() => router.push('/energy')}
    style={({ pressed }) => [s.card, s.bigCard, { gap: 8, paddingVertical: 12 }, glass && GLASS_CARD, pressed && { opacity: 0.75 }]}>
    <View style={s.head}>
      <View style={s.headTitle}><View style={s.newRow}><Text maxFontSizeMultiplier={TILE_TEXT} style={[s.title, { flex: 0 }]}>{energyTxt.title}</Text><Text maxFontSizeMultiplier={TILE_TEXT} style={s.newTag}>{energyTxt.new}</Text></View></View>
      <Text maxFontSizeMultiplier={TILE_TEXT} style={[s.subtitleInline, { marginTop: 0, marginRight: 8 }]}>{energyTxt.today}</Text>
      <Text style={{ color: t.secondaryText, fontSize: 18 }} accessible={false}>→</Text>
    </View>
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
      <Ionicons name="flash" size={18} color={today ? energyTone(today.current) : t.secondaryText} />
      <EnergyBar value={today?.current ?? null} empty="rgba(128,136,150,0.18)" height={20} />
      <Text maxFontSizeMultiplier={TILE_TEXT} style={{ color: today ? t.text : t.secondaryText, fontSize: 16, fontWeight: '700', width: 62, marginLeft: -10, marginRight: -12, textAlign: 'center', fontVariant: ['tabular-nums'] }}>{today ? `${today.current}%` : '--%'}</Text>
    </View>
  </Pressable>;
}

/** The day's body numbers (breathing, resting heart rate, variability, oxygen, wrist temperature, sleep, steps, calories) each checked against the person's own range. */
export function HomeHealthMonitor() {
  const { dayOf, earlierOf } = useBody();
  const { p } = useBodyLook('stress');
  const theme = useAppTheme();
  const glass = theme !== themes.dark;
  const today = new Date();
  const look = theme === themes.dark ? { ...p, glass: DARK_CARD.backgroundColor, glassBorder: DARK_CARD.borderColor } : p;
  return <HealthMonitor p={look} glass={glass} items={monitorItems(dayOf(today), earlierOf(today))} />;
}

/** Sleep, recovery and effort, each ring inside its own round soft card, label below. */
export function HomeBodyRings() {
  const { recoveryOf, sleepScoreOf, strainOf } = useBody();
  const t = useAppTheme();
  const track = t === themes.dark ? 'rgba(255,255,255,0.16)' : '#E8EAEE';
  // 104 on wide phones; on narrow screens the three rings shrink so they keep a gap between them (screen padding 20 + row padding 4 on each side).
  const { width } = useWindowDimensions();
  const outer = Math.max(84, Math.min(104, Math.floor((width - 48 - 24) / 3)));
  const size = outer - 24;
  const stroke = 9;
  const r = (size - stroke) / 2;
  const today = new Date();
  const rings = [
    { key: 'sleep', label: txt.sleep, value: sleepScoreOf(today), color: '#7C66FF' },
    { key: 'recovery', label: txt.recovery, value: recoveryOf(today)?.score ?? null, color: '#34C77B' },
    { key: 'strain', label: txt.strain, value: strainOf(today)?.score ?? null, color: '#FFB020' },
  ];
  return <View style={{ gap: 12 }}>
  <View style={{ flexDirection: 'row', justifyContent: 'space-between', paddingHorizontal: 4 }}>
    {rings.map(ring => <Pressable key={ring.key} accessibilityRole="button" accessibilityLabel={ring.label} onPress={() => router.push(ring.key === 'sleep' ? '/sleep' : ring.key === 'recovery' ? '/recovery' : '/strain')} style={({ pressed }) => [{ alignItems: 'center', gap: 10 }, pressed && { opacity: 0.75 }]}>
      <View style={{ width: outer, height: outer, borderRadius: outer / 2, alignItems: 'center', justifyContent: 'center', ...(t !== themes.dark ? { borderWidth: 1, ...GLASS_CARD } : softFinish(t, softCard)) }}>
        <Svg width={size} height={size} style={{ position: 'absolute' }}>
          <Circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke={track} strokeWidth={stroke} />
          {ring.value !== null && <RingArc cx={size / 2} cy={size / 2} r={r} stroke={stroke} value={ring.value} color={ring.color} />}
        </Svg>
        {ring.value === null
          ? <View style={{ width: 26, height: 8, borderRadius: 4, backgroundColor: track }} />
          : <Text maxFontSizeMultiplier={TILE_TEXT} style={{ color: t.text, fontSize: 24, fontWeight: '600', letterSpacing: -0.8, fontVariant: ['tabular-nums'] }}>{ring.value}<Text maxFontSizeMultiplier={TILE_TEXT} style={{ fontSize: 14, fontWeight: '500' }}>%</Text></Text>}
      </View>
      <Text maxFontSizeMultiplier={TILE_TEXT} style={{ color: t.secondaryText, fontSize: 13, fontWeight: '500' }}>{ring.label}</Text>
    </Pressable>)}
  </View>
  </View>;
}

const baseStyles = StyleSheet.create({
  tinted: { borderColor: 'rgba(22,50,74,0.07)' },
  card: { flex: 1, backgroundColor: theme.surface, borderRadius: 22, borderWidth: 1, borderColor: 'rgba(22,50,74,0.07)', padding: 12, shadowColor: '#16324A', shadowOpacity: 0.2, shadowRadius: 3, shadowOffset: { width: 0, height: 2 } },
  head: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 0 },
  title: { flex: 1, color: theme.text, fontSize: 15, fontWeight: '600', letterSpacing: -0.3 },
  subtitle: { color: theme.secondaryText, fontSize: 11, marginTop: 1 },
  tintValue: { marginTop: 6 },
  tintNumber: { fontSize: 38, lineHeight: 42, fontWeight: '600', letterSpacing: -1.5, fontVariant: ['tabular-nums'] },
  tintUnit: { fontSize: 11, opacity: 0.65, marginTop: -2 },
  bars: { gap: 4, marginTop: 8 },
  barRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  barValue: { color: '#0E3B30', fontSize: 11, fontWeight: '600', minWidth: 58, textAlign: 'right', fontVariant: ['tabular-nums'] },
  barLetter: { width: 12, fontSize: 12, fontWeight: '700' },
  barTrack: { flex: 1, height: 8, borderRadius: 4, overflow: 'hidden', backgroundColor: '#E6E9EF' },
  drops: { flex: 1, justifyContent: 'space-between', marginTop: 8 },
  dotRow: { flexDirection: 'row', justifyContent: 'space-between' },
  dot: { width: DOT, height: DOT, borderRadius: DOT / 2 },
  bigCard: { flex: 0, alignSelf: 'stretch', gap: 2 },
  headTitle: { flex: 1, minWidth: 0 },
  newRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  newTag: { color: theme.text, fontFamily: HANDWRITTEN, fontSize: 13, lineHeight: 20 },
  subtitleInline: { color: theme.secondaryText, fontSize: 11, marginTop: 1 },
  bigBody: { flexDirection: 'row', alignItems: 'flex-start', gap: 16, marginTop: 4 },
  list: { flex: 1, minWidth: 0, height: BIG, justifyContent: 'space-around' },
  row: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  swatch: { width: 9, height: 9, borderRadius: 5 },
  rowLabel: { flex: 1, color: theme.secondaryText, fontSize: 13 },
  rowValue: { color: theme.text, fontSize: 14, fontWeight: '600', maxWidth: 80, fontVariant: ['tabular-nums'] },
  rowPercent: { color: theme.secondaryText, fontSize: 12, width: 36, textAlign: 'right', fontVariant: ['tabular-nums'] },
});
