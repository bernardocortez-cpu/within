/**
 * Pointer gauge: the track is painted with its zones and a triangle marks the value. Ported to react-native-svg from
 * LinearGauge (variant "pointer") in joshtwc/react-gauges (MIT). Copyright (c) joshtwc.
 * Licence: https://github.com/joshtwc/react-gauges/blob/main/LICENSE
 */
import { View } from 'react-native';
import Svg, { Path, Rect, Text as SvgText } from 'react-native-svg';

type GaugeZone = { from: number; to: number; color: string };

const LEN = 300;
const THICKNESS = 12;

export function PointerGauge({ value, min = 0, max = 100, zones, color, label, valueText, textColor, mutedColor, ticks = [0, 25, 50, 75, 100] }: {
  value: number; min?: number; max?: number; zones: GaugeZone[]; color: string; label?: string; valueText?: string; textColor: string; mutedColor: string; ticks?: number[];
}) {
  const c0 = 24 + 12 + 4;
  const start = 0;
  const end = LEN;
  const H = c0 + THICKNESS + 28;
  const at = (v: number) => start + ((Math.min(max, Math.max(min, v)) - min) / (max - min)) * (end - start);
  const px = at(value);
  /** Keeps the triangle inside the drawing when the value is at either end. */
  const tip = Math.min(end - 7, Math.max(start + 7, px));
  const scaleAt = c0 + THICKNESS + 3;
  return <View style={{ width: '100%', aspectRatio: LEN / H }}>
    <Svg width="100%" height="100%" viewBox={`0 0 ${LEN} ${H}`}>
      {label ? <SvgText x={start} y={16} fontSize={11} fill={mutedColor}>{label}</SvgText> : null}
      {valueText ? <SvgText x={end} y={16} fontSize={15} fontWeight="700" textAnchor="end" fill={textColor}>{valueText}</SvgText> : null}
      {zones.map((z, i) => <Rect key={i} x={at(z.from)} y={c0} width={at(z.to) - at(z.from)} height={THICKNESS} fill={z.color} />)}
      <Path d={`M ${px} ${c0 - 1} L ${tip - 7} ${c0 - 12} L ${tip + 7} ${c0 - 12} Z`} fill={color} />
      <Path d={`M ${px} ${c0} L ${px} ${c0 + THICKNESS}`} stroke={color} strokeWidth={2} />
      {ticks.map(t => <Path key={t} d={`M ${at(t)} ${scaleAt} L ${at(t)} ${scaleAt + 6}`} stroke={mutedColor} strokeWidth={1} />)}
      {ticks.map(t => <SvgText key={`l${t}`} x={at(t)} y={scaleAt + 19} fontSize={10} fill={mutedColor} textAnchor={t <= min ? 'start' : t >= max ? 'end' : 'middle'}>{t}</SvgText>)}
    </Svg>
  </View>;
}
