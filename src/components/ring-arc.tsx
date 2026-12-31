import { Circle } from 'react-native-svg';
import { Tween } from '@/components/tween';

const TAU = Math.PI * 2;

/** Progress arc in one solid colour, drawn clockwise from the top with round ends. */
export function RingArc({ cx, cy, r, stroke, value, color }: { cx: number; cy: number; r: number; stroke: number; value: number; color: string }) {
  const full = TAU * r;
  const target = Math.min(100, Math.max(0, value));
  return <Tween value={target}>{shown => <Circle cx={cx} cy={cy} r={r} fill="none" stroke={color} strokeWidth={stroke} strokeLinecap="round" strokeDasharray={`${Math.max(0.01, full * (shown / 100))} ${full}`} transform={`rotate(-90 ${cx} ${cy})`} />}</Tween>;
}
