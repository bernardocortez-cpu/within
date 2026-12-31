/*
 * React Native port of react-hypnogram (https://github.com/CrazyBucket/react-hypnogram), MIT License.
 * Copyright (c) 2026 react-hypnogram contributors. The geometry and paint code in src/features/sleep/hypnogram/ is
 * taken from upstream unchanged (see the licence header there); this file only re-implements its layout and SVG
 * rendering with react-native-svg.
 */
import { useEffect, useMemo, useRef, useState } from 'react';
import { PanResponder, type PanResponderInstance, View } from 'react-native';
import Svg, { ClipPath, Defs, G, Line, LinearGradient, Path, Rect as SvgRect, Stop, Text as SvgText } from 'react-native-svg';
import { connectBars, roundedBarsPath, roundedUnionPath } from '../features/sleep/hypnogram/geometry';
import { buildStageStops } from '../features/sleep/hypnogram/paint';
import { formatClock, formatDuration } from '../features/sleep/summary';
import type { Rect, Stage } from '../features/sleep/hypnogram/types';
import { stageNames } from './body/sleep-stages.strings';

type Id = 'awake' | 'rem' | 'light' | 'deep';
/** The app's own stage colours. */
const STAGES: readonly Stage<Id>[] = [
  { id: 'awake', label: stageNames.awake, color: '#FFB020', fill: { type: 'linear', stops: [{ offset: 0, color: '#FFC24D' }, { offset: 1, color: '#F29E0A' }] } },
  { id: 'rem', label: stageNames.rem, color: '#FF7A90', fill: { type: 'linear', stops: [{ offset: 0, color: '#FF8FA2' }, { offset: 1, color: '#F2637C' }] } },
  { id: 'light', label: stageNames.light, color: '#9B8CFF', fill: { type: 'linear', stops: [{ offset: 0, color: '#AB9EFF' }, { offset: 1, color: '#8878F2' }] } },
  { id: 'deep', label: stageNames.deep, color: '#5B47E0', fill: { type: 'linear', stops: [{ offset: 0, color: '#6F5CF0' }, { offset: 1, color: '#4A37CC' }] } },
];

const LABEL_COLOR = 'rgba(255,255,255,0.6)';
const STAGE_HEIGHT = 36, BAR_THICKNESS = 24, RADIUS = 7, CONNECTOR_WIDTH = 3;

export function HypnogramNative({ segments, ticks, startClock, onReadout, onTouching }: {
  segments: { stage: Id; minutes: number }[];
  /** Whole-hour marks along the night, `at` in 0..1. */
  ticks: { at: number; label: string }[];
  /** Clock time (minutes after 00:00) of the first segment; enables the touch read-out. */
  startClock?: number;
  /** Called with the touch read-out text (or null when the finger lifts) so the host can show it where it likes. */
  onReadout?: (text: string | null) => void;
  /** True while a finger is on the chart, so the page can stop scrolling under it. */
  onTouching?: (touching: boolean) => void;
}) {
  const [width, setWidth] = useState(0);
  const [touchX, setTouchX] = useState<number | null>(null);
  // locationX is relative to whichever child is under the finger and jumps while dragging, so use page coordinates
  // against the chart's own window offset instead.
  const box = useRef<View>(null);
  const onTouchingRef = useRef(onTouching);
  useEffect(() => { onTouchingRef.current = onTouching; }, [onTouching]);
  const originX = useRef(0);
  const [pan, setPan] = useState<PanResponderInstance | null>(null);
  useEffect(() => setPan(PanResponder.create({
    onStartShouldSetPanResponder: () => true,
    onMoveShouldSetPanResponder: () => true,
    onPanResponderGrant: e => { onTouchingRef.current?.(true); const pageX = e.nativeEvent.pageX; box.current?.measureInWindow(x => { originX.current = x; setTouchX(pageX - originX.current); }); },
    onPanResponderMove: e => setTouchX(e.nativeEvent.pageX - originX.current),
    onPanResponderRelease: () => { setTouchX(null); onTouchingRef.current?.(false); },
    onPanResponderTerminate: () => { setTouchX(null); onTouchingRef.current?.(false); },
    // The chart keeps the gesture once it has it: the page must not slide while the finger reads the night.
    onPanResponderTerminationRequest: () => false,
  })), []);
  const layout = useMemo(() => {
    const segs = segments.filter(s => s.minutes > 0);
    const total = segs.reduce((a, s) => a + s.minutes, 0);
    if (width <= 0 || total <= 0) return null;
    const padTop = 8, padBottom = 28;
    const plot: Rect = { x: 0, y: padTop, width: Math.max(1, width), height: STAGES.length * STAGE_HEIGHT };
    const rowOf = new Map(STAGES.map((s, i) => [s.id, i] as const));
    const rows = STAGES.map((stage, i) => ({ stage, cy: plot.y + i * STAGE_HEIGHT + STAGE_HEIGHT / 2 }));
    let start = 0;
    const bars = segs.map(s => {
      const from = start;
      const x0 = plot.x + (start / total) * plot.width;
      start += s.minutes;
      const x1 = plot.x + (start / total) * plot.width;
      const row = rowOf.get(s.stage) ?? 0;
      return { row, stage: s.stage, from, to: start, rect: { x: x0, y: rows[row]!.cy - BAR_THICKNESS / 2, width: Math.max(0, x1 - x0), height: BAR_THICKNESS } };
    });
    const pairs: [number, number][] = [];
    bars.forEach((bar, i) => { const next = bars[i + 1]; if (next && Math.abs(bar.row - next.row) >= 1) pairs.push([i, i + 1]); });
    const rects = bars.map(b => b.rect);
    const outline = pairs.length ? roundedUnionPath(connectBars(rects, pairs, CONNECTOR_WIDTH), RADIUS) : roundedBarsPath(rects, RADIUS);
    return { plot, rows, bars, outline, stops: buildStageStops(rows, BAR_THICKNESS, plot), totalHeight: plot.y + plot.height + padBottom };
  }, [segments, width]);

  const active = layout && touchX != null
    ? layout.bars.find(b => touchX >= b.rect.x && touchX <= b.rect.x + b.rect.width) ?? layout.bars.reduce((best, b) => (Math.abs(touchX - (b.rect.x + b.rect.width / 2)) < Math.abs(touchX - (best.rect.x + best.rect.width / 2)) ? b : best), layout.bars[0]!)
    : null;
  const NAMES: Record<Id, string> = stageNames.long;
  const readout = active && startClock != null ? `${NAMES[active.stage]} ${formatDuration(active.to - active.from)} ${formatClock(startClock + active.from)}–${formatClock(startClock + active.to)}` : null;
  useEffect(() => { onReadout?.(readout); }, [readout, onReadout]);
  return <View>
    <View ref={box} {...(pan?.panHandlers ?? {})} onLayout={e => setWidth(e.nativeEvent.layout.width)} style={{ height: layout?.totalHeight ?? STAGES.length * STAGE_HEIGHT + 36 }}>
    {layout ? <Svg width={width} height={layout.totalHeight}>
      <Defs>
        <ClipPath id="hyp-outline"><Path d={layout.outline} /></ClipPath>
        <LinearGradient id="hyp-palette" gradientUnits="userSpaceOnUse" x1={layout.plot.x} x2={layout.plot.x} y1={layout.plot.y} y2={layout.plot.y + layout.plot.height}>
          {layout.stops.map((s, i) => <Stop key={i} offset={s.offset} stopColor={s.color} stopOpacity={s.opacity ?? 1} />)}
        </LinearGradient>
      </Defs>
      <G clipPath="url(#hyp-outline)">
        <SvgRect x={layout.plot.x} y={layout.plot.y} width={layout.plot.width} height={layout.plot.height} fill="url(#hyp-palette)" />
        {active ? <SvgRect x={active.rect.x} y={layout.plot.y} width={active.rect.width} height={layout.plot.height} fill="#FFFFFF" opacity={0.28} /> : null}
      </G>
      {active && touchX != null ? <Line x1={Math.min(layout.plot.x + layout.plot.width, Math.max(layout.plot.x, touchX))} x2={Math.min(layout.plot.x + layout.plot.width, Math.max(layout.plot.x, touchX))} y1={layout.plot.y - 6} y2={layout.plot.y + layout.plot.height} stroke="#FFFFFF" strokeWidth={1.5} opacity={0.7} /> : null}
      <Path d={layout.outline} fill="none" stroke="#ffffff35" strokeWidth={0.8} />
      {ticks.map(t => <SvgText key={t.label} x={layout.plot.x + t.at * layout.plot.width} y={layout.plot.y + layout.plot.height + 19} textAnchor="middle" fontSize={11} fill={LABEL_COLOR}>{t.label}</SvgText>)}
    </Svg> : null}
    </View>
  </View>;
}
