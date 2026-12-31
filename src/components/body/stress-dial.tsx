import { Text, View } from 'react-native';
import Svg, { Line } from 'react-native-svg';
import { Tween } from '../tween';
import { STRESS_LABELS, stressBand } from '../../features/body/stress';
import { strings } from '@/i18n';

const txt = strings({
  pt: { title: 'STRESS', noData: 'Sem dados', noDataSpoken: 'Stress sem dados', spoken: (n: number, level: string) => `Stress ${n} em 100, ${level}` },
  en: { title: 'STRESS', noData: 'No data', noDataSpoken: 'Stress, no data', spoken: (n: number, level: string) => `Stress ${n} out of 100, ${level}` },
  es: { title: 'ESTRÉS', noData: 'Sin datos', noDataSpoken: 'Estrés sin datos', spoken: (n: number, level: string) => `Estrés ${n} de 100, ${level}` },
  fr: { title: 'STRESS', noData: 'Aucune donnée', noDataSpoken: 'Stress, aucune donnée', spoken: (n: number, level: string) => `Stress ${n} sur 100, ${level}` },
  de: { title: 'STRESS', noData: 'Keine Daten', noDataSpoken: 'Stress, keine Daten', spoken: (n: number, level: string) => `Stress ${n} von 100, ${level}` },
  it: { title: 'STRESS', noData: 'Nessun dato', noDataSpoken: 'Stress, nessun dato', spoken: (n: number, level: string) => `Stress ${n} su 100, ${level}` },
});

type Rgb = [number, number, number];
const STOPS: [number, Rgb][] = [[0, [52, 199, 123]], [0.5, [245, 194, 66]], [1, [229, 72, 77]]];

/** Green → yellow → red along the dial, as numbers. */
function rgbAt(f: number): Rgb {
  const hi = STOPS.findIndex(s => s[0] >= f);
  const [f1, c1] = STOPS[Math.max(0, hi - 1)];
  const [f2, c2] = STOPS[hi === -1 ? STOPS.length - 1 : hi];
  const t = f2 === f1 ? 0 : Math.min(1, Math.max(0, (f - f1) / (f2 - f1)));
  return [0, 1, 2].map(i => Math.round(c1[i] + (c2[i] - c1[i]) * t)) as Rgb;
}
const toneAt = (f: number, a = 1) => { const [r, g, b] = rgbAt(f); return `rgba(${r},${g},${b},${a})`; };

const SWEEP = 270;
const BARS = 54;

/**
 * Round dial made of radial bars of uneven height (like a pulse) swept over 270°, open at the bottom, coloured green to red.
 * Bars up to the value are strong and a little taller, the rest are faint. In the middle: the number and its word (low,
 * moderate, high). The glow behind takes the colour of the value. Without a value every bar is faint and it says there is no data.
 */
export function StressDial(props: DialProps) {
  return props.value == null ? <DialFace {...props} v={null} /> : <Tween value={props.value}>{v => <DialFace {...props} v={v} />}</Tween>;
}

type DialProps = { size: number; value: number | null; text: string; secondary: string; face?: string; compact?: boolean };

/** `v` is what is drawn while the dial fills; `value` stays the real number for the word and for screen readers. */
function DialFace({ size, value, v, text, secondary, face, compact = false }: DialProps & { v: number | null }) {
  const k = size / 132;
  const c = size / 2;
  const outer = c - size * 0.05;
  const angle = (f: number) => ((-SWEEP / 2 + f * SWEEP) * Math.PI) / 180;
  const at = (r: number, f: number) => ({ x: c + r * Math.sin(angle(f)), y: c - r * Math.cos(angle(f)) });
  const fraction = v == null ? null : Math.min(1, Math.max(0, v / 100));
  const band = value == null ? null : stressBand(value);
  const wordColor = fraction == null ? secondary : (() => { const [r, g, b] = rgbAt(fraction); return `rgb(${Math.round(r * 0.72)},${Math.round(g * 0.72)},${Math.round(b * 0.72)})`; })();
  const zero = at(outer - 14 * k, 0), hundred = at(outer - 14 * k, 1);
  const labelSize = Math.max(11, size * 0.056);

  return <View accessibilityRole="image" accessibilityLabel={value == null ? txt.noDataSpoken : txt.spoken(Math.round(value), STRESS_LABELS[band!].toLowerCase())}
    style={{ width: size, height: size, borderRadius: size / 2, backgroundColor: compact ? 'transparent' : face, alignItems: 'center', justifyContent: 'center' }}>
    <Svg width={size} height={size} style={{ position: 'absolute' }}>
      {Array.from({ length: BARS }, (_, i) => {
        const f = i / (BARS - 1);
        const on = fraction != null && f <= fraction + 1e-6;
        const h = (8 + 7 * Math.abs(Math.sin(i * 0.9)) + (on ? 3 : 0)) * k;
        const a = at(outer, f), b = at(outer - h, f);
        return <Line key={i} x1={a.x} y1={a.y} x2={b.x} y2={b.y} stroke={toneAt(f)} strokeOpacity={on ? 1 : 0.25} strokeWidth={Math.max(2, 3 * k)} strokeLinecap="round" />;
      })}
    </Svg>
    <View style={{ alignItems: 'center', marginTop: size * 0.02 }}>
      {compact ? null : <Text style={{ color: secondary, fontSize: Math.max(10, size * 0.05), fontWeight: '600', letterSpacing: 1.6 }}>{txt.title}</Text>}
      {value == null
        ? <View style={{ width: size * 0.13, height: Math.max(3, size * 0.024), borderRadius: 3, backgroundColor: secondary, marginVertical: size * 0.05 }} />
        : <Text style={{ color: text, fontSize: size * (compact ? 0.34 : 0.26), lineHeight: size * (compact ? 0.4 : 0.3), fontWeight: '600', letterSpacing: -size * 0.006, fontVariant: ['tabular-nums'] }}>{Math.round(v ?? value)}</Text>}
      {compact && value != null ? null : <Text style={{ color: wordColor, fontSize: compact ? 11 : Math.max(11, size * 0.072), fontWeight: '700', marginTop: size * 0.005 }}>{value == null ? txt.noData : STRESS_LABELS[band!]}</Text>}
    </View>
    {compact ? null : <>
      <Text style={{ position: 'absolute', left: zero.x + 5 * k - labelSize, top: zero.y + size * 0.03, width: labelSize * 2, textAlign: 'center', color: secondary, fontSize: labelSize, fontWeight: '500' }}>0</Text>
      <Text style={{ position: 'absolute', left: hundred.x - 10 * k - labelSize * 1.5 + size * 0.015, top: hundred.y + size * 0.03, width: labelSize * 3, textAlign: 'center', color: secondary, fontSize: labelSize, fontWeight: '500' }}>100</Text>
    </>}
  </View>;
}
