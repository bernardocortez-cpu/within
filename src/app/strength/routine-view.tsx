import { Text, View } from "react-native";
import { router, useLocalSearchParams } from "expo-router";
import Ionicons from "@expo/vector-icons/Ionicons";
import { ExerciseThumbnail } from "@/components/wellness/exercise-thumbnail";
import { PrimaryAction } from "@/components/activity/ui";
import { ErrorText, ui as wellnessUiBase, WellnessScreen } from "@/components/wellness/ui";
import { documentsOf } from "@/features/wellness/model";
import type { SessionExercise, StrengthSet } from "@/features/strength/model";
import { useWellness } from "@/features/wellness/provider";
import { useAppTheme, useAppThemeStyles, DARK_CARD, GLASS_CARD } from "@/theme/app-theme";
import { strings, typedNumber } from '@/i18n';
import { equipmentLabel, muscleLabel } from "@/features/strength/labels";

const s = strings({
  pt: { workout: 'Treino', loading: 'A carregar…', notFound: 'Não foi possível encontrar este treino.', edit: 'Editar treino', rest: 'Descanso', reps: 'REPS', time: 'TEMPO', distance: 'DIST.', set: 'SÉRIE', warmup: 'Aquec.' },
  en: { workout: 'Workout', loading: 'Loading…', notFound: 'Could not find this workout.', edit: 'Edit workout', rest: 'Rest', reps: 'REPS', time: 'TIME', distance: 'DIST.', set: 'SET', warmup: 'Warm-up' },
  es: { workout: 'Entrenamiento', loading: 'Cargando…', notFound: 'No se ha podido encontrar este entrenamiento.', edit: 'Editar entrenamiento', rest: 'Descanso', reps: 'REPS', time: 'TIEMPO', distance: 'DIST.', set: 'SERIE', warmup: 'Calent.' },
  fr: { workout: 'Entraînement', loading: 'Chargement…', notFound: 'Impossible de trouver cet entraînement.', edit: 'Modifier l’entraînement', rest: 'Repos', reps: 'RÉPS', time: 'TEMPS', distance: 'DIST.', set: 'SÉRIE', warmup: 'Échauf.' },
  de: { workout: 'Training', loading: 'Wird geladen…', notFound: 'Dieses Training wurde nicht gefunden.', edit: 'Training bearbeiten', rest: 'Pause', reps: 'WDH.', time: 'ZEIT', distance: 'DIST.', set: 'SATZ', warmup: 'Aufw.' },
  it: { workout: 'Allenamento', loading: 'Caricamento…', notFound: 'Impossibile trovare questo allenamento.', edit: 'Modifica allenamento', rest: 'Recupero', reps: 'REPS', time: 'TEMPO', distance: 'DIST.', set: 'SERIE', warmup: 'Risc.' },
});

export default function RoutineViewScreen() {
  const ui = useAppThemeStyles(wellnessUiBase);
  const { id } = useLocalSearchParams<{ id?: string }>();
  const state = useWellness();
  const routine = documentsOf(state.documents, "routine").find((item) => item.id === id);

  if (!routine) {
    return (
      <WellnessScreen title={s.workout}>
        <Text style={ui.secondary}>
          {state.loading ? s.loading : s.notFound}
        </Text>
      </WellnessScreen>
    );
  }

  const exercises = routine.data.exercises;

  return (
    <WellnessScreen
      title={routine.data.name}
      compact
      footer={
        <PrimaryAction
          label={s.edit}
          icon="create-outline"
          onPress={() => router.push({ pathname: "/strength/routine", params: { id: routine.id } })}
        />
      }
    >
      {exercises.map(item => (
        <RoutineExerciseCard
          key={item.id}
          item={item}
        />
      ))}

      <ErrorText text={state.error} />
    </WellnessScreen>
  );
}

function RoutineExerciseCard({ item }: { item: SessionExercise }) {
  const theme = useAppTheme();
  const ui = useAppThemeStyles(wellnessUiBase);
  const mode = item.exercise.mode;
  const columns = mode === "load-reps"
    ? ["load", "reps"]
    : mode === "reps"
      ? ["reps"]
      : mode === "distance-time"
        ? ["time", "distance"]
        : ["time"];

  return (
    <View
      style={{
        ...(theme.statusBar === "dark" ? GLASS_CARD : DARK_CARD),
        borderWidth: 1,
        borderRadius: 26,
        padding: 18,
        gap: 15,
        overflow: "hidden",
      }}
    >
      <View style={{ flexDirection: "row", alignItems: "center", gap: 12 }}>
        <ExerciseThumbnail exercise={item.exercise} size={48} />
        <View style={{ flex: 1, flexDirection: "row", alignItems: "flex-start", gap: 8 }}>
          <View style={{ flex: 1, gap: 4 }}>
            <Text style={{ color: theme.text, fontSize: 16, lineHeight: 21, fontWeight: "600", letterSpacing: -0.2 }}>
              {item.exercise.name}
            </Text>
            <Text style={ui.tiny}>{muscleLabel(item.exercise.muscle)} · {equipmentLabel(item.exercise.equipment)}</Text>
          </View>
        </View>
      </View>

      <SetsTable sets={item.sets} columns={columns} />

      {item.restSec > 0 && (
        <View style={{ flexDirection: "row", alignItems: "flex-start", gap: 8 }}>
          <Ionicons name="time-outline" size={15} color={theme.secondaryText} style={{ marginTop: 2 }} />
          <Text style={[ui.tiny, { flex: 1 }]}>{s.rest} · {formatDuration(item.restSec)}</Text>
        </View>
      )}
    </View>
  );
}

// The sets as a small table: a header (set, kg, reps...) and one aligned row per set.
function SetsTable({ sets, columns }: { sets: StrengthSet[]; columns: string[] }) {
  const theme = useAppTheme();
  const light = theme.statusBar === "dark";
  const divider = light ? "rgba(17,18,22,0.08)" : "rgba(255,255,255,0.10)";
  const header = { color: theme.secondaryText, fontSize: 11, fontWeight: "600" as const, letterSpacing: 0.6 };
  const titles: Record<string, string> = { load: "KG", reps: s.reps, time: s.time, distance: s.distance };
  // Warm-up sets are not counted: the work sets are numbered 1, 2, 3...
  const numbers = sets.reduce<number[]>((list, set) => [...list, (list.length ? Math.max(...list) : 0) + (set.warmup ? 0 : 1)], []);

  return (
    <View>
      <View style={{ flexDirection: "row", paddingVertical: 6 }}>
        <Text style={[header, { flex: 1 }]}>{s.set}</Text>
        {columns.map((column) => (
          <Text key={column} style={[header, { flex: 1, textAlign: column === "load" ? "center" : "right" }]}>{titles[column] ?? column}</Text>
        ))}
      </View>
      {sets.map((set, index) => (
        <View key={set.id} style={{ flexDirection: "row", alignItems: "center", paddingVertical: 8, borderTopWidth: 1, borderTopColor: divider }}>
          <Text style={{ flex: 1, color: theme.secondaryText, fontSize: 15, fontWeight: "500" }}>
            {set.warmup ? s.warmup : numbers[index]}
          </Text>
          {columns.map((column) => (
            <Text
              key={column}
              style={{ flex: 1, textAlign: column === "load" ? "center" : "right", color: set.warmup ? theme.secondaryText : theme.text, fontSize: 16, fontWeight: "600", fontVariant: ["tabular-nums"], letterSpacing: -0.2 }}
            >
              {cellValue(set, column)}
            </Text>
          ))}
        </View>
      ))}
    </View>
  );
}

function cellValue(set: StrengthSet, column: string) {
  if (column === "load") return formatNumber(set.loadKg);
  if (column === "reps") return formatNumber(set.reps);
  if (column === "distance") { const v = formatNumber(set.distanceM); return v === "—" ? v : `${v} m`; }
  return formatDuration(set.seconds);
}

function formatNumber(value: number | null) {
  return value === null ? "—" : typedNumber(value);
}

function formatDuration(seconds: number | null) {
  if (seconds === null) return "—";
  const minutes = Math.floor(seconds / 60);
  const remainder = seconds % 60;
  return minutes > 0 ? `${minutes}:${String(remainder).padStart(2, "0")}` : `${seconds}s`;
}
