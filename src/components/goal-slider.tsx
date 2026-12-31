import { useEffect, useState } from 'react';
import { PanResponder, StyleSheet, Text, View } from 'react-native';
import { appTheme as theme, useAppTheme, useAppThemeStyles } from '@/theme/app-theme';
import { locale, strings } from '@/i18n';

const s = strings({
  pt: { noGoal: 'Sem objetivo', perMonth: (label: string) => `${label} por mês` },
  en: { noGoal: 'No goal', perMonth: (label: string) => `${label} per month` },
  es: { noGoal: 'Sin objetivo', perMonth: (label: string) => `${label} al mes` },
  fr: { noGoal: 'Aucun objectif', perMonth: (label: string) => `${label} par mois` },
  de: { noGoal: 'Kein Ziel', perMonth: (label: string) => `${label} pro Monat` },
  it: { noGoal: 'Nessun obiettivo', perMonth: (label: string) => `${label} al mese` },
});

const KNOB = 26;

/** A slider whose first position means "no goal", so every goal stays optional. */
export function GoalSlider({ label, color, value, onChange, onDrag, min, max, step, unit }: { onDrag: (dragging: boolean) => void; label: string; color: string; value: number | null; onChange: (value: number | null) => void; min: number; max: number; step: number; unit: string }) {
  const styles = useAppThemeStyles(baseStyles);
  const t = useAppTheme();
  const [width, setWidth] = useState(0);
  const positions = Math.round((max - min) / step) + 2;
  const [local, setLocal] = useState<number | null>(null);
  const valueIndex = value === null ? 0 : Math.max(1, Math.min(positions - 1, Math.round((value - min) / step) + 1));
  const index = local ?? valueIndex;
  const travel = Math.max(1, width - KNOB);
  const [live] = useState(() => ({ onChange, onDrag, positions, travel, min, step, origin: 0, pending: null as number | null, timer: null as ReturnType<typeof setTimeout> | null, setLocal }));
  useEffect(() => { Object.assign(live, { onChange, onDrag, positions, travel, min, step }); });
  useEffect(() => () => { if (live.timer) clearTimeout(live.timer); }, [live]);
  const [responder] = useState(() => {
    // The knob follows the finger on its own; the screen is told at most every 60 ms so a drag never re-renders the whole form per frame.
    const commit = () => {
      live.timer = null;
      if (live.pending === null) return;
      const next = live.pending;
      live.pending = null;
      live.onChange(next === 0 ? null : live.min + (next - 1) * live.step);
    };
    const apply = (x: number) => {
      const next = Math.max(0, Math.min(live.positions - 1, Math.round(((x - KNOB / 2) / live.travel) * (live.positions - 1))));
      live.setLocal(next);
      live.pending = next;
      if (!live.timer) { commit(); live.timer = setTimeout(commit, 60); }
    };
    const finish = () => {
      if (live.timer) { clearTimeout(live.timer); live.timer = null; }
      commit();
      live.setLocal(null);
      live.onDrag(false);
    };
    return PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onMoveShouldSetPanResponder: () => true,
      onPanResponderTerminationRequest: () => false,
      onPanResponderGrant: event => { live.onDrag(true); live.origin = event.nativeEvent.locationX; apply(live.origin); },
      onPanResponderMove: (_event, gesture) => apply(live.origin + gesture.dx),
      onPanResponderRelease: finish,
      onPanResponderTerminate: finish,
    });
  });
  const x = (index / (positions - 1)) * travel;
  const shownValue = local === null ? value : local === 0 ? null : min + (local - 1) * step;
  const shown = shownValue === null ? s.noGoal : `${shownValue.toLocaleString(locale)} ${unit}`;
  return <View style={styles.slider}>
    <View style={styles.sliderTop}>
      <View style={styles.sliderName}><View style={[styles.dot, { backgroundColor: color }]} /><Text style={styles.sliderLabel}>{label}</Text></View>
      <Text style={[styles.sliderValue, shownValue === null && { color: t.secondaryText, fontWeight: '400' }]}>{shown}</Text>
    </View>
    <View accessibilityRole="adjustable" accessibilityLabel={s.perMonth(label)} accessibilityValue={{ text: shown }}
      accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]}
      onAccessibilityAction={event => { const next = Math.max(0, Math.min(positions - 1, index + (event.nativeEvent.actionName === 'increment' ? 1 : -1))); onChange(next === 0 ? null : min + (next - 1) * step); }}
      style={styles.sliderArea} onLayout={event => setWidth(event.nativeEvent.layout.width)} {...responder.panHandlers}>
      <View pointerEvents="none" style={styles.track}><View style={[styles.fill, { width: x + KNOB / 2, backgroundColor: color }]} /></View>
      <View pointerEvents="none" style={[styles.knob, { left: x, borderColor: color }]} />
    </View>
  </View>;
}

const baseStyles = StyleSheet.create({
  slider: { gap: 4 },
  sliderTop: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  sliderName: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  dot: { width: 10, height: 10, borderRadius: 5 },
  sliderLabel: { color: theme.text, fontSize: 16, fontWeight: '600', letterSpacing: -0.3 },
  sliderValue: { color: theme.text, fontSize: 16, fontWeight: '600', fontVariant: ['tabular-nums'] },
  sliderArea: { height: 40, justifyContent: 'center' },
  track: { height: 6, borderRadius: 3, backgroundColor: theme.subtleSurface, overflow: 'hidden' },
  fill: { height: 6, borderRadius: 3 },
  knob: { position: 'absolute', top: 7, width: KNOB, height: KNOB, borderRadius: KNOB / 2, backgroundColor: theme.surface, borderWidth: 3 },
});
