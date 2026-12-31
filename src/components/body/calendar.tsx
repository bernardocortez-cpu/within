import { useState } from 'react';
import { Modal, Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Ionicons from '@expo/vector-icons/Ionicons';
import Svg, { Circle } from 'react-native-svg';
import { locale } from '@/i18n';
import { common } from './common.strings';
import type { BodyPalette } from './frame';

type Palette = Pick<BodyPalette, 'text' | 'secondaryText' | 'border' | 'accent' | 'sheet' | 'ringTrack' | 'dayRing'>;

const cap = (t: string) => t.charAt(0).toUpperCase() + t.slice(1);
export const sameDay = (a: Date, b: Date) => a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate();

function DayRing({ p, value, color }: { p: Palette; value: number | null; color: string }) {
  const size = 40, w = 5, r = (size - w) / 2, c = 2 * Math.PI * r;
  return <Svg width={size} height={size}>
    <Circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke={p.ringTrack} strokeWidth={w} />
    {value != null ? <Circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke={color} strokeWidth={w} strokeLinecap="round" strokeDasharray={`${(c * value) / 100} ${c}`} transform={`rotate(-90 ${size / 2} ${size / 2})`} /> : null}
  </Svg>;
}

/** Month sheet; the ring of each day comes from `scoreFor` (the same data the screen shows, null when there is none). */
export function BodyCalendar({ p, visible, selected, onSelect, onClose, scoreFor, dayColor }: { dayColor?: (v: number) => string; p: Palette; visible: boolean; selected: Date; onSelect: (d: Date) => void; onClose: () => void; scoreFor: (d: Date) => number | null }) {
  const insets = useSafeAreaInsets();
  const now = new Date();
  const [month, setMonth] = useState(new Date(selected.getFullYear(), selected.getMonth(), 1));
  const first = month.getDay();
  const days = new Date(month.getFullYear(), month.getMonth() + 1, 0).getDate();
  const cells: (Date | null)[] = [...Array(first).fill(null), ...Array.from({ length: days }, (_, i) => new Date(month.getFullYear(), month.getMonth(), i + 1))];
  while (cells.length % 7) cells.push(null);
  const isCurrent = month.getFullYear() === now.getFullYear() && month.getMonth() === now.getMonth();
  const step = (n: number) => setMonth(new Date(month.getFullYear(), month.getMonth() + n, 1));
  return <Modal visible={visible} animationType="slide" transparent onRequestClose={onClose}>
    <Pressable style={{ flex: 1, backgroundColor: 'rgba(5,7,20,0.45)' }} onPress={onClose} accessibilityRole="button" accessibilityLabel={common.closeCalendar} />
    <View style={{ backgroundColor: p.sheet, borderTopLeftRadius: 36, borderTopRightRadius: 36, paddingTop: 24, paddingHorizontal: 12, paddingBottom: insets.bottom + 16 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 8, marginBottom: 16 }}>
        <Text accessibilityRole="header" style={{ color: p.text, fontSize: 22, fontWeight: '600', letterSpacing: -0.4 }}>{cap(month.toLocaleDateString(locale, { month: 'long', year: 'numeric' }))}</Text>
        <View style={{ flexDirection: 'row', gap: 10 }}>
          <Pressable accessibilityRole="button" accessibilityLabel={common.previousMonth} onPress={() => step(-1)} style={calStyle.navBtn}><Ionicons name="chevron-back" size={20} color={p.text} /></Pressable>
          <Pressable accessibilityRole="button" accessibilityLabel={common.nextMonth} disabled={isCurrent} onPress={() => step(1)} style={[calStyle.navBtn, isCurrent && { opacity: 0.35 }]}><Ionicons name="chevron-forward" size={20} color={p.text} /></Pressable>
        </View>
      </View>
      <View style={{ flexDirection: 'row', paddingBottom: 10, marginBottom: 6, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: p.border }}>
        {common.weekdays.map(d => <Text key={d} style={{ flex: 1, textAlign: 'center', color: p.secondaryText, fontSize: 14, fontWeight: '500' }}>{d}</Text>)}
      </View>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap' }}>
        {cells.map((d, i) => {
          if (!d) return <View key={i} style={calStyle.cell} />;
          const future = d > now && !sameDay(d, now);
          const isSel = sameDay(d, selected);
          const score = future ? null : scoreFor(d);
          return <Pressable key={i} disabled={future} accessibilityRole="button" accessibilityLabel={d.toLocaleDateString(locale, { day: 'numeric', month: 'long' })} onPress={() => { onSelect(d); onClose(); }} style={calStyle.cell}>
            <View style={{ paddingVertical: 4, gap: 4, alignItems: 'center' }}>
              <DayRing p={p} value={score} color={dayColor && score != null ? dayColor(score) : isSel ? p.accent : p.dayRing ?? p.accent} />
              <Text style={{ color: isSel && !dayColor ? p.accent : p.text, fontSize: 15, fontWeight: isSel ? '700' : '500', fontVariant: ['tabular-nums'], opacity: future ? 0.35 : 1 }}>{d.getDate()}</Text>
            </View>
          </Pressable>;
        })}
      </View>
    </View>
  </Modal>;
}
const calStyle = StyleSheet.create({
  navBtn: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  cell: { width: "14.2%", height: 84, alignItems: 'center', justifyContent: 'center' },
});
