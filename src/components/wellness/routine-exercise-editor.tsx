import { useState } from "react";
import { Pressable, Text, TextInput, View } from "react-native";
import Ionicons from "@expo/vector-icons/Ionicons";
import { emptySet, type SessionExercise, type StrengthSet } from "@/features/strength/model";
import { randomUUID } from "expo-crypto";
import { ui } from "./ui";
import { useAppTheme, themes, softButton, softFinish, inputText, insetField } from "@/theme/app-theme";
import { strings, typedNumber } from '@/i18n';

const s = strings({
  pt: { columns: { KG: 'KG', REPS: 'REPS', SEG: 'SEG', M: 'M' } as Record<string, string>, sec: 'seg', setValue: (name: string, n: number, column: string) => `${name}, série ${n}, ${column}`, removeSet: (n: number, name: string) => `Remover série ${n} de ${name}`, addSetTo: (name: string) => `Adicionar série a ${name}`, addSet: 'Adicionar série', rest: 'Descanso', restMinutes: (name: string) => `Minutos de descanso para ${name}`, restSeconds: (name: string) => `Segundos de descanso para ${name}` },
  en: { columns: { KG: 'KG', REPS: 'REPS', SEG: 'SEC', M: 'M' }, sec: 'sec', setValue: (name: string, n: number, column: string) => `${name}, set ${n}, ${column}`, removeSet: (n: number, name: string) => `Remove set ${n} from ${name}`, addSetTo: (name: string) => `Add a set to ${name}`, addSet: 'Add set', rest: 'Rest', restMinutes: (name: string) => `Rest minutes for ${name}`, restSeconds: (name: string) => `Rest seconds for ${name}` },
  es: { columns: { KG: 'KG', REPS: 'REPS', SEG: 'SEG', M: 'M' }, sec: 's', setValue: (name: string, n: number, column: string) => `${name}, serie ${n}, ${column}`, removeSet: (n: number, name: string) => `Quitar la serie ${n} de ${name}`, addSetTo: (name: string) => `Añadir serie a ${name}`, addSet: 'Añadir serie', rest: 'Descanso', restMinutes: (name: string) => `Minutos de descanso para ${name}`, restSeconds: (name: string) => `Segundos de descanso para ${name}` },
  fr: { columns: { KG: 'KG', REPS: 'RÉPS', SEG: 'SEC', M: 'M' }, sec: 's', setValue: (name: string, n: number, column: string) => `${name}, série ${n}, ${column}`, removeSet: (n: number, name: string) => `Retirer la série ${n} de ${name}`, addSetTo: (name: string) => `Ajouter une série à ${name}`, addSet: 'Ajouter une série', rest: 'Repos', restMinutes: (name: string) => `Minutes de repos pour ${name}`, restSeconds: (name: string) => `Secondes de repos pour ${name}` },
  de: { columns: { KG: 'KG', REPS: 'WDH.', SEG: 'SEK.', M: 'M' }, sec: 'Sek.', setValue: (name: string, n: number, column: string) => `${name}, Satz ${n}, ${column}`, removeSet: (n: number, name: string) => `Satz ${n} von ${name} entfernen`, addSetTo: (name: string) => `Satz zu ${name} hinzufügen`, addSet: 'Satz hinzufügen', rest: 'Pause', restMinutes: (name: string) => `Pausenminuten für ${name}`, restSeconds: (name: string) => `Pausensekunden für ${name}` },
  it: { columns: { KG: 'KG', REPS: 'REPS', SEG: 'SEC', M: 'M' }, sec: 'sec', setValue: (name: string, n: number, column: string) => `${name}, serie ${n}, ${column}`, removeSet: (n: number, name: string) => `Rimuovi la serie ${n} da ${name}`, addSetTo: (name: string) => `Aggiungi una serie a ${name}`, addSet: 'Aggiungi serie', rest: 'Recupero', restMinutes: (name: string) => `Minuti di recupero per ${name}`, restSeconds: (name: string) => `Secondi di recupero per ${name}` },
});

export function RoutineExerciseEditor({
  exercise,
  onChange,
}: {
  exercise: SessionExercise;
  onChange: (change: (exercise: SessionExercise) => SessionExercise) => void;
}) {
  const theme = useAppTheme();
  const [optionsOpen, setOptionsOpen] = useState(false);
  const mode = exercise.exercise.mode;
  const columns = mode === "load-reps"
    ? ["KG", "REPS"]
    : mode === "reps"
      ? ["REPS"]
      : mode === "distance-time"
        ? ["SEG", "M"]
        : ["SEG"];

  function updateSet(setId: string, change: (set: StrengthSet) => StrengthSet) {
    onChange((item) => ({
      ...item,
      sets: item.sets.map((set) => set.id === setId ? change(set) : set),
    }));
  }

  function updateValue(set: StrengthSet, column: string, value: number | null) {
    updateSet(set.id, (current) => {
      if (column === "KG") return { ...current, loadKg: value };
      if (column === "REPS") return { ...current, reps: value };
      if (column === "M") return { ...current, distanceM: value };
      return { ...current, seconds: value };
    });
  }

  function getValue(set: StrengthSet, column: string) {
    if (column === "KG") return set.loadKg;
    if (column === "REPS") return set.reps;
    if (column === "M") return set.distanceM;
    return set.seconds;
  }

  return (
    <View style={{ marginLeft: 54, gap: 8, paddingBottom: 8 }}>
      <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
        <Text style={[ui.label, { width: 30, color: theme.secondaryText, textAlign: "center" }]}>#</Text>
        {columns.map((column) => (
          <Text key={column} style={[ui.label, { flex: 1, color: theme.secondaryText, textAlign: "center" }]}>
            {s.columns[column] ?? column}
          </Text>
        ))}
        <View style={{ width: 30 }} />
      </View>

      {exercise.sets.map((set, index) => (
        <View key={set.id} style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
          <Text style={{ width: 30, textAlign: "center", color: theme.secondaryText, fontSize: 14, fontVariant: ["tabular-nums"] }}>
            {index + 1}
          </Text>
          {columns.map((column) => (
            <RoutineSetInput
              key={column}
              accessibilityLabel={s.setValue(exercise.exercise.name, index + 1, s.columns[column] ?? column)}
              value={getValue(set, column)}
              onChange={(value) => updateValue(set, column, value)}
            />
          ))}
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={s.removeSet(index + 1, exercise.exercise.name)}
            disabled={exercise.sets.length <= 1}
            onPress={() => onChange((item) => ({ ...item, sets: item.sets.filter((current) => current.id !== set.id) }))}
            hitSlop={8}
            style={{ width: 30, height: 42, alignItems: "center", justifyContent: "center", opacity: exercise.sets.length <= 1 ? 0.25 : 1 }}
          >
            <Ionicons name="close" size={17} color={theme.secondaryText} />
          </Pressable>
        </View>
      ))}

      <Pressable
        accessibilityRole="button"
        accessibilityLabel={s.addSetTo(exercise.exercise.name)}
        onPress={() => onChange((item) => ({ ...item, sets: [...item.sets, emptySet(randomUUID())] }))}
        style={{ minHeight: 38, flexDirection: "row", alignItems: "center", gap: 6 }}
      >
        <Ionicons name="add" size={18} color={theme.secondaryText} />
        <Text style={{ color: theme.secondaryText, fontSize: 13, fontWeight: "500" }}>{s.addSet}</Text>
      </Pressable>

      <Pressable
        accessibilityRole="button"
        accessibilityState={{ expanded: optionsOpen }}
        onPress={() => setOptionsOpen(!optionsOpen)}
        style={{ minHeight: 38, flexDirection: "row", alignItems: "center", justifyContent: "space-between" }}
      >
        <Text style={{ color: theme.secondaryText, fontSize: 13, fontWeight: "500" }}>{s.rest}</Text>
        <Ionicons name={optionsOpen ? "chevron-up" : "chevron-down"} size={16} color={theme.secondaryText} />
      </Pressable>
      {optionsOpen && (
        <View style={[ui.input, insetField(theme), theme === themes.dark && { backgroundColor: "rgba(255,255,255,0.06)", borderColor: "rgba(255,255,255,0.10)" }, { minHeight: 50, paddingVertical: 0, flexDirection: "row", alignItems: "center", gap: 12 }]}>
            <DurationPart
              accessibilityLabel={s.restMinutes(exercise.exercise.name)}
              unit="min"
              value={Math.floor(exercise.restSec / 60)}
              onChange={(minutes) => {
                const restSec = (minutes ?? 0) * 60 + exercise.restSec % 60;
                if (restSec <= 3600) onChange((item) => ({ ...item, restSec }));
              }}
            />
            <DurationPart
              accessibilityLabel={s.restSeconds(exercise.exercise.name)}
              unit="sec"
              value={exercise.restSec % 60}
              onChange={(seconds) => {
                const restSec = Math.floor(exercise.restSec / 60) * 60 + (seconds ?? 0);
                if (restSec <= 3600) onChange((item) => ({ ...item, restSec }));
              }}
            />
        </View>
      )}
    </View>
  );
}

function RoutineSetInput({
  value,
  onChange,
  accessibilityLabel,
}: {
  value: number | null;
  onChange: (value: number | null) => void;
  accessibilityLabel: string;
}) {
  const theme = useAppTheme();
  const [draft, setDraft] = useState(value === null ? "" : typedNumber(value));

  return (
    <TextInput
      accessibilityLabel={accessibilityLabel}
      value={draft}
      onBlur={() => setDraft(value === null ? "" : typedNumber(value))}
      onChangeText={(raw) => {
        setDraft(raw);
        if (!raw.trim()) {
          onChange(null);
          return;
        }
        const parsed = Number(raw.replace(",", "."));
        if (Number.isFinite(parsed)) onChange(parsed);
      }}
      keyboardType="decimal-pad"
      placeholder="—"
      placeholderTextColor={theme.placeholder}
      selectTextOnFocus
      style={{
        flex: 1,
        minWidth: 0,
        height: 42,
        ...softFinish(theme, softButton),
        ...insetField(theme),
        borderRadius: 12,
        color: theme.text,
        fontSize: 15,
        ...inputText,
        textAlign: "center",
        fontVariant: ["tabular-nums"],
      }}
    />
  );
}

function DurationPart({
  value,
  unit,
  accessibilityLabel,
  onChange,
}: {
  value: number;
  unit: "min" | "sec";
  accessibilityLabel: string;
  onChange: (value: number | null) => void;
}) {
  const theme = useAppTheme();
  const [text, setText] = useState(String(value));
  const [focused, setFocused] = useState(false);

  return (
    <View style={{ flexDirection: "row", alignItems: "center", gap: 5 }}>
      <TextInput
        accessibilityLabel={accessibilityLabel}
        value={focused ? text : String(value)}
        onFocus={() => {
          setText(String(value));
          setFocused(true);
        }}
        onBlur={() => setFocused(false)}
        onChangeText={(nextText) => {
          setText(nextText);
          onChange(nextText.trim() ? Number(nextText) : null);
        }}
        keyboardType="number-pad"
        maxLength={3}
        selectTextOnFocus
        style={{ width: 34, minHeight: 44, padding: 0, color: theme.text, fontSize: 16, textAlign: "center", fontVariant: ["tabular-nums"] }}
      />
      <Text style={{ color: theme.secondaryText, fontSize: 12 }}>{unit === "sec" ? s.sec : unit}</Text>
    </View>
  );
}
