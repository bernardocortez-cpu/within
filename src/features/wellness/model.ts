import type { Exercise, Routine } from "../strength/model";
import type { HealthDay } from "../health/types";
import type {
  Food,
  FoodEntry,
  NutritionSettings,
  WaterEntry,
  WeightEntry,
} from "../nutrition/model";
// The values of the cycle log. The lists are what the validation accepts; the screens pick their own order.
export const CYCLE_SYMPTOMS = ['cramps', 'headache', 'bloating', 'fatigue', 'mood', 'breast', 'acne', 'backache', 'nausea', 'sleep', 'fine', 'abdominal', 'itching', 'dryness', 'hotflashes', 'nightsweats', 'jointpain', 'brainfog', 'dryskin', 'dryeyes', 'cravings', 'insomnia', 'constipation', 'diarrhea'] as const;
export const CYCLE_MOODS = ['calm', 'happy', 'energetic', 'frisky', 'swings', 'irritated', 'sad', 'anxious', 'depressed', 'guilty', 'obsessive', 'lowenergy', 'apathetic', 'confused', 'selfcritical'] as const;
/** Only offered to adults; the screens decide. */
export const CYCLE_ACTS = ['oral', 'anal', 'masturbation', 'touch', 'toys', 'orgasm', 'noorgasm'] as const;
export const CYCLE_SEX = ['protected', 'unprotected', 'none'] as const;
export const CYCLE_DRIVE = ['high', 'neutral', 'low'] as const;
/** 'dry' means no discharge. */
export const CYCLE_DISCHARGE = ['dry', 'sticky', 'creamy', 'watery', 'eggwhite', 'unusual', 'spotting', 'clumpy', 'gray'] as const;
export const CYCLE_OVULATION_TEST = ['none', 'positive', 'negative'] as const;
export const CYCLE_PREGNANCY_TEST = ['none', 'positive', 'negative', 'faint'] as const;
export const CYCLE_PILL = ['taken', 'missed', 'yesterday'] as const;
export const CYCLE_OTHER = ['travel', 'stress', 'meditation', 'journaling', 'kegel', 'breathing', 'illness', 'alcohol'] as const;
export type CycleSymptom = (typeof CYCLE_SYMPTOMS)[number];
export type CycleMood = (typeof CYCLE_MOODS)[number];
export type CycleAct = (typeof CYCLE_ACTS)[number];
/** 'unspecified' is what Apple Health says when a period day has no intensity. */
export type CycleFlow = 'spotting' | 'light' | 'medium' | 'heavy' | 'unspecified';
export type CycleSex = (typeof CYCLE_SEX)[number];
export type CycleDrive = (typeof CYCLE_DRIVE)[number];
export type CycleDischarge = (typeof CYCLE_DISCHARGE)[number];
export type CycleTest = (typeof CYCLE_OVULATION_TEST)[number];
export type CyclePregnancyTest = (typeof CYCLE_PREGNANCY_TEST)[number];
export type CyclePill = (typeof CYCLE_PILL)[number];
export type CycleOther = (typeof CYCLE_OTHER)[number];
/** One day of the cycle log. Sensitive: only kept when the person turned the feature on. Fields added later are optional. */
export type CycleDay = {
  date: string; flow: CycleFlow | null; symptoms: CycleSymptom[]; moods?: CycleMood[];
  sex?: CycleSex | null; acts?: CycleAct[]; drive?: CycleDrive | null; discharge?: CycleDischarge | null;
  pregnancyTest?: CyclePregnancyTest | null; ovulationTest?: CycleTest | null; pill?: CyclePill | null;
  other?: CycleOther[]; note: string; source: 'manual' | 'healthkit';
};
export type CycleSettings = {
  enabled: boolean; consentAt: number; cycleDays: number | null; periodDays: number | null; healthImport: boolean;
  /** Local time "HH:MM" of the daily reminder; absent or null when off. */
  pillReminder?: string | null;
  periodReminder?: boolean;
};
export type WellnessData = {
  routine: Routine;
  exercise: Exercise;
  food: Food;
  meal: FoodEntry;
  "nutrition-settings": NutritionSettings;
  water: WaterEntry;
  weight: WeightEntry;
  "body-day": HealthDay;
  "cycle-day": CycleDay;
  "cycle-settings": CycleSettings;
};
export type WellnessKind = keyof WellnessData;
export type WellnessDocument<K extends WellnessKind = WellnessKind> = {
  id: string;
  owner: string;
  kind: K;
  data: WellnessData[K];
  updatedAt: number;
  deletedAt: number | null;
  version: 1;
};
export function documentsOf<K extends WellnessKind>(
  docs: WellnessDocument[],
  kind: K,
): WellnessDocument<K>[] {
  return docs.filter(
    (d) => d.kind === kind && !d.deletedAt,
  ) as WellnessDocument<K>[];
}
