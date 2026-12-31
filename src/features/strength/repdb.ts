import data from "./repdb-catalog.json";
import { equipmentLabel, muscleLabel } from "./labels";
import type { Exercise, ExerciseMode } from "./model";
import { language } from "@/i18n";
import { foldAccents } from "@/lib/accents";

type RepDbRecord = {
  id: string;
  name_pt: string;
  name_en: string;
  name_es: string;
  body_part: string;
  equipment: string | null;
  category: string;
  force_type: string;
  is_bodyweight: boolean;
  primary_muscles: string[];
  synonyms: string[];
};

const catalog = data.exercises as RepDbRecord[];
const exerciseById = new Map(catalog.map((exercise) => [exercise.id, exercise]));

const bodyPartLabels: Record<string, string> = {
  back: "Costas",
  chest: "Peito",
  core: "Core",
  full_body: "Corpo inteiro",
  lower_arms: "Antebraços",
  lower_legs: "Gémeos",
  shoulders: "Ombros",
  upper_arms: "Braços",
  upper_legs: "Pernas",
};

const equipmentLabels: Record<string, string> = {
  ab_crunch_machine: "Máquina de abdominais",
  ab_wheel: "Roda abdominal",
  air_bike: "Bicicleta de resistência ao ar",
  assisted_pullup_machine: "Máquina de elevações assistidas",
  back_extension_machine: "Máquina de extensão lombar",
  barbell: "Barra",
  battle_rope: "Corda naval",
  bicep_curl_machine: "Máquina de bíceps",
  bicycle: "Bicicleta",
  bosu_ball: "Bola BOSU",
  cable: "Cabos",
  chest_fly_machine: "Máquina de aberturas",
  chest_press_machine: "Máquina de supino",
  climbing_rope: "Corda de escalada",
  dip_machine: "Máquina de fundos",
  dip_station: "Paralelas",
  donkey_calf_raise_machine: "Máquina de gémeos",
  dumbbell: "Halteres",
  ez_bar: "Barra EZ",
  elliptical: "Elíptica",
  flat_bench: "Banco reto",
  glute_ham_developer: "Banco de glúteos e posteriores",
  hack_squat: "Hack squat",
  hip_abduction_machine: "Máquina de abdução da anca",
  hip_adduction_machine: "Máquina de adução da anca",
  hip_thrust_machine: "Máquina de hip thrust",
  jump_rope: "Corda de saltar",
  kettlebell: "Kettlebell",
  lat_pulldown_machine: "Máquina de puxada alta",
  leg_curl: "Máquina de flexão de pernas",
  leg_extension: "Máquina de extensão de pernas",
  leg_press: "Prensa de pernas",
  loop_band: "Mini banda elástica",
  medicine_ball: "Bola medicinal",
  pec_deck: "Peck deck",
  plate_loaded_dip_machine: "Máquina de fundos com discos",
  plate_loaded_lateral_raise_machine: "Máquina de elevação lateral",
  plates: "Discos",
  plyo_box: "Caixa pliométrica",
  preacher_curl_machine: "Máquina Scott",
  pull_up_bar: "Barra de elevações",
  resistance_band: "Elástico de resistência",
  reverse_fly_machine: "Máquina de aberturas posteriores",
  rings: "Argolas",
  rower: "Remo ergométrico",
  sandbag: "Saco de areia",
  seated_calf_raise_machine: "Máquina de gémeos sentado",
  seated_row_machine: "Máquina de remada sentada",
  shoulder_press_machine: "Máquina de press de ombros",
  shrug_machine: "Máquina de encolhimentos",
  ski_erg: "SkiErg",
  slam_ball: "Bola de impacto",
  sled: "Trenó",
  smith_machine: "Máquina Smith",
  stability_ball: "Bola suíça",
  stair_climber: "Máquina de escadas",
  standing_calf_raise_machine: "Máquina de gémeos em pé",
  stationary_bike: "Bicicleta estática",
  suspension_trainer: "Treinador de suspensão",
  trap_bar: "Barra hexagonal",
  treadmill: "Passadeira",
  tricep_extension_machine: "Máquina de tríceps",
  wall_ball: "Bola de parede",
  wrist_roller: "Rolo de punhos",
};

const muscleLabels: Record<string, string> = {
  abductors: "Abdutores",
  adductors: "Adutores",
  anterior_deltoid: "Ombros",
  biceps_brachii: "Bíceps",
  brachialis: "Bíceps",
  brachioradialis: "Antebraços",
  erector_spinae: "Lombar",
  forearm_extensors: "Antebraços",
  forearm_flexors: "Antebraços",
  gastrocnemius: "Gémeos",
  gluteus_maximus: "Glúteos",
  gluteus_medius: "Glúteos",
  hamstrings: "Posteriores",
  hip_flexors: "Flexores da anca",
  infraspinatus_teres_minor: "Ombros",
  latissimus_dorsi: "Costas",
  lateral_deltoid: "Ombros",
  obliques: "Core",
  pectoralis_major: "Peito",
  posterior_deltoid: "Ombros",
  quadratus_lumborum: "Lombar",
  quadriceps: "Quadríceps",
  rectus_abdominis: "Core",
  rhomboids: "Costas",
  soleus: "Gémeos",
  tibialis_anterior: "Gémeos",
  trapezius: "Trapézio",
  transverse_abdominis: "Core",
  triceps_brachii: "Tríceps",
};

function normalize(value: string) {
  return foldAccents(value)
    .toLocaleLowerCase("pt-PT")
    .trim();
}

function exerciseMode(record: RepDbRecord): ExerciseMode {
  if (record.category === "cardio") return "distance-time";
  if (record.force_type === "static" || /\b(hold|plank|wall sit)\b/i.test(record.name_en))
    return "time";
  return record.is_bodyweight ? "reps" : "load-reps";
}

function toExercise(record: RepDbRecord): Exercise {
  const equipment = record.equipment
    ? equipmentLabels[record.equipment] ?? record.equipment.replaceAll("_", " ")
    : "Peso corporal";
  const muscle = record.primary_muscles
    .map((name) => muscleLabels[name])
    .find(Boolean) ?? bodyPartLabels[record.body_part] ?? "Outro";

  return {
    id: `repdb:${record.id}`,
    name: record.name_pt.slice(0, 150),
    muscle,
    equipment: equipment.slice(0, 100),
    mode: exerciseMode(record),
    source: {
      provider: "repdb",
      externalId: record.id,
      license: "RepDB Free Tier License v1.0",
      licenseUrl: data.licenseUrl,
      author: "RepDB",
      url: "https://github.com/RepDB/exercise-dataset",
    },
  };
}

export const REPDB_EXERCISES: Exercise[] = catalog.map(toExercise);

/** A catalogue exercise with the name in the phone's language. Only for the catalogue: saved names stay as saved. */
export function localExercise(exercise: Exercise): Exercise {
  if (language === "pt" || exercise.source?.provider !== "repdb") return exercise;
  // The catalogue has names in Portuguese, English and Spanish. French, German and Italian use the English name.
  const record = exerciseById.get(exercise.source.externalId);
  const name = language === "es" ? record?.name_es : record?.name_en;
  return name ? { ...exercise, name: name.slice(0, 150) } : exercise;
}

/** The catalogue as the phone lists it. */
export const LOCAL_EXERCISES = REPDB_EXERCISES.map(localExercise);

// Same order as the catalogue. Prepared on the first search, not on every letter.
let searchTexts: string[] | undefined;

/** Exercises whose name (in any language), muscle or equipment has what was typed; all of them when nothing was. */
export function searchExercises(query: string): Exercise[] {
  const typed = normalize(query);
  if (!typed) return LOCAL_EXERCISES;
  const texts = (searchTexts ??= LOCAL_EXERCISES.map((exercise, index) => {
    const { name_en, name_es, synonyms } = catalog[index];
    return normalize([
      exercise.name,
      exercise.muscle, muscleLabel(exercise.muscle),
      exercise.equipment, equipmentLabel(exercise.equipment),
      name_en, name_es, ...synonyms,
    ].join(" "));
  }));
  return LOCAL_EXERCISES.filter((_, index) => texts[index].includes(typed));
}
