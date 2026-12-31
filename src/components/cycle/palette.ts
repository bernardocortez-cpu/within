import type { BodyPalette } from '@/components/body/frame';
import { useAppThemeContext } from '@/theme/app-theme';

export const CYCLE_COLOR = '#E25C7B';

const LIGHT: BodyPalette = { light: true, root: '#F8F1F3', text: '#2B1F27', secondaryText: 'rgba(43,31,39,0.62)', border: 'rgba(43,31,39,0.14)', subtle: 'rgba(43,31,39,0.08)', glass: 'rgba(255,255,255,0.7)', glassBorder: 'rgba(255,255,255,0.9)', accent: '#C4486A', fade: '248,241,243', sheet: '#FDF9FA', ringTrack: 'rgba(43,31,39,0.09)' };
const DARK: BodyPalette = { light: false, root: '#17111A', text: '#F5ECF1', secondaryText: 'rgba(245,236,241,0.64)', border: 'rgba(255,255,255,0.12)', subtle: 'rgba(255,255,255,0.10)', glass: 'rgba(255,255,255,0.08)', glassBorder: 'rgba(255,255,255,0.14)', accent: '#F58BA5', fade: '23,17,26', sheet: '#211826', ringTrack: 'rgba(255,255,255,0.10)' };

/** The colours and the photo shared by every screen of the cycle. */
export function useCycleLook() {
  const { scheme } = useAppThemeContext();
  const dark = scheme === 'dark';
  return { p: dark ? DARK : LIGHT, dark, image: dark ? require('../../../assets/images/cycle-bloom-dark.jpg') : require('../../../assets/images/cycle-bloom.jpg') };
}
