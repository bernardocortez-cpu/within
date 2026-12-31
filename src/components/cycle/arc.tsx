import Svg, { Circle, Line, Path } from 'react-native-svg';
import type { Phase } from '@/features/cycle/logic';

export const PHASE_COLORS: Record<Phase, string> = { menstrual: '#F16F86', follicular: '#4C9BE8', ovulation: '#7C66FF', luteal: '#F5B247' };

export const ARC_WIDTH = 172;
const ARC_HEIGHT = 168;
const SHOWN = 7;
const STEP = 90 / SHOWN;

/**
 * A slice of the cycle as a quarter wheel around the top right corner: one capsule per day with its dot, and the thick arc
 * in the colour of each day's phase, strong up to today, with today marked.
 */
export function CycleArc({ first, today, phaseOfDay, capsule, idle }: { first: number; today: number | null; phaseOfDay: (day: number) => Phase | null; capsule: string; idle: string }) {
  const cx = ARC_WIDTH + 4, cy = -4;
  // 0 degrees points left, 90 points down.
  const at = (r: number, deg: number) => { const a = (deg * Math.PI) / 180; return { x: cx - r * Math.cos(a), y: cy + r * Math.sin(a) }; };
  const segment = (r: number, from: number, to: number) => { const a = at(r, from), b = at(r, to); return `M${a.x} ${a.y} A${r} ${r} 0 0 0 ${b.x} ${b.y}`; };
  const days = Array.from({ length: SHOWN }, (_, i) => first + i);
  const marker = today != null && today >= first && today < first + SHOWN ? at(94, (today - first + 0.5) * STEP) : null;
  return <Svg width={ARC_WIDTH} height={ARC_HEIGHT}>
    {days.map((day, i) => {
      const phase = phaseOfDay(day), deg = (i + 0.5) * STEP;
      const inner = at(120, deg), outer = at(142, deg);
      const solid = phase === 'menstrual' || phase === 'ovulation';
      return [
        <Line key={`c${day}`} x1={inner.x} y1={inner.y} x2={outer.x} y2={outer.y} stroke={capsule} strokeWidth={19} strokeLinecap="round" />,
        <Circle key={`d${day}`} cx={inner.x} cy={inner.y} r={6.5} fill={phase && solid ? PHASE_COLORS[phase] : idle} />,
        <Path key={`a${day}`} d={segment(94, i * STEP, (i + 1) * STEP + 0.4)} stroke={phase ? PHASE_COLORS[phase] : idle} strokeOpacity={phase && today != null && day > today ? 0.3 : 1} strokeWidth={17} fill="none" />,
      ];
    })}
    {marker ? <Circle cx={marker.x} cy={marker.y} r={5} fill="#FFFFFF" /> : null}
  </Svg>;
}
