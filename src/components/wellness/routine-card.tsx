import { Pressable, Text, View } from "react-native";
import Ionicons from "@expo/vector-icons/Ionicons";
import { ExerciseThumbnail } from "@/components/wellness/exercise-thumbnail";
import type { Exercise } from "@/features/strength/model";
import { useAppTheme, DARK_CARD, GLASS_CARD } from "@/theme/app-theme";
import { strings } from '@/i18n';

const s = strings({
  pt: { view: (name: string, n: number) => `Ver ${name}, ${n} ${n === 1 ? 'exercício' : 'exercícios'}`, exercises: (n: number) => n === 1 ? `${n} exercício` : `${n} exercícios`, sets: (n: number) => n === 1 ? `${n} série` : `${n} séries`, none: 'ainda sem exercícios' },
  en: { view: (name: string, n: number) => `View ${name}, ${n} ${n === 1 ? 'exercise' : 'exercises'}`, exercises: (n: number) => n === 1 ? `${n} exercise` : `${n} exercises`, sets: (n: number) => n === 1 ? `${n} set` : `${n} sets`, none: 'no exercises yet' },
  es: { view: (name: string, n: number) => `Ver ${name}, ${n} ${n === 1 ? 'ejercicio' : 'ejercicios'}`, exercises: (n: number) => n === 1 ? `${n} ejercicio` : `${n} ejercicios`, sets: (n: number) => n === 1 ? `${n} serie` : `${n} series`, none: 'aún sin ejercicios' },
  fr: { view: (name: string, n: number) => `Voir ${name}, ${n} ${n === 1 ? 'exercice' : 'exercices'}`, exercises: (n: number) => n === 1 ? `${n} exercice` : `${n} exercices`, sets: (n: number) => n === 1 ? `${n} série` : `${n} séries`, none: 'pas encore d’exercices' },
  de: { view: (name: string, n: number) => `${name} ansehen, ${n} ${n === 1 ? 'Übung' : 'Übungen'}`, exercises: (n: number) => n === 1 ? `${n} Übung` : `${n} Übungen`, sets: (n: number) => n === 1 ? `${n} Satz` : `${n} Sätze`, none: 'noch keine Übungen' },
  it: { view: (name: string, n: number) => `Vedi ${name}, ${n} ${n === 1 ? 'esercizio' : 'esercizi'}`, exercises: (n: number) => n === 1 ? `${n} esercizio` : `${n} esercizi`, sets: (n: number) => `${n} serie`, none: 'ancora nessun esercizio' },
});

type Routine = { data: { name: string; exercises: readonly { id: string; exercise: Exercise; sets: readonly unknown[] }[] } };

export function RoutineCard({ routine, onPress }: { routine: Routine; onPress?: () => void }) {
  const theme = useAppTheme();
  const exercises = routine.data.exercises;
  const setCount = exercises.reduce((total, exercise) => total + exercise.sets.length, 0);
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={s.view(routine.data.name, exercises.length)}
      onPress={onPress}
      style={({ pressed }) => ({
        ...(theme.statusBar === "dark" ? GLASS_CARD : DARK_CARD),
        borderWidth: 1,
        borderRadius: 26,
        padding: 16,
        marginBottom: 12,
        overflow: "hidden" as const,
        opacity: pressed ? 0.78 : 1,
      })}
    >
      <View style={{ flexDirection: "row", alignItems: "center", gap: 14 }}>
        {exercises.length > 0 && (
          <View style={{ flexDirection: "row", alignItems: "center" }}>
            {exercises.slice(0, 3).map((item, i) => (
              <View
                key={item.id}
                style={{
                  width: 42,
                  height: 42,
                  borderRadius: 21,
                  overflow: "hidden",
                  marginLeft: i === 0 ? 0 : -12,
                  borderWidth: 2,
                  borderColor: theme.statusBar === "dark" ? "#FFFFFF" : theme.surface,
                  alignItems: "center",
                  justifyContent: "center",
                  backgroundColor: theme.subtleSurface,
                }}
              >
                <ExerciseThumbnail exercise={item.exercise} size={46} />
              </View>
            ))}
            {exercises.length > 3 && (
              <View
                style={{
                  width: 42,
                  height: 42,
                  borderRadius: 21,
                  marginLeft: -12,
                  borderWidth: 2,
                  borderColor: theme.statusBar === "dark" ? "#FFFFFF" : theme.surface,
                  alignItems: "center",
                  justifyContent: "center",
                  backgroundColor: theme.subtleSurface,
                }}
              >
                <Text style={{ color: theme.secondaryText, fontSize: 12, fontWeight: "700" }}>
                  +{exercises.length - 3}
                </Text>
              </View>
            )}
          </View>
        )}
        <View style={{ flex: 1, gap: 3 }}>
          <Text
            numberOfLines={1}
            style={{
              color: theme.text,
              fontSize: 19,
              fontWeight: "600",
              letterSpacing: -0.5,
            }}
          >
            {routine.data.name}
          </Text>
          <Text style={{ color: theme.secondaryText, fontSize: 11 }}>
            {s.exercises(exercises.length)}
            {exercises.length > 0 ? `  ·  ${s.sets(setCount)}` : `  ·  ${s.none}`}
          </Text>
        </View>
        <Ionicons name="chevron-forward-outline" size={17} color={theme.secondaryText} />
      </View>
    </Pressable>
  );
}
