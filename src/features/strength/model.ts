import { strings } from '@/i18n';

const txt = strings({
  pt: { reps: 'Indica as repetições desta série.', load: 'Indica a carga total em kg.', seconds: 'Indica a duração em segundos.', metres: 'Indica a distância em metros.', effort: 'O esforço deve estar entre 1 e 10.' },
  en: { reps: 'Enter the reps for this set.', load: 'Enter the total load in kg.', seconds: 'Enter the duration in seconds.', metres: 'Enter the distance in metres.', effort: 'Effort must be between 1 and 10.' },
  es: { reps: 'Indica las repeticiones de esta serie.', load: 'Indica la carga total en kg.', seconds: 'Indica la duración en segundos.', metres: 'Indica la distancia en metros.', effort: 'El esfuerzo debe estar entre 1 y 10.' },
  fr: { reps: 'Indique les répétitions de cette série.', load: 'Indique la charge totale en kg.', seconds: 'Indique la durée en secondes.', metres: 'Indique la distance en mètres.', effort: 'L’effort doit être compris entre 1 et 10.' },
  de: { reps: 'Gib die Wiederholungen für diesen Satz an.', load: 'Gib das Gesamtgewicht in kg an.', seconds: 'Gib die Dauer in Sekunden an.', metres: 'Gib die Distanz in Metern an.', effort: 'Die Anstrengung muss zwischen 1 und 10 liegen.' },
  it: { reps: 'Indica le ripetizioni di questa serie.', load: 'Indica il carico totale in kg.', seconds: 'Indica la durata in secondi.', metres: 'Indica la distanza in metri.', effort: 'Lo sforzo deve essere tra 1 e 10.' },
});
export type ExerciseMode = "load-reps" | "reps" | "time" | "distance-time";
export type Exercise = {
  id: string;
  name: string;
  muscle: string;
  equipment: string;
  mode: ExerciseMode;
  /** Only `repdb` today; workouts saved long ago may name another one. */
  source?: {
    provider: string;
    externalId: string;
    license: string;
    licenseUrl?: string;
    author?: string;
    url: string;
  };
  notes?: string;
};
export type StrengthSet = {
  id: string;
  loadKg: number | null;
  reps: number | null;
  seconds: number | null;
  distanceM: number | null;
  completed: boolean;
  warmup: boolean;
  rpe: number | null;
};
export type SessionExercise = {
  id: string;
  exercise: Exercise;
  sets: StrengthSet[];
  restSec: number;
  superset: string;
  notes: string;
};
export type Routine = { name: string; exercises: SessionExercise[] };
export const emptySet = (id: string): StrengthSet => ({
  id,
  loadKg: null,
  reps: null,
  seconds: null,
  distanceM: null,
  completed: false,
  warmup: false,
  rpe: null,
});
export function validateSet(mode: ExerciseMode, set: StrengthSet) {
  const range = (n: number | null, min: number, max: number) =>
    n !== null && Number.isFinite(n) && n >= min && n <= max;
  if (
    (mode === "load-reps" || mode === "reps") &&
    (!range(set.reps, 1, 1000) || !Number.isInteger(set.reps))
  )
    throw new Error(txt.reps);
  if (mode === "load-reps" && !range(set.loadKg, 0, 1500))
    throw new Error(txt.load);
  if (
    (mode === "time" || mode === "distance-time") &&
    !range(set.seconds, 1, 86400)
  )
    throw new Error(txt.seconds);
  if (mode === "distance-time" && !range(set.distanceM, 1, 100000))
    throw new Error(txt.metres);
  if (set.rpe !== null && !range(set.rpe, 1, 10))
    throw new Error(txt.effort);
}
