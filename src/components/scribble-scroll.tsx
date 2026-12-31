import { useCallback, useEffect, useState, type Ref } from 'react';
import { Animated, RefreshControl, ScrollView, StyleSheet, View, type NativeScrollEvent, type NativeSyntheticEvent, type ScrollViewProps } from 'react-native';
import { useReducedMotion } from 'react-native-reanimated';
import Svg, { Path } from 'react-native-svg';
import { useActivities } from '@/features/activity/provider';
import { useHealth } from '@/features/health/context';
import { useWellness } from '@/features/wellness/provider';
import { useAppTheme } from '@/theme/app-theme';

/** The handwritten face of the "coming soon" and "new" tags. */
export const HANDWRITTEN = 'Noteworthy-Light';

/** Little drawings in one hand-drawn line, one per pull: weights, heart, water, food and sleep. */
const DRAWINGS = [
  'M10 9C7.5 10 8 25 10.5 25C13.5 25 13.5 9 11 9M15.5 12C13.5 13 14 22 16 22C18.5 22 18.5 12 16 12M18 17.5C23 16 29 18 34.5 16.5M37 12C34.5 13 35 22 37 22C39.5 22 39.5 12 37.5 12M41.5 9C39 10 39.5 25 42 25C45 25 44.5 9 41.5 9',
  'M26 29C17 23 11.5 18 12 11.5C13 5 22 4.5 26 11C29.5 4.5 39 5 40 11.5C41 18 34 24 26 29M14.5 17.5L20.5 17L23.5 12L28 22.5L31 17L37.5 17',
  'M26 4C23 11 17 15.5 17 21.5C17.5 27 22 30 26.5 30C32 29.5 35.5 26 35 20.5C34 14.5 28.5 10 26 4M21 21.5C21 24 22.5 26 25 26.5',
  'M26 12C22 8 14.5 9 14 17.5C14 25 19 31.5 23 30C25 29 27 29 29 30C33.5 31.5 38.5 24 38 17.5C37.5 9 30 8 26 12C26 9 27 6 30.5 4M26.5 9C23 9 21 7 21 4.5C24.5 3.5 26.5 5.5 26.5 9',
  'M31 5C22 5 16 11 16 18C16 26 23 30 29.5 29C33.5 28 36.5 26 38 23C30.5 25 24 21 24 14C24 10 27 7 31 5',
];
const WIDTH = 52;
const HEIGHT = 34;
const CARD = 62;
/** The whole animation: the mascot is drawn, then scribbled over until the scribble is a ball. It plays once. */
const CYCLE = 1600;
/** Where the mascot is already drawn: the animation starts here, as the pull has just drawn it. */
const WRITTEN = 0.3;

/** The scribble: a ball of thread in the middle, loops turning on themselves and closing in. Straight short steps, so its length is exact. */
const POINTS = Array.from({ length: 260 }, (_, i) => {
  const u = i / 259;
  const turn = u * Math.PI * 18;
  const tilt = u * Math.PI * 7;
  const long = 16 * (1 - 0.6 * u);
  const short = long * (0.62 + 0.25 * Math.sin(u * 23));
  const x = long * Math.cos(turn), y = short * Math.sin(turn);
  return [WIDTH / 2 + x * Math.cos(tilt) - y * Math.sin(tilt), HEIGHT / 2 + x * Math.sin(tilt) + y * Math.cos(tilt)];
});
const SCRIBBLE = POINTS.map(([x, y], i) => `${i ? 'L' : 'M'}${x.toFixed(1)} ${y.toFixed(1)}`).join('');
const LENGTH = POINTS.reduce((total, [x, y], i) => i ? total + Math.hypot(x - POINTS[i - 1][0], y - POINTS[i - 1][1]) : 0, 0);
const part = (t: number, from: number, to: number) => Math.max(0, Math.min(1, (t - from) / (to - from)));

function Drawing({ shape, color }: { shape: number; color: string }) {
  return <Svg width={WIDTH} height={HEIGHT}>
    <Path d={DRAWINGS[shape % DRAWINGS.length]} fill="none" stroke={color} strokeWidth={1.4} strokeLinecap="round" strokeLinejoin="round" />
  </Svg>;
}

/** One frame of the animation at `t` (0 to 1). */
function Frame({ t, shape, color }: { t: number; shape: number; color: string }) {
  const drawn = part(t, WRITTEN, 1) * LENGTH;
  return <>
    <View style={[styles.clip, { width: WIDTH * part(t, 0, WRITTEN), opacity: 1 - part(t, 0.4, 0.75) }]}>
      <Drawing shape={shape} color={color} />
    </View>
    {drawn > 0.5 && <Svg width={WIDTH} height={HEIGHT} style={StyleSheet.absoluteFill}>
      <Path d={SCRIBBLE} fill="none" stroke={color} strokeWidth={1.2} strokeLinecap="round" strokeLinejoin="round" strokeDasharray={[drawn, LENGTH]} />
    </Svg>}
  </>;
}

/** Plays it once and says when the ball is made. */
function Playing({ shape, color, done }: { shape: number; color: string; done: () => void }) {
  const [t, setT] = useState(WRITTEN);
  useEffect(() => {
    let frame = 0;
    let start: number | null = null;
    const step = (now: number) => {
      start ??= now - WRITTEN * CYCLE;
      const at = Math.min(1, (now - start) / CYCLE);
      setT(at);
      if (at < 1) frame = requestAnimationFrame(step);
      else done();
    };
    frame = requestAnimationFrame(step);
    return () => cancelAnimationFrame(frame);
  }, [done]);
  return <Frame t={t} shape={shape} color={color} />;
}

/** Everything a screen shows comes from these; a screen with data of its own passes `onRefresh` instead. */
function useRefreshAll() {
  const activity = useActivities().sync, wellness = useWellness().sync, health = useHealth().refresh;
  return useCallback(() => {
    void Promise.allSettled([activity(), wellness(), health({ full: true })]);
  }, [activity, wellness, health]);
}

type Refresh = { onRefresh?: () => void; top?: number };

/**
 * The app's pull to refresh: a small hand drawing (a dumbbell, a heart…) scribbled into a ball, in place of the system
 * spinner. The pull draws it; letting go plays the scribble once and the list goes back as soon as the ball is made,
 * while the data carries on loading. It sits halfway down what was pulled; `top` is where that starts, for screens under
 * the status bar.
 */
function useScribble({ onRefresh, top = 0 }: Refresh, onScroll: ScrollViewProps['onScroll']) {
  const refreshAll = useRefreshAll();
  const reload = onRefresh ?? refreshAll;
  const theme = useAppTheme();
  const still = useReducedMotion();
  const [pull] = useState(() => new Animated.Value(0));
  const [busy, setBusy] = useState(false);
  // Once played, the drawing stays hidden until the list is back in place.
  const [spent, setSpent] = useState(false);
  const [shape, setShape] = useState(0);

  const start = useCallback(() => {
    setBusy(true);
    reload();
  }, [reload]);
  const done = useCallback(() => { setSpent(true); setBusy(false); setShape(n => n + 1); }, []);

  // With "reduce motion" the drawing just stays for a moment.
  useEffect(() => {
    if (!busy || !still) return;
    const timer = setTimeout(done, 800);
    return () => clearTimeout(timer);
  }, [busy, still, done]);

  const scrolled = (event: NativeSyntheticEvent<NativeScrollEvent>) => {
    const down = Math.max(0, -event.nativeEvent.contentOffset.y);
    pull.setValue(down);
    if (spent && down <= 2) setSpent(false);
    onScroll?.(event);
  };
  const clamp = { extrapolate: 'clamp' as const };
  const written = pull.interpolate({ inputRange: [20, 100], outputRange: [0, WIDTH], ...clamp });
  const visible = busy ? 1 : spent ? 0 : pull.interpolate({ inputRange: [12, 56], outputRange: [0, 1], ...clamp });
  // Halfway down the space that was pulled open. While loading it never goes above where the system holds the list.
  const middle = pull.interpolate(busy
    ? { inputRange: [CARD, CARD + 200], outputRange: [top, top + 100], extrapolateLeft: 'clamp' }
    : { inputRange: [0, 200], outputRange: [top - CARD / 2, top + 100 - CARD / 2] });

  const overlay = (
    <Animated.View pointerEvents="none" accessibilityElementsHidden style={[styles.spot, { opacity: visible, transform: [{ translateY: middle }] }]}>
      <View style={styles.drawing}>
        {busy
          ? still ? <Frame t={WRITTEN} shape={shape} color={theme.text} /> : <Playing shape={shape} color={theme.text} done={done} />
          : <Animated.View style={[styles.clip, { width: written }]}>
            <Drawing shape={shape} color={theme.text} />
          </Animated.View>}
      </View>
    </Animated.View>
  );
  return {
    overlay,
    scroll: {
      onScroll: scrolled,
      scrollEventThrottle: 16,
      refreshControl: <RefreshControl refreshing={busy} onRefresh={start} tintColor="transparent" colors={['transparent']} progressBackgroundColor="transparent" />,
    },
  };
}

export function ScribbleScrollView({ onRefresh, top, onScroll, children, ref, ...props }: ScrollViewProps & Refresh & { ref?: Ref<ScrollView> }) {
  const { scroll, overlay } = useScribble({ onRefresh, top }, onScroll);
  return <View style={styles.fill}>
    <ScrollView {...props} {...scroll} ref={ref}>{children}</ScrollView>
    {overlay}
  </View>;
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  spot: { position: 'absolute', top: 0, alignSelf: 'center', width: CARD, height: CARD, alignItems: 'center', justifyContent: 'center' },
  drawing: { width: WIDTH, height: HEIGHT },
  clip: { overflow: 'hidden', height: HEIGHT },
});
