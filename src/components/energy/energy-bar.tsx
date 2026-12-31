import { View } from 'react-native';
import { Tween } from '../tween';
import { energyTone } from './tone';

const TICKS = 38;

/** The energy reserve as a row of thin ticks, filled up to the level in its colour, a little lighter at the start. Null leaves them all empty. */
export function EnergyBar({ value, empty, height = 34 }: { value: number | null; empty: string; height?: number }) {
  const draw = (shown: number) => <View style={{ flex: 1, flexDirection: 'row', gap: 3 }} accessibilityElementsHidden>
    {Array.from({ length: TICKS }, (_, i) => {
      const on = i < Math.round((shown / 100) * TICKS);
      return <View key={i} style={{ flex: 1, height, borderRadius: 3, backgroundColor: on ? energyTone(shown) : empty, opacity: on ? 0.6 + 0.4 * (i / TICKS) : 1 }} />;
    })}
  </View>;
  return value == null ? draw(0) : <Tween value={value}>{draw}</Tween>;
}
