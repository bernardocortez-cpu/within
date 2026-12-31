import { useEffect, useMemo, useRef, useState } from 'react';
import { formatClock } from '@/features/sleep/summary';
import { PanResponder, Text, View } from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';
import Svg, { G, Line, Rect, Text as SvgText } from 'react-native-svg';
import { STRESS_BLOCK_MIN, STRESS_COLORS, STRESS_LABELS, stressTone, type StressDay } from '../../features/body/stress';
import type { BodyPalette } from './frame';
import { strings } from '@/i18n';

const s = strings({
  pt: { stress: 'stress', sleep: 'Sono' },
  en: { stress: 'stress', sleep: 'Sleep' },
  es: { stress: 'estrés', sleep: 'Sueño' },
  fr: { stress: 'stress', sleep: 'Sommeil' },
  de: { stress: 'Stress', sleep: 'Schlaf' },
  it: { stress: 'stress', sleep: 'Sonno' },
});

const H = 230;
const PAD = { top: 14, bottom: 28, left: 4, right: 30 };

/**
 * The day from 00:00 to 24:00 as thin bars, one per half-hour block: the height is the stress (0 to 100) and the colour its level
 * (green low, yellow moderate, red high). Soft guides every 25 and every 6 h, the night as a faint blue band, the legend underneath.
 * Gaps stay empty. A finger on the chart reads one block (the page stops scrolling while it is there, onTouching).
 */
export function StressChart({ p, day, onReadout, onTouching }: { p: BodyPalette; day: StressDay; onReadout?: (text: string | null) => void; onTouching?: (on: boolean) => void }) {
  const [width, setWidth] = useState(0);
  const [touchX, setTouchX] = useState<number | null>(null);
  const box = useRef<View>(null);
  const originX = useRef(0);
  const touching = useRef(onTouching);
  useEffect(() => { touching.current = onTouching; }, [onTouching]);
  const [pan, setPan] = useState<ReturnType<typeof PanResponder.create> | null>(null);
  useEffect(() => setPan(PanResponder.create({
    onStartShouldSetPanResponder: () => true,
    onMoveShouldSetPanResponder: () => true,
    onPanResponderGrant: e => { touching.current?.(true); const px = e.nativeEvent.pageX; box.current?.measureInWindow(x => { originX.current = x; setTouchX(px - x); }); },
    onPanResponderMove: e => setTouchX(e.nativeEvent.pageX - originX.current),
    onPanResponderRelease: () => { setTouchX(null); touching.current?.(false); },
    onPanResponderTerminate: () => { setTouchX(null); touching.current?.(false); },
    onPanResponderTerminationRequest: () => false,
  })), []);

  const plot = { x: PAD.left, y: PAD.top, w: Math.max(1, width - PAD.left - PAD.right), h: H - PAD.top - PAD.bottom };
  const X = (m: number) => plot.x + (m / 1440) * plot.w;
  const Y = (v: number) => plot.y + plot.h * (1 - v / 100);
  const blocks = useMemo(() => day.points.filter(pt => pt.value != null).map(pt => ({ m: pt.m, v: pt.value as number })), [day]);
  const slot = plot.w / (1440 / STRESS_BLOCK_MIN);
  const barW = Math.max(2, Math.min(5, slot * 0.55));

  const active = touchX != null && width > 0 && blocks.length ? blocks.reduce((best, b) => (Math.abs(X(b.m) + slot / 2 - touchX) < Math.abs(X(best.m) + slot / 2 - touchX) ? b : best)) : null;
  const readout = active ? `${formatClock(active.m)} · ${s.stress} ${Math.round(active.v)}` : null;
  useEffect(() => { onReadout?.(readout); }, [readout, onReadout]);

  const asleep = day.asleep ? { from: Math.max(0, day.asleep.from), to: Math.min(1440, day.asleep.to) } : null;
  const hasSleep = !!asleep && asleep.to > asleep.from;
  return <View>
    <View ref={box} {...(pan?.panHandlers ?? {})} onLayout={e => setWidth(e.nativeEvent.layout.width)} style={{ height: H }}>
      {width > 0 ? <Svg width={width} height={H}>
        {hasSleep ? <Rect x={X(asleep!.from)} y={plot.y} width={X(asleep!.to) - X(asleep!.from)} height={plot.h} fill="#7C8CFF" opacity={0.1} rx={6} /> : null}
        {[25, 50, 75, 100].map(v => <Line key={v} x1={plot.x} x2={plot.x + plot.w} y1={Y(v)} y2={Y(v)} stroke={p.text} strokeOpacity={0.08} strokeWidth={1} />)}
        {[6, 12, 18].map(h => <Line key={h} x1={X(h * 60)} x2={X(h * 60)} y1={plot.y} y2={plot.y + plot.h} stroke={p.text} strokeOpacity={0.1} strokeWidth={1} strokeDasharray="3 4" />)}
        {[0, 25, 50, 75, 100].map(v => <SvgText key={v} x={plot.x + plot.w + 6} y={Y(v) + 4} fontSize={11} fill={p.secondaryText}>{v}</SvgText>)}
        {blocks.map(b => {
          const x = X(b.m) + (slot - barW) / 2, y = Y(b.v), h = Math.max(2, plot.y + plot.h - y);
          const on = active === b;
          return <G key={b.m}>
            {on ? <Rect x={x - 3} y={plot.y} width={barW + 6} height={plot.h} fill={p.text} opacity={0.07} rx={3} /> : null}
            <Rect x={x} y={y} width={barW} height={h} rx={barW / 2} fill={stressTone(b.v)} opacity={active && !on ? 0.45 : 1} />
          </G>;
        })}
        <Line x1={plot.x} x2={plot.x + plot.w} y1={plot.y + plot.h} y2={plot.y + plot.h} stroke={p.text} strokeOpacity={0.25} strokeWidth={1} />
        {[0, 6, 12, 18].map(h => <SvgText key={h} x={X(h * 60)} y={H - 8} fontSize={11} fill={p.secondaryText} textAnchor={h === 0 ? 'start' : 'middle'}>{`${String(h).padStart(2, '0')}:00`}</SvgText>)}
      </Svg> : null}
      {hasSleep && width > 0 ? <View pointerEvents="none" style={{ position: 'absolute', left: X(asleep!.from) + 6, top: plot.y + 4, flexDirection: 'row', alignItems: 'center', gap: 4 }}><Ionicons name="moon" size={12} color="#7C8CFF" /><Text style={{ fontSize: 11, fontWeight: '600', color: '#7C8CFF' }}>{s.sleep}</Text></View> : null}
    </View>
    <View style={{ flexDirection: 'row', justifyContent: 'center', gap: 22, marginTop: 6 }}>
      {(['low', 'mid', 'high'] as const).map(b => <View key={b} style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
        <View style={{ width: 9, height: 9, borderRadius: 5, backgroundColor: STRESS_COLORS[b] }} />
        <Text style={{ fontSize: 13, color: p.secondaryText }}>{STRESS_LABELS[b]}</Text>
      </View>)}
    </View>
  </View>;
}

