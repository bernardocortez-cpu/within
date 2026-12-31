import { Text, View } from 'react-native';
import Svg, { Circle, Line } from 'react-native-svg';
import type { BodyPalette } from '@/components/body/frame';
import type { Phase } from '@/features/cycle/logic';
import { PHASE_COLORS } from './arc';

const SIZE = 244;
const C = SIZE / 2;
const OUTER = 116;
const INNER = 92;

/**
 * The whole cycle as a wheel, day 1 at the top: one capsule per day in the colour of its phase, strong up to the day shown
 * and faint after it, with a white dot on that day. Without records the colours are only an illustration, all faint.
 */
export function CycleWheel({ p, length, day, phaseOfDay, kicker, value, caption, label, face }: {
  p: BodyPalette; length: number; day: number | null; phaseOfDay: (day: number) => Phase | null;
  kicker: string; value: string; caption: string; label: string; face: string;
}) {
  const days = Math.min(45, Math.max(21, length));
  const at = (r: number, i: number) => { const a = ((i + 0.5) / days) * 2 * Math.PI; return { x: C + r * Math.sin(a), y: C - r * Math.cos(a) }; };
  const width = Math.min(11, ((2 * Math.PI * INNER) / days) * 0.62);
  // A late period goes past the last capsule: the dot waits there.
  const today = day != null && day >= 1 ? Math.min(day, days) : null;
  return <View accessible accessibilityLabel={label} style={{ width: SIZE, height: SIZE, alignItems: 'center', justifyContent: 'center' }}>
    <Svg width={SIZE} height={SIZE} style={{ position: 'absolute' }}>
      <Circle cx={C} cy={C} r={INNER - 10} fill={face} />
      {Array.from({ length: days }, (_, i) => {
        const phase = phaseOfDay(i + 1);
        const a = at(INNER, i), b = at(OUTER, i);
        const reached = today != null && i + 1 <= today;
        return <Line key={i} x1={a.x} y1={a.y} x2={b.x} y2={b.y} stroke={phase ? PHASE_COLORS[phase] : p.secondaryText} strokeOpacity={reached ? 1 : phase ? 0.34 : 0.22} strokeWidth={width} strokeLinecap="round" />;
      })}
      {today != null ? (() => { const m = at((INNER + OUTER) / 2, today - 1); return <Circle cx={m.x} cy={m.y} r={width / 2 + 2.5} fill="#FFFFFF" stroke={p.text} strokeWidth={2} />; })() : null}
    </Svg>
    <Text maxFontSizeMultiplier={1.2} style={{ color: p.secondaryText, fontSize: 13, fontWeight: '600', letterSpacing: 1.4, textTransform: 'uppercase' }}>{kicker}</Text>
    <Text maxFontSizeMultiplier={1} style={{ color: p.text, fontSize: 52, lineHeight: 60, fontWeight: '600', letterSpacing: -2, fontVariant: ['tabular-nums'] }}>{value}</Text>
    <Text maxFontSizeMultiplier={1.2} numberOfLines={2} style={{ color: p.text, fontSize: 14, fontWeight: '600', textAlign: 'center', maxWidth: 128 }}>{caption}</Text>
  </View>;
}
