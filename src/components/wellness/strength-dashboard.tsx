import { Text, View } from "react-native";
import { router } from "expo-router";
import { PrimaryAction } from "@/components/activity/ui";
import { PhonePreview } from "@/components/phone-preview";
import { RoutineCard } from "@/components/wellness/routine-card";
import {
  AddIconButton,
  ErrorText,
  SmallButton,
  ui as wellnessUiBase,
} from "@/components/wellness/ui";
import { documentsOf } from "@/features/wellness/model";
import { useWellness } from "@/features/wellness/provider";
import { useAppTheme, useAppThemeStyles } from "@/theme/app-theme";
import { strings } from '@/i18n';

const s = strings({
  pt: { yours: 'Os teus treinos', organise: 'Organiza exercícios, séries e repetições.', newWorkout: 'Criar novo treino', build: 'Monta os teus treinos', first: 'Criar primeiro treino', another: 'Criar outra divisão +' },
  en: { yours: 'Your workouts', organise: 'Organise exercises, sets and reps.', newWorkout: 'Create a new workout', build: 'Build your workouts', first: 'Create first workout', another: 'Create another split +' },
  es: { yours: 'Tus entrenamientos', organise: 'Organiza ejercicios, series y repeticiones.', newWorkout: 'Crear entrenamiento', build: 'Crea tus entrenamientos', first: 'Crear primer entrenamiento', another: 'Crear otra rutina +' },
  fr: { yours: 'Tes entraînements', organise: 'Organise exercices, séries et répétitions.', newWorkout: 'Créer un entraînement', build: 'Construis tes entraînements', first: 'Créer mon premier entraînement', another: 'Créer une autre séance +' },
  de: { yours: 'Deine Trainings', organise: 'Plane Übungen, Sätze und Wiederholungen.', newWorkout: 'Neues Training erstellen', build: 'Stell deine Trainings zusammen', first: 'Erstes Training erstellen', another: 'Weiteren Split erstellen +' },
  it: { yours: 'I tuoi allenamenti', organise: 'Organizza esercizi, serie e ripetizioni.', newWorkout: 'Crea un nuovo allenamento', build: 'Componi i tuoi allenamenti', first: 'Crea il primo allenamento', another: 'Crea un’altra scheda +' },
});

export function StrengthDashboardContent() {
  const theme = useAppTheme();
  const ui = useAppThemeStyles(wellnessUiBase);
  const state = useWellness();
  const routines = documentsOf(state.documents, "routine");

  function createWorkout() {
    router.push("/strength/routine");
  }

  function openWorkout(id: string) {
    router.push({ pathname: "/strength/routine-view", params: { id } });
  }

  return (
    <>
      <View style={{ flex: 1, gap: 18 }}>
        <View style={ui.between}>
          <View style={{ flex: 1, gap: 4 }}>
            <Text style={ui.section}>{s.yours}</Text>
            {routines.length > 0 && (
              <Text style={ui.tiny}>
                {s.organise}
              </Text>
            )}
          </View>
          {routines.length > 0 && (
            <AddIconButton
              accessibilityLabel={s.newWorkout}
              onPress={createWorkout}
            />
          )}
        </View>

        {routines.length === 0 ? (
          <View
            style={{
              flex: 1,
              alignItems: "center",
              paddingHorizontal: 24,
              paddingVertical: 20,
              justifyContent: "center",
              gap: 12,
            }}
          >
            <PhonePreview screen="strength" />
            <Text
              style={{
                color: theme.text,
                fontSize: 21,
                fontWeight: "600",
                letterSpacing: -0.5,
                textAlign: "center",
              }}
            >
              {s.build}
            </Text>
            <Text style={[ui.secondary, { textAlign: "center", maxWidth: 260 }]}>
              {s.organise}
            </Text>
            <PrimaryAction
              label={s.first}
              icon="add-outline"
              onPress={createWorkout}
            />
          </View>
        ) : (
          <View>
            {routines.map((routine) => (
              <RoutineCard key={routine.id} routine={routine} onPress={() => openWorkout(routine.id)} />
            ))}
            <SmallButton
              label={s.another}
              onPress={createWorkout}
            />
          </View>
        )}
      </View>
      <ErrorText text={state.error} />
    </>
  );
}
