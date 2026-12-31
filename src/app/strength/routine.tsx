import { useState } from "react";
import { Alert, Pressable, ScrollView, Text, TextInput, View } from "react-native";
import Ionicons from "@expo/vector-icons/Ionicons";
import { router, useLocalSearchParams } from "expo-router";
import { goBack } from '@/lib/go-back';
import { randomUUID } from "expo-crypto";
import { LOCAL_EXERCISES, searchExercises } from "@/features/strength/repdb";
import {
  emptySet,
  type Exercise,
  type SessionExercise,
} from "@/features/strength/model";
import { useWellness } from "@/features/wellness/provider";
import { documentsOf, type WellnessDocument } from "@/features/wellness/model";
import {
  changeDocument,
  saveDocument,
  removeDocument,
} from "@/features/wellness/store";
import { RoutineExerciseEditor } from "@/components/wellness/routine-exercise-editor";
import { ExerciseThumbnail } from "@/components/wellness/exercise-thumbnail";
import { PrimaryAction } from "@/components/activity/ui";
import { useAppTheme, useAppThemeStyles, inputText } from "@/theme/app-theme";

import {
  ErrorText,
  AddIconButton,
  Field,
  SmallButton,
  WellnessScreen,
  ui as wellnessUiBase,
  useWellnessAction,
} from "@/components/wellness/ui";
import { locale, strings } from '@/i18n';
import { equipmentLabel, muscleLabel } from "@/features/strength/labels";

const s = strings({
  pt: { workout: 'Treino', loading: 'A carregar…', notFound: 'Não foi possível encontrar este treino.', removeTitle: 'Remover exercício?', removeBody: 'As séries deste exercício serão removidas do treino.', cancel: 'Cancelar', remove: 'Remover', edit: 'Editar treino', create: 'Criar treino', name: 'Nome do treino', example: 'Ex.: Treino A', muscle: 'Músculo', equipment: 'Equipamento', search: 'Pesquisar exercício', repsAndLoad: 'Repetições e carga', reps: 'Repetições', distanceAndTime: 'Distância e tempo', duration: 'Duração', added: (name: string) => `${name} já adicionado`, addNamed: (name: string) => `Adicionar ${name}`, none: 'Não encontrámos exercícios com estes critérios.', more: 'Ver mais exercícios', yours: 'O teu treino', toggle: (open: boolean, name: string) => `${open ? 'Fechar' : 'Editar'} ${name}`, sets: (n: number) => `${n} ${n === 1 ? 'série' : 'séries'}`, moveUp: (name: string) => `Mover ${name} para cima`, moveDown: (name: string) => `Mover ${name} para baixo`, removeNamed: (name: string) => `Remover ${name} do treino`, save: 'Guardar treino', nameIt: 'Dá um nome ao treino.', addOne: 'Adiciona pelo menos um exercício.', delete: 'Eliminar treino', deleteTitle: 'Eliminar treino?', deleteBody: 'O treino deixa de aparecer na tua lista.', confirmDelete: 'Eliminar' },
  en: { workout: 'Workout', loading: 'Loading…', notFound: 'Could not find this workout.', removeTitle: 'Remove exercise?', removeBody: 'The sets of this exercise will be removed from the workout.', cancel: 'Cancel', remove: 'Remove', edit: 'Edit workout', create: 'Create workout', name: 'Workout name', example: 'E.g. Workout A', muscle: 'Muscle', equipment: 'Equipment', search: 'Search exercises', repsAndLoad: 'Reps and load', reps: 'Reps', distanceAndTime: 'Distance and time', duration: 'Duration', added: (name: string) => `${name} already added`, addNamed: (name: string) => `Add ${name}`, none: 'No exercises match these filters.', more: 'See more exercises', yours: 'Your workout', toggle: (open: boolean, name: string) => `${open ? 'Close' : 'Edit'} ${name}`, sets: (n: number) => `${n} ${n === 1 ? 'set' : 'sets'}`, moveUp: (name: string) => `Move ${name} up`, moveDown: (name: string) => `Move ${name} down`, removeNamed: (name: string) => `Remove ${name} from the workout`, save: 'Save workout', nameIt: 'Give the workout a name.', addOne: 'Add at least one exercise.', delete: 'Delete workout', deleteTitle: 'Delete workout?', deleteBody: 'The workout will no longer appear in your list.', confirmDelete: 'Delete' },
  es: { workout: 'Entrenamiento', loading: 'Cargando…', notFound: 'No se ha podido encontrar este entrenamiento.', removeTitle: '¿Quitar ejercicio?', removeBody: 'Las series de este ejercicio se quitarán del entrenamiento.', cancel: 'Cancelar', remove: 'Quitar', edit: 'Editar entrenamiento', create: 'Crear entrenamiento', name: 'Nombre del entrenamiento', example: 'Ej.: Entrenamiento A', muscle: 'Músculo', equipment: 'Material', search: 'Buscar ejercicio', repsAndLoad: 'Repeticiones y carga', reps: 'Repeticiones', distanceAndTime: 'Distancia y tiempo', duration: 'Duración', added: (name: string) => `${name} ya añadido`, addNamed: (name: string) => `Añadir ${name}`, none: 'No hemos encontrado ejercicios con estos criterios.', more: 'Ver más ejercicios', yours: 'Tu entrenamiento', toggle: (open: boolean, name: string) => `${open ? 'Cerrar' : 'Editar'} ${name}`, sets: (n: number) => `${n} ${n === 1 ? 'serie' : 'series'}`, moveUp: (name: string) => `Subir ${name}`, moveDown: (name: string) => `Bajar ${name}`, removeNamed: (name: string) => `Quitar ${name} del entrenamiento`, save: 'Guardar entrenamiento', nameIt: 'Ponle un nombre al entrenamiento.', addOne: 'Añade al menos un ejercicio.', delete: 'Eliminar entrenamiento', deleteTitle: '¿Eliminar entrenamiento?', deleteBody: 'El entrenamiento dejará de aparecer en tu lista.', confirmDelete: 'Eliminar' },
  fr: { workout: 'Entraînement', loading: 'Chargement…', notFound: 'Impossible de trouver cet entraînement.', removeTitle: 'Retirer l’exercice ?', removeBody: 'Les séries de cet exercice seront retirées de l’entraînement.', cancel: 'Annuler', remove: 'Retirer', edit: 'Modifier l’entraînement', create: 'Créer un entraînement', name: 'Nom de l’entraînement', example: 'Ex. : Séance A', muscle: 'Muscle', equipment: 'Matériel', search: 'Rechercher un exercice', repsAndLoad: 'Répétitions et charge', reps: 'Répétitions', distanceAndTime: 'Distance et temps', duration: 'Durée', added: (name: string) => `${name} déjà ajouté`, addNamed: (name: string) => `Ajouter ${name}`, none: 'Aucun exercice ne correspond à ces critères.', more: 'Voir plus d’exercices', yours: 'Ton entraînement', toggle: (open: boolean, name: string) => `${open ? 'Fermer' : 'Modifier'} ${name}`, sets: (n: number) => `${n} ${n === 1 ? 'série' : 'séries'}`, moveUp: (name: string) => `Monter ${name}`, moveDown: (name: string) => `Descendre ${name}`, removeNamed: (name: string) => `Retirer ${name} de l’entraînement`, save: 'Enregistrer l’entraînement', nameIt: 'Donne un nom à l’entraînement.', addOne: 'Ajoute au moins un exercice à ton entraînement.', delete: 'Supprimer l’entraînement', deleteTitle: 'Supprimer l’entraînement ?', deleteBody: 'L’entraînement n’apparaîtra plus dans ta liste.', confirmDelete: 'Supprimer' },
  de: { workout: 'Training', loading: 'Wird geladen…', notFound: 'Dieses Training wurde nicht gefunden.', removeTitle: 'Übung entfernen?', removeBody: 'Die Sätze dieser Übung werden aus dem Training entfernt.', cancel: 'Abbrechen', remove: 'Entfernen', edit: 'Training bearbeiten', create: 'Training erstellen', name: 'Name des Trainings', example: 'z. B. Training A', muscle: 'Muskel', equipment: 'Ausrüstung', search: 'Übung suchen', repsAndLoad: 'Wiederholungen und Gewicht', reps: 'Wiederholungen', distanceAndTime: 'Distanz und Zeit', duration: 'Dauer', added: (name: string) => `${name} bereits hinzugefügt`, addNamed: (name: string) => `${name} hinzufügen`, none: 'Keine Übungen mit diesen Filtern gefunden.', more: 'Mehr Übungen anzeigen', yours: 'Dein Training', toggle: (open: boolean, name: string) => `${name} ${open ? 'schließen' : 'bearbeiten'}`, sets: (n: number) => `${n} ${n === 1 ? 'Satz' : 'Sätze'}`, moveUp: (name: string) => `${name} nach oben verschieben`, moveDown: (name: string) => `${name} nach unten verschieben`, removeNamed: (name: string) => `${name} aus dem Training entfernen`, save: 'Training speichern', nameIt: 'Gib dem Training einen Namen.', addOne: 'Füge mindestens eine Übung hinzu.', delete: 'Training löschen', deleteTitle: 'Training löschen?', deleteBody: 'Das Training erscheint nicht mehr in deiner Liste.', confirmDelete: 'Löschen' },
  it: { workout: 'Allenamento', loading: 'Caricamento…', notFound: 'Impossibile trovare questo allenamento.', removeTitle: 'Rimuovere l’esercizio?', removeBody: 'Le serie di questo esercizio verranno rimosse dall’allenamento.', cancel: 'Annulla', remove: 'Rimuovi', edit: 'Modifica allenamento', create: 'Crea allenamento', name: 'Nome dell’allenamento', example: 'Es.: Allenamento A', muscle: 'Muscolo', equipment: 'Attrezzatura', search: 'Cerca esercizio', repsAndLoad: 'Ripetizioni e carico', reps: 'Ripetizioni', distanceAndTime: 'Distanza e tempo', duration: 'Durata', added: (name: string) => `${name} già aggiunto`, addNamed: (name: string) => `Aggiungi ${name}`, none: 'Nessun esercizio con questi criteri.', more: 'Vedi altri esercizi', yours: 'Il tuo allenamento', toggle: (open: boolean, name: string) => `${open ? 'Chiudi' : 'Modifica'} ${name}`, sets: (n: number) => `${n} serie`, moveUp: (name: string) => `Sposta ${name} su`, moveDown: (name: string) => `Sposta ${name} giù`, removeNamed: (name: string) => `Rimuovi ${name} dall’allenamento`, save: 'Salva allenamento', nameIt: 'Dai un nome all’allenamento.', addOne: 'Aggiungi almeno un esercizio.', delete: 'Elimina allenamento', deleteTitle: 'Eliminare l’allenamento?', deleteBody: 'L’allenamento non comparirà più nel tuo elenco.', confirmDelete: 'Elimina' },
});

// The most used first, the rest by name.
const MUSCLE_ORDER = [
  "Peito", "Costas", "Ombros", "Bíceps", "Tríceps", "Quadríceps",
  "Posteriores", "Glúteos", "Gémeos", "Core", "Lombar", "Trapézio",
  "Antebraços", "Corpo inteiro",
];
const EQUIPMENT_ORDER = [
  "Barra", "Halteres", "Máquina", "Cabos", "Peso corporal", "Kettlebell",
  "Elástico",
];
const options = (values: string[], preferred: string[], label: (value: string) => string) => {
  const place = (value: string) => preferred.includes(value) ? preferred.indexOf(value) : preferred.length;
  return ["Todos", ...[...new Set(values)].sort((a, b) => place(a) - place(b) || label(a).localeCompare(label(b), locale))];
};
const MUSCLES = options(LOCAL_EXERCISES.map((exercise) => exercise.muscle), MUSCLE_ORDER, muscleLabel);
const EQUIPMENT = options(LOCAL_EXERCISES.map((exercise) => exercise.equipment), EQUIPMENT_ORDER, equipmentLabel);

export default function RoutineScreen() {
  const ui = useAppThemeStyles(wellnessUiBase);
  const { id } = useLocalSearchParams<{ id?: string }>();
  const state = useWellness();
  const found = documentsOf(state.documents, "routine").find((item) => item.id === id);
  // Keep showing the workout while the screen closes after deleting it, instead of "not found".
  const [last, setLast] = useState(found);
  if (found && found !== last) setLast(found);
  const routine = found ?? (last?.id === id ? last : undefined);

  if (id && !routine) {
    return (
      <WellnessScreen title={s.workout}>
        <Text style={ui.secondary}>
          {state.loading ? s.loading : s.notFound}
        </Text>
      </WellnessScreen>
    );
  }

  return <RoutineEditor key={id ?? "new"} routine={routine} />;
}

function FilterRow({ title, options, label, value, onChange }: { title: string; options: string[]; label: (value: string) => string; value: string; onChange: (value: string) => void }) {
  const ui = useAppThemeStyles(wellnessUiBase);
  return (
    <View style={{ gap: 8 }}>
      <Text style={ui.label}>{title}</Text>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginVertical: -12, marginHorizontal: -8, flexGrow: 0 }} contentContainerStyle={{ gap: 8, paddingVertical: 12, paddingHorizontal: 8 }}>
        {options.map((option) => (
          <SmallButton key={option} label={label(option)} selected={option === value} onPress={() => onChange(option)} />
        ))}
      </ScrollView>
    </View>
  );
}

function RoutineEditor({ routine }: { routine?: WellnessDocument<"routine"> }) {
  const theme = useAppTheme();
  const ui = useAppThemeStyles(wellnessUiBase);
  const action = useWellnessAction();
  const [name, setName] = useState(routine?.data.name ?? "");
  const [selectedExercises, setSelectedExercises] = useState<SessionExercise[]>(
    () => routine?.data.exercises ?? [],
  );
  const [query, setQuery] = useState("");
  const [muscle, setMuscle] = useState("Todos");
  const [equipment, setEquipment] = useState("Todos");
  const [limit, setLimit] = useState(8);
  const [expandedExerciseId, setExpandedExerciseId] = useState<string | null>(null);
  const chosenIds = new Set(selectedExercises.map((item) => item.exercise.id));
  const results = searchExercises(query).filter(
    (exercise) =>
      (muscle === "Todos" || exercise.muscle === muscle) &&
      (equipment === "Todos" || exercise.equipment === equipment),
  );

  function addExercise(exercise: Exercise) {
    if (chosenIds.has(exercise.id)) return;
    setSelectedExercises((current) => [
      ...current,
      {
        id: randomUUID(),
        exercise,
        sets: [emptySet(randomUUID()), emptySet(randomUUID()), emptySet(randomUUID())],
        restSec: 90,
        superset: "",
        notes: "",
      },
    ]);
  }

  function updateExercise(id: string, change: (item: SessionExercise) => SessionExercise) {
    setSelectedExercises((current) => current.map((item) => item.id === id ? change(item) : item));
  }

  function removeExercise(exercise: SessionExercise) {
    Alert.alert(s.removeTitle, s.removeBody, [
      { text: s.cancel, style: "cancel" },
      {
        text: s.remove,
        style: "destructive",
        onPress: () => {
          setSelectedExercises((current) => current.filter((item) => item.id !== exercise.id));
          setExpandedExerciseId((current) => current === exercise.id ? null : current);
        },
      },
    ]);
  }

  return (
    <WellnessScreen
      title={routine ? s.edit : s.create}
    >
      <Field
        label={s.name}
        value={name}
        onChange={setName}
        placeholder={s.example}
      />

      <FilterRow title={s.muscle} options={MUSCLES} label={muscleLabel} value={muscle} onChange={(value) => { setMuscle(value); setLimit(8); }} />
      <FilterRow title={s.equipment} options={EQUIPMENT} label={equipmentLabel} value={equipment} onChange={(value) => { setEquipment(value); setLimit(8); }} />

      <View style={[ui.input, { flexDirection: "row", alignItems: "center", gap: 10, paddingVertical: 0 }]}>
        <Ionicons name="search-outline" size={20} color={theme.secondaryText} />
        <TextInput
          accessibilityLabel={s.search}
          value={query}
          onChangeText={(value) => {
            setQuery(value);
            setLimit(8);
          }}
          placeholder={s.search}
          placeholderTextColor={theme.placeholder}
          returnKeyType="search"
          style={{ flex: 1, color: theme.text, fontSize: 15, minHeight: 50, paddingVertical: 12, ...inputText }}
        />
      </View>

      <View style={{ gap: 10 }}>
        {results.slice(0, limit).map((exercise) => {
          const added = chosenIds.has(exercise.id);
          const mode = exercise.mode === "load-reps"
            ? s.repsAndLoad
            : exercise.mode === "reps"
              ? s.reps
              : exercise.mode === "distance-time"
                ? s.distanceAndTime
                : s.duration;
          return (
            <View
              key={exercise.id}
              style={[ui.card, {
                minHeight: 70,
                flexDirection: "row",
                alignItems: "center",
                gap: 12,
                paddingVertical: 10,
                paddingHorizontal: 12,
              }]}
            >
              <ExerciseThumbnail exercise={exercise} size={54} />
              <View style={{ flex: 1, gap: 3 }}>
                <Text numberOfLines={1} style={{ color: theme.text, fontSize: 14, fontWeight: "500" }}>
                  {exercise.name}
                </Text>
                <Text style={ui.tiny}>{muscleLabel(exercise.muscle)} · {equipmentLabel(exercise.equipment)} · {mode}</Text>
              </View>
              <AddIconButton
                accessibilityLabel={added ? s.added(exercise.name) : s.addNamed(exercise.name)}
                disabled={added}
                selected={added}
                onPress={() => addExercise(exercise)}
              />
            </View>
          );
        })}
        {!results.length && (
          <Text style={[ui.secondary, { paddingVertical: 28, textAlign: "center" }]}>
            {s.none}
          </Text>
        )}
      </View>
      {results.length > limit && (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={s.more}
          onPress={() => setLimit(limit + 8)}
          style={{ minHeight: 42, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 7 }}
        >
          <Text style={{ color: theme.secondaryText, fontSize: 13, fontWeight: "500" }}>
            {s.more}
          </Text>
          <Ionicons name="chevron-down" size={16} color={theme.secondaryText} />
        </Pressable>
      )}

      {!!selectedExercises.length && (
        <View style={{ gap: 12, paddingTop: 8 }}>
          <View style={ui.between}>
            <Text style={ui.section}>{s.yours}</Text>
          </View>
          {selectedExercises.map((item, index) => {
            const expanded = expandedExerciseId === item.id;
            const move = (direction: -1 | 1) => {
              setSelectedExercises((current) => {
                const target = index + direction;
                if (target < 0 || target >= current.length) return current;
                const next = [...current];
                [next[index], next[target]] = [next[target], next[index]];
                return next;
              });
            };
            return (
              <View key={item.id} style={[ui.card, { gap: 8, paddingVertical: 8, paddingHorizontal: 12 }]}>
                <View style={{ minHeight: 58, flexDirection: "row", alignItems: "center", gap: 10 }}>
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel={s.toggle(expanded, item.exercise.name)}
                    accessibilityState={{ expanded }}
                    onPress={() => setExpandedExerciseId(expanded ? null : item.id)}
                    style={{ flex: 1, minHeight: 58, flexDirection: "row", alignItems: "center", gap: 10 }}
                  >
                    <ExerciseThumbnail exercise={item.exercise} size={44} />
                    <View style={{ flex: 1, gap: 3 }}>
                      <Text numberOfLines={1} style={{ color: theme.text, fontSize: 14, fontWeight: "500" }}>
                        {index + 1}. {item.exercise.name}
                      </Text>
                      <Text style={ui.tiny}>{s.sets(item.sets.length)}</Text>
                    </View>
                    <Ionicons name={expanded ? "chevron-up" : "chevron-down"} size={18} color={theme.secondaryText} />
                  </Pressable>
                  <View style={{ flexDirection: "row", gap: 2 }}>
                    <Pressable
                      accessibilityRole="button"
                      accessibilityLabel={s.moveUp(item.exercise.name)}
                      accessibilityState={{ disabled: index === 0 }}
                      disabled={index === 0}
                      onPress={() => move(-1)}
                      hitSlop={8}
                      style={{ width: 30, height: 36, alignItems: "center", justifyContent: "center", opacity: index === 0 ? 0.3 : 1 }}
                    >
                      <Ionicons name="arrow-up" size={16} color={theme.secondaryText} />
                    </Pressable>
                    <Pressable
                      accessibilityRole="button"
                      accessibilityLabel={s.moveDown(item.exercise.name)}
                      accessibilityState={{ disabled: index === selectedExercises.length - 1 }}
                      disabled={index === selectedExercises.length - 1}
                      onPress={() => move(1)}
                      hitSlop={8}
                      style={{ width: 30, height: 36, alignItems: "center", justifyContent: "center", opacity: index === selectedExercises.length - 1 ? 0.3 : 1 }}
                    >
                      <Ionicons name="arrow-down" size={16} color={theme.secondaryText} />
                    </Pressable>
                    <Pressable
                      accessibilityRole="button"
                      accessibilityLabel={s.removeNamed(item.exercise.name)}
                      onPress={() => removeExercise(item)}
                      hitSlop={8}
                      style={{ width: 30, height: 36, alignItems: "center", justifyContent: "center" }}
                    >
                      <Ionicons name="close" size={17} color={theme.secondaryText} />
                    </Pressable>
                  </View>
                </View>
                {expanded && (
                  <RoutineExerciseEditor
                    exercise={item}
                    onChange={(change) => updateExercise(item.id, change)}
                  />
                )}
              </View>
            );
          })}
        </View>
      )}

      <ErrorText text={action.error} />
      <View style={{ gap: 8 }}>
        <PrimaryAction
          disabled={action.busy}
          label={routine ? s.save : s.create}
          onPress={() =>
            void action.run(async (owner) => {
              if (!name.trim()) throw new Error(s.nameIt);
              if (!selectedExercises.length) throw new Error(s.addOne);

              if (routine) {
                await changeDocument(routine.id, owner, "routine", () => ({
                  name: name.trim(),
                  exercises: selectedExercises,
                }));
              } else {
                await saveDocument(owner, "routine", {
                  name: name.trim(),
                  exercises: selectedExercises,
                });
              }
              goBack();
            })
          }
        />
        {routine && (
          <SmallButton
            large
            label={s.delete}
            disabled={action.busy}
            onPress={() =>
              Alert.alert(s.deleteTitle, s.deleteBody, [
                { text: s.cancel, style: "cancel" },
                {
                  text: s.confirmDelete,
                  style: "destructive",
                  onPress: () =>
                    void action.run(async (owner) => {
                      await removeDocument(routine.id, owner);
                      router.dismissTo("/(tabs)/activity");
                    }),
                },
              ])
            }
          />
        )}
      </View>
    </WellnessScreen>
  );
}
