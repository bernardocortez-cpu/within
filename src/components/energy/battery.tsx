import Ionicons from '@expo/vector-icons/Ionicons';
import { Text, View, type StyleProp, type TextStyle } from 'react-native';
import Svg, { Circle, ClipPath, Defs, Ellipse, G, Line, LinearGradient, Path, RadialGradient, Rect, Stop } from 'react-native-svg';
import { Tween } from '../tween';
import { energyTone } from './tone';

const W = 236;     // as wide as the ring of the other body screens
const H = 112;     // the glass body
const CAP = 13;    // room for the terminal on the right
const SHADOW = 20; // room under the body for its coloured shadow
const RIM = 6;     // glass thickness
const R = 32;

/** Light, body and shade of the liquid for each level colour. */
const LIQUID: Record<string, [string, string, string]> = {
  '#2FB872': ['#B4F5CE', '#38C47C', '#13804C'],
  '#F2A516': ['#FFE3A1', '#F4A91F', '#B86F05'],
  '#E5484D': ['#FFBBB4', '#EA5358', '#A2262B'],
};

/**
 * The energy level as a glass battery holding liquid: a thick rim that catches the light, the liquid with a rounded front
 * and a few bubbles, faint quarter marks on the empty part and the number inside. Null draws it empty.
 */
export function Battery({ value, dark, text, number, unit }: { value: number | null; dark: boolean; text: string; number: StyleProp<TextStyle>; unit: StyleProp<TextStyle> }) {
  const body = W - CAP;
  const cw = body - RIM * 2, ch = H - RIM * 2, cr = R - RIM;
  const [light, mid, deep] = LIQUID[energyTone(value ?? 0)];

  const draw = (shown: number) => {
    const level = Math.min(100, Math.max(0, shown));
    const full = (cw * level) / 100;
    const front = RIM + full;
    // The front bulges like a liquid surface, less as it reaches either end.
    const bulge = Math.min(10, full * 0.5, (cw - full) * 0.9);
    const liquid = `M${RIM - 2} ${RIM} H${front - bulge} C${front + bulge * 0.35} ${RIM + ch * 0.2} ${front + bulge * 0.35} ${RIM + ch * 0.8} ${front - bulge} ${RIM + ch} H${RIM - 2} Z`;
    return <View style={{ height: H + SHADOW }}>
      <Svg width={W} height={H + SHADOW}>
        <Defs>
          <RadialGradient id="cast" cx="50%" cy="50%" r="50%"><Stop offset="0" stopColor={value == null ? '#000000' : mid} stopOpacity={value == null ? 0.14 : dark ? 0.5 : 0.42} /><Stop offset="1" stopColor={mid} stopOpacity={0} /></RadialGradient>
          <LinearGradient id="rim" x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0" stopColor="#FFFFFF" stopOpacity={dark ? 0.55 : 1} /><Stop offset="0.45" stopColor="#FFFFFF" stopOpacity={dark ? 0.12 : 0.45} />
            <Stop offset="0.8" stopColor="#FFFFFF" stopOpacity={dark ? 0.1 : 0.4} /><Stop offset="1" stopColor="#FFFFFF" stopOpacity={dark ? 0.4 : 0.95} />
          </LinearGradient>
          <LinearGradient id="well" x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0" stopColor="#1E1830" stopOpacity={dark ? 0.6 : 0.2} /><Stop offset="0.3" stopColor="#1E1830" stopOpacity={dark ? 0.35 : 0.05} /><Stop offset="1" stopColor="#1E1830" stopOpacity={dark ? 0.2 : 0.02} />
          </LinearGradient>
          <LinearGradient id="liquid" x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0" stopColor={light} /><Stop offset="0.3" stopColor={mid} /><Stop offset="0.74" stopColor={mid} /><Stop offset="1" stopColor={deep} />
          </LinearGradient>
          <LinearGradient id="depth" x1="0" y1="0" x2="1" y2="0"><Stop offset="0" stopColor={deep} stopOpacity={0.55} /><Stop offset="0.4" stopColor={deep} stopOpacity={0} /><Stop offset="1" stopColor={light} stopOpacity={0.3} /></LinearGradient>
          <LinearGradient id="shine" x1="0" y1="0" x2="0" y2="1"><Stop offset="0" stopColor="#FFFFFF" stopOpacity={dark ? 0.45 : 0.75} /><Stop offset="1" stopColor="#FFFFFF" stopOpacity={0.04} /></LinearGradient>
          <LinearGradient id="metal" x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0" stopColor={dark ? '#8E8AA0' : '#FFFFFF'} /><Stop offset="0.5" stopColor={dark ? '#4A4660' : '#C9C3D2'} /><Stop offset="1" stopColor={dark ? '#736F88' : '#EEEAF3'} />
          </LinearGradient>
          <ClipPath id="cavity"><Rect x={RIM} y={RIM} width={cw} height={ch} rx={cr} /></ClipPath>
        </Defs>

        <Ellipse cx={body / 2} cy={H + 5} rx={body * 0.46} ry={SHADOW - 6} fill="url(#cast)" />
        <Path d={`M${body - 3} ${H / 2 - 21} h7 a7 7 0 0 1 7 7 v28 a7 7 0 0 1 -7 7 h-7 Z`} fill="url(#metal)" />

        <Rect x={0.5} y={0.5} width={body - 1} height={H - 1} rx={R} fill="url(#rim)" />
        <Rect x={0.5} y={0.5} width={body - 1} height={H - 1} rx={R} fill="none" stroke={dark ? 'rgba(255,255,255,0.3)' : 'rgba(42,34,51,0.14)'} />
        <Rect x={RIM} y={RIM} width={cw} height={ch} rx={cr} fill="url(#well)" />

        <G clipPath="url(#cavity)">
          {[25, 50, 75].map(q => <Line key={q} x1={RIM + (cw * q) / 100} x2={RIM + (cw * q) / 100} y1={RIM + 18} y2={RIM + ch - 18} stroke={text} strokeOpacity={0.14} strokeWidth={2} strokeLinecap="round" />)}
          {value != null && full > 0 ? <>
            <Path d={liquid} fill="url(#liquid)" />
            <Path d={liquid} fill="url(#depth)" />
            {/* the lit edge of the surface */}
            <Path d={`M${front - bulge} ${RIM} C${front + bulge * 0.35} ${RIM + ch * 0.2} ${front + bulge * 0.35} ${RIM + ch * 0.8} ${front - bulge} ${RIM + ch}`} fill="none" stroke={light} strokeOpacity={0.9} strokeWidth={2.5} />
            {[[0.12, 0.72, 3], [0.2, 0.52, 1.5], [0.66, 0.8, 2.5], [0.78, 0.6, 1.5], [0.9, 0.76, 3.5], [0.4, 0.86, 2]].map(([x, y, r]) => <Circle key={x} cx={RIM + full * x} cy={RIM + ch * y} r={r} fill="#FFFFFF" opacity={full > 60 ? 0.28 : 0} />)}
          </> : null}
        </G>

        {/* reflections on the glass, over everything inside */}
        <Rect x={RIM + 11} y={RIM + 5} width={cw - 22} height={ch * 0.24} rx={ch * 0.12} fill="url(#shine)" />
        <Line x1={R} x2={body - R} y1={H - RIM - 5} y2={H - RIM - 5} stroke="#FFFFFF" strokeOpacity={dark ? 0.18 : 0.45} strokeWidth={2.5} strokeLinecap="round" />
        <Rect x={RIM} y={RIM} width={cw} height={ch} rx={cr} fill="none" stroke="#1E1830" strokeOpacity={dark ? 0.35 : 0.1} />
      </Svg>
      <View pointerEvents="none" style={{ position: 'absolute', left: 0, top: 0, width: body, height: H, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6 }}>
        <Ionicons name="flash" size={20} color={text} />
        <Text maxFontSizeMultiplier={1} style={[number, { color: text }]}>{value == null ? '--' : Math.round(level)}<Text style={[unit, { color: text }]}>%</Text></Text>
      </View>
    </View>;
  };

  return <View style={{ width: W, height: H + SHADOW }} accessibilityElementsHidden>
    {value == null ? draw(0) : <Tween value={value}>{draw}</Tween>}
  </View>;
}
