import { Pressable, StyleSheet, Text } from 'react-native';
import { router } from 'expo-router';
import Ionicons from '@expo/vector-icons/Ionicons';
import { useCycleLook } from '@/components/cycle/palette';
import { shareStatus } from '@/features/partner/api';
import { usePartnerCycle } from '@/features/partner/use-partner-cycle';
import { useServer } from '@/features/partner/use-share';
import { p as s } from './strings';

/** One line, to sit in the same card as History and Settings. */
function LinkRow({ icon, label, href }: { icon: keyof typeof Ionicons.glyphMap; label: string; href: '/partner' | '/cycle/partner' }) {
  const { p } = useCycleLook();
  return <Pressable accessibilityRole="button" onPress={() => router.push(href)} style={({ pressed }) => [styles.link, pressed && { opacity: 0.6 }]}>
    <Ionicons name={icon} size={20} color={p.accent} />
    <Text style={[styles.label, { color: p.text }]}>{label}</Text>
    <Ionicons name="chevron-forward" size={18} color={p.secondaryText} />
  </Pressable>;
}

/**
 * For the cycle screen: the way into sharing, and the standing reminder that someone is seeing the cycle.
 * It is the person's own status, asked to the server every time the screen is shown.
 */
export function PartnerShareRow() {
  const { data } = useServer(shareStatus);
  const share = data?.asOwner;
  return <LinkRow icon="people-outline" href="/cycle/partner" label={share?.state === 'active' ? s.sharingWith(share.name) : share ? s.rowPending : s.row} />;
}

/** For someone who does not follow a cycle of their own here: the cycle shared with them, or where to type the code. */
export function PartnerEntry() {
  const { share, ownPeriods } = usePartnerCycle();
  // With periods of their own and nobody's cycle to follow, there is no code to type.
  if (!share && ownPeriods) return null;
  return <LinkRow icon="heart-outline" href="/partner" label={share ? s.of(share.name) : s.haveCode} />;
}

const styles = StyleSheet.create({
  link: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 44 },
  label: { flex: 1, fontSize: 15, fontWeight: '600' },
});
