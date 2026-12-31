import { Image, StyleSheet, Text, View } from 'react-native';

import { HANDWRITTEN } from '@/components/scribble-scroll';
import { strings } from '@/i18n';
import { appTheme as theme, useAppThemeStyles, softCard, GLASS_RIM } from '@/theme/app-theme';

const s = strings({
  pt: { soon: 'Em breve!' },
  en: { soon: 'Soon!' },
  es: { soon: '¡Pronto!' },
  fr: { soon: 'Bientôt !' },
  de: { soon: 'Bald!' },
  it: { soon: 'In arrivo!' },
});

// The names and icons belong to each brand; they only say what is going to be supported.
const BRANDS = [
  { name: 'Garmin', icon: require('@/assets/images/brands/garmin.png') },
  { name: 'Oura', icon: require('@/assets/images/brands/oura.png') },
  { name: 'WHOOP', icon: require('@/assets/images/brands/whoop.png') },
  { name: 'Huawei', icon: require('@/assets/images/brands/huawei.png') },
  { name: 'Polar', icon: require('@/assets/images/brands/polar.png') },
  { name: 'Suunto', icon: require('@/assets/images/brands/suunto.png') },
  { name: 'Fitbit', icon: require('@/assets/images/brands/fitbit.png') },
];

export function ComingIntegrations() {
  const styles = useAppThemeStyles(baseStyles);
  return (
    <View style={styles.list}>
      {BRANDS.map(brand => (
        <View key={brand.name} accessible accessibilityLabel={`${brand.name}, ${s.soon}`} style={styles.card}>
          <Image source={brand.icon} style={styles.icon} />
          <Text numberOfLines={1} style={styles.name}>{brand.name}</Text>
          <Text style={styles.soon}>{s.soon}</Text>
        </View>
      ))}
    </View>
  );
}

const baseStyles = StyleSheet.create({
  list: { gap: 10 },
  card: { ...softCard, backgroundColor: theme.surface, borderRadius: 22, padding: 14, flexDirection: 'row', alignItems: 'center', gap: 12 },
  soon: { color: theme.text, fontFamily: HANDWRITTEN, fontSize: 15, lineHeight: 18 },
  icon: { width: 40, height: 40, borderRadius: 10, borderCurve: 'continuous', borderWidth: 1, ...GLASS_RIM },
  name: { flex: 1, color: theme.text, fontSize: 14.5, fontWeight: '500' },
});
