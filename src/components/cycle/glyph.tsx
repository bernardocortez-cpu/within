import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import type { CycleAct, CycleDischarge, CycleDrive, CycleFlow, CycleMood, CycleOther, CyclePill, CyclePregnancyTest, CycleSex, CycleSymptom, CycleTest } from '@/features/wellness/model';
import { useCycleLook } from './palette';

type Icon = keyof typeof MaterialCommunityIcons.glyphMap;
/** One name for every choice of the cycle log. */
export type GlyphName = `mood.${CycleMood}` | `symptom.${Exclude<CycleSymptom, 'mood'>}` | `flow.${CycleFlow | 'none'}` | `discharge.${CycleDischarge}`
  | `sex.${CycleSex | CycleAct}` | `drive.${CycleDrive}` | `pregnancy.${CyclePregnancyTest}` | `ovulation.${CycleTest}` | `pill.${CyclePill}` | `other.${CycleOther}`;
const ICONS: Record<GlyphName, Icon> = {
  'mood.calm': 'emoticon-outline', 'mood.happy': 'emoticon-happy-outline', 'mood.energetic': 'emoticon-excited-outline', 'mood.frisky': 'emoticon-wink-outline', 'mood.swings': 'swap-vertical', 'mood.irritated': 'emoticon-angry-outline', 'mood.sad': 'emoticon-sad-outline', 'mood.anxious': 'emoticon-frown-outline', 'mood.depressed': 'weather-pouring', 'mood.guilty': 'emoticon-confused-outline', 'mood.obsessive': 'sync', 'mood.lowenergy': 'battery-low', 'mood.apathetic': 'emoticon-neutral-outline', 'mood.confused': 'head-question-outline', 'mood.selfcritical': 'emoticon-cry-outline',
  'symptom.fine': 'check-circle-outline', 'symptom.cramps': 'lightning-bolt-outline', 'symptom.headache': 'head-flash-outline', 'symptom.breast': 'heart-pulse', 'symptom.acne': 'dots-hexagon', 'symptom.backache': 'human-handsdown', 'symptom.fatigue': 'sleep', 'symptom.bloating': 'balloon', 'symptom.nausea': 'emoticon-sick-outline', 'symptom.sleep': 'power-sleep', 'symptom.insomnia': 'sleep-off', 'symptom.abdominal': 'stomach', 'symptom.itching': 'hand-back-right-outline', 'symptom.dryness': 'water-off-outline', 'symptom.hotflashes': 'fire', 'symptom.nightsweats': 'weather-night', 'symptom.jointpain': 'bone', 'symptom.brainfog': 'weather-fog', 'symptom.dryskin': 'texture', 'symptom.dryeyes': 'eye-outline', 'symptom.cravings': 'food-outline', 'symptom.constipation': 'paper-roll-outline', 'symptom.diarrhea': 'toilet',
  'flow.none': 'water-off-outline', 'flow.spotting': 'dots-circle', 'flow.light': 'water-outline', 'flow.medium': 'water-opacity', 'flow.heavy': 'water', 'flow.unspecified': 'help-circle-outline',
  'discharge.dry': 'water-off-outline', 'discharge.sticky': 'dots-grid', 'discharge.creamy': 'cloud-outline', 'discharge.watery': 'waves', 'discharge.eggwhite': 'egg-outline', 'discharge.spotting': 'water-plus-outline', 'discharge.unusual': 'alert-circle-outline', 'discharge.clumpy': 'scatter-plot-outline', 'discharge.gray': 'water-minus-outline',
  'sex.none': 'heart-off-outline', 'sex.protected': 'shield-check-outline', 'sex.unprotected': 'shield-off-outline', 'sex.oral': 'emoticon-kiss-outline', 'sex.anal': 'heart-circle-outline', 'sex.masturbation': 'hand-heart-outline', 'sex.touch': 'feather', 'sex.toys': 'vibrate', 'sex.orgasm': 'star-four-points-outline', 'sex.noorgasm': 'star-off-outline',
  'drive.high': 'heart-plus-outline', 'drive.neutral': 'heart-half-full', 'drive.low': 'heart-minus-outline',
  'pregnancy.positive': 'plus-circle-outline', 'pregnancy.negative': 'minus-circle-outline', 'pregnancy.faint': 'circle-half-full', 'pregnancy.none': 'close-circle-outline',
  'ovulation.positive': 'plus-circle-outline', 'ovulation.negative': 'minus-circle-outline', 'ovulation.none': 'close-circle-outline',
  'pill.taken': 'pill', 'pill.missed': 'pill-off', 'pill.yesterday': 'history',
  'other.travel': 'bag-suitcase-outline', 'other.stress': 'head-cog-outline', 'other.meditation': 'meditation', 'other.journaling': 'notebook-outline', 'other.kegel': 'arrow-collapse-all', 'other.breathing': 'lungs', 'other.illness': 'thermometer', 'other.alcohol': 'glass-wine',
};

/** The icon of one choice of the cycle log. 'chosen' is for the pink button. */
export function CycleGlyph({ name, size = 36, chosen = false }: { name: GlyphName; size?: number; chosen?: boolean }) {
  const { p } = useCycleLook();
  return <MaterialCommunityIcons accessibilityElementsHidden name={ICONS[name]} size={size * 0.7} color={chosen ? '#FFFFFF' : p.accent} />;
}
