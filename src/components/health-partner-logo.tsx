import { Image } from 'react-native';
import { TileFrame } from '@/components/tile-frame';

/** Apple Health icon, supplied by Apple under its Developer Artwork License: iOS only, shown unaltered. */
export function HealthPartnerLogo({ size = 88 }: { size?: number }) {
  return <TileFrame size={size} radius={size * 0.2237}><Image accessibilityIgnoresInvertColors source={require('../../assets/images/apple-health-icon.png')} style={{ width: size, height: size }} /></TileFrame>;
}
