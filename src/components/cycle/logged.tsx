import { StyleSheet, Text, View } from 'react-native';
import { CycleGlyph } from './glyph';
import type { loggedItems } from './icons';
import { useCycleLook } from './palette';
import { t } from './strings';

type Item = ReturnType<typeof loggedItems>[number];

/** Alone, "Positive" or a discharge name does not say what it is about. */
const named = (item: Item) => (['test', 'pregnancy', 'discharge'].includes(item.key) ? `${item.kind}: ${item.label}` : item.label);

/** A day's records in two aligned columns, so that a full day stays short. */
export function LoggedChips({ items }: { items: Item[] }) {
  const { p } = useCycleLook();
  const mood = (item: Item) => item.kind === t.kinds.mood, symptom = (item: Item) => item.kind === t.kinds.symptom;
  const groups = [
    { title: t.moods, items: items.filter(mood) },
    { title: t.symptoms, items: items.filter(symptom) },
    { title: t.other, items: items.filter(item => !mood(item) && !symptom(item)) },
  ].filter(group => group.items.length);
  return <View style={styles.groups}>{groups.map(group => <View key={group.title} style={styles.group}>
    <Text style={[styles.title, { color: p.secondaryText }]}>{group.title}</Text>
    <View style={styles.chips}>{group.items.map(item => <View key={item.key} accessible style={styles.chip}>
      <View style={styles.icon}><CycleGlyph name={item.icon} size={28} /></View>
      <Text style={[styles.label, { color: p.text }]}>{named(item)}</Text>
    </View>)}</View>
  </View>)}</View>;
}

const styles = StyleSheet.create({
  groups: { gap: 12 },
  group: { gap: 6 },
  title: { fontSize: 13, fontWeight: '600' },
  chips: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', rowGap: 4 },
  chip: { width: '48.5%', flexDirection: 'row', alignItems: 'flex-start', gap: 8, minHeight: 36, paddingVertical: 4 },
  // Centred on the first line of text (18), so it stays there when there are two. Taller than the line so the glyph is not clipped.
  icon: { height: 26, marginTop: -4, justifyContent: 'center' },
  label: { flex: 1, fontSize: 14, lineHeight: 18, fontWeight: '600' },
});
