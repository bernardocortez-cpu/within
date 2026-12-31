import Ionicons from '@expo/vector-icons/Ionicons';
import { useEffect, useRef, useState } from 'react';
import { PanResponder, Text, View } from 'react-native';
import Svg, { G, Line, Rect, Text as SvgText } from 'react-native-svg';
import type { EnergyDay } from '../../features/energy/types';
import { energyTone } from './tone';

const H = 200;
const PAD = { top: 16, bottom: 24, right: 30 };
const NIGHT = '#7C8CFF';

/**
 * The day from 00:00 to 24:00 as one thin bar per half hour, the Within way of drawing a day: height and colour are the
 * level, the night is a faint blue band. A finger reads one half hour (the page stops scrolling meanwhile).
 */
export function EnergyGraph({ day, text, secondary, label, sleepLabel, onRead, onTouching }: {
  day: EnergyDay; text: string; secondary: string; label: string; sleepLabel: string;
  onRead: (at: { minute: number; level: number } | null) => void; onTouching: (on: boolean) => void;
}) {
  const [width, setWidth] = useState(0);
  const [touch, setTouch] = useState<number | null>(null);
  const box = useRef<View>(null);
  const origin = useRef(0);
  const touching = useRef(onTouching);
  useEffect(() => { touching.current = onTouching; }, [onTouching]);
  const [pan, setPan] = useState<ReturnType<typeof PanResponder.create> | null>(null);
  useEffect(() => setPan(PanResponder.create({
    onStartShouldSetPanResponder: () => true,
    onMoveShouldSetPanResponder: () => true,
    onPanResponderGrant: e => { touching.current(true); const x = e.nativeEvent.pageX; box.current?.measureInWindow(left => { origin.current = left; setTouch(x - left); }); },
    onPanResponderMove: e => setTouch(e.nativeEvent.pageX - origin.current),
    onPanResponderRelease: () => { setTouch(null); touching.current(false); },
    onPanResponderTerminate: () => { setTouch(null); touching.current(false); },
    onPanResponderTerminationRequest: () => false,
  })), []);

  const w = Math.max(1, width - PAD.right), h = H - PAD.top - PAD.bottom;
  const X = (m: number) => (Math.min(1440, Math.max(0, m)) / 1440) * w;
  const Y = (v: number) => PAD.top + h * (1 - v / 100);
  const known = day.points.filter(p => p.value != null) as { m: number; value: number; asleep: boolean }[];
  const sleep = day.events.find(e => e.key === 'sleep');
  const slot = w / 48, bar = Math.max(2, Math.min(5, slot * 0.6));
  const active = touch != null && known.length ? known.reduce((best, p) => (Math.abs(X(p.m) + slot / 2 - touch) < Math.abs(X(best.m) + slot / 2 - touch) ? p : best)) : null;
  const minute = active?.m ?? null;
  useEffect(() => {
    const point = minute == null ? null : day.points.find(p => p.m === minute);
    onRead(point?.value == null ? null : { minute: point.m, level: point.value });
  }, [minute, day, onRead]);

  return <View ref={box} {...(pan?.panHandlers ?? {})} accessible accessibilityLabel={label} onLayout={e => setWidth(e.nativeEvent.layout.width)} style={{ height: H }}>
    {width > 0 ? <Svg width={width} height={H}>
      {sleep ? <Rect x={X(sleep.from)} y={PAD.top} width={X(sleep.to) - X(sleep.from)} height={h} fill={NIGHT} opacity={0.1} rx={6} /> : null}
      {[25, 50, 75, 100].map(v => <Line key={v} x1={0} x2={w} y1={Y(v)} y2={Y(v)} stroke={text} strokeOpacity={0.08} />)}
      {[360, 720, 1080].map(m => <Line key={m} x1={X(m)} x2={X(m)} y1={PAD.top} y2={PAD.top + h} stroke={text} strokeOpacity={0.1} strokeDasharray="3 4" />)}
      {[0, 25, 50, 75, 100].map(v => <SvgText key={v} x={w + 6} y={Y(v) + 4} fontSize={11} fill={secondary}>{v}</SvgText>)}
      {known.map(p => {
        const x = X(p.m) + (slot - bar) / 2, on = active === p;
        return <G key={p.m}>
          {on ? <Rect x={x - 3} y={PAD.top} width={bar + 6} height={h} fill={text} opacity={0.07} rx={3} /> : null}
          <Rect x={x} y={Y(p.value)} width={bar} height={Math.max(2, PAD.top + h - Y(p.value))} rx={bar / 2} fill={energyTone(p.value)} opacity={active && !on ? 0.45 : 1} />
        </G>;
      })}
      <Line x1={0} x2={w} y1={PAD.top + h} y2={PAD.top + h} stroke={text} strokeOpacity={0.25} />
      {[0, 360, 720, 1080].map(m => <SvgText key={m} x={X(m)} y={H - 7} fontSize={11} fill={secondary} textAnchor={m ? 'middle' : 'start'}>{`${String(m / 60).padStart(2, '0')}:00`}</SvgText>)}
    </Svg> : null}
    {sleep && width > 0 ? <View pointerEvents="none" style={{ position: 'absolute', left: X(sleep.from) + 6, top: PAD.top + 4, flexDirection: 'row', alignItems: 'center', gap: 4 }}><Ionicons name="moon" size={12} color={NIGHT} /><Text style={{ fontSize: 11, fontWeight: '600', color: NIGHT }}>{sleepLabel}</Text></View> : null}
  </View>;
}
