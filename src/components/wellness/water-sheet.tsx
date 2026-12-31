import { useState } from "react";
import { KeyboardAvoidingView, Modal, Pressable, StyleSheet, Text, TextInput, View } from "react-native";
import Ionicons from "@expo/vector-icons/Ionicons";
import { PrimaryAction } from "@/components/activity/ui";
import { appTheme as theme, useAppTheme, useAppThemeStyles, inputText, softButton, softFinish, softPrimary } from "@/theme/app-theme";
import { locale, strings } from '@/i18n';

const s = strings({
  pt: {
    close: "Fechar",
    water: "Água",
    inputLabel: "Quantidade de água em mililitros",
    millilitres: (n: number) => `${n} mililitros`,
    add: "Adicionar",
    remove: "Retirar",
  },
  en: {
    close: "Close",
    water: "Water",
    inputLabel: "Amount of water in millilitres",
    millilitres: (n: number) => `${n} millilitres`,
    add: "Add",
    remove: "Remove",
  },
  es: {
    close: "Cerrar",
    water: "Agua",
    inputLabel: "Cantidad de agua en mililitros",
    millilitres: (n: number) => `${n} mililitros`,
    add: "Añadir",
    remove: "Quitar",
  },
  fr: {
    close: "Fermer",
    water: "Eau",
    inputLabel: "Quantité d'eau en millilitres",
    millilitres: (n: number) => `${n} millilitres`,
    add: "Ajouter",
    remove: "Retirer",
  },
  de: {
    close: "Schließen",
    water: "Wasser",
    inputLabel: "Wassermenge in Millilitern",
    millilitres: (n: number) => `${n} Milliliter`,
    add: "Hinzufügen",
    remove: "Entfernen",
  },
  it: {
    close: "Chiudi",
    water: "Acqua",
    inputLabel: "Quantità d'acqua in millilitri",
    millilitres: (n: number) => `${n} millilitri`,
    add: "Aggiungi",
    remove: "Togli",
  },
});

const PRESETS = [200, 250, 500, 1000];

/** Bottom sheet to add any amount of water. Mounted only while open, so it always starts at 250 ml. */
export function WaterSheet({ totalMl, goalMl, onAdd, onRemove, onClose }: {
  totalMl: number;
  goalMl: number | null;
  onAdd: (ml: number) => void;
  onRemove: (ml: number) => void;
  onClose: () => void;
}) {
  const theme = useAppTheme();
  const styles = useAppThemeStyles(baseStyles);
  const [value, setValue] = useState("250");
  const ml = Number(value);
  const valid = ml > 0 && ml <= 5000;

  return (
    <Modal visible transparent animationType="slide" onRequestClose={onClose}>
      <KeyboardAvoidingView behavior="padding" style={styles.overlay}>
        <Pressable accessibilityRole="button" accessibilityLabel={s.close} onPress={onClose} style={StyleSheet.absoluteFill} />
        <View style={styles.sheet}>
          <View style={styles.header}>
            <View style={styles.headerCopy}>
              <Text style={styles.title}>{s.water}</Text>
              <Text style={styles.total}>{totalMl} ml{goalMl ? ` / ${(goalMl / 1000).toLocaleString(locale, { minimumFractionDigits: 1 })} L` : ""}</Text>
            </View>
            <Pressable accessibilityRole="button" accessibilityLabel={s.close} hitSlop={12} onPress={onClose}>
              <Ionicons name="close" size={24} color={theme.secondaryText} />
            </Pressable>
          </View>

          <View style={styles.field}>
            <TextInput
              accessibilityLabel={s.inputLabel}
              selectTextOnFocus
              keyboardType="number-pad"
              maxLength={4}
              value={value}
              onChangeText={(text) => setValue(text.replace(/\D/g, ""))}
              selectionColor={theme.text}
              style={styles.input}
            />
            <Text style={styles.unit}>ml</Text>
          </View>

          <View style={styles.presets}>
            {PRESETS.map((preset) => {
              const selected = ml === preset;
              return (
                <Pressable
                  key={preset}
                  accessibilityRole="button"
                  accessibilityLabel={s.millilitres(preset)}
                  accessibilityState={{ selected }}
                  onPress={() => setValue(String(preset))}
                  style={[styles.preset, selected && { backgroundColor: theme.primary, ...softFinish(theme, softPrimary) }]}
                >
                  <Text style={[styles.presetText, selected && { color: theme.onPrimary }]}>{preset === 1000 ? "1 L" : preset}</Text>
                </Pressable>
              );
            })}
          </View>

          <PrimaryAction label={s.add} icon={null} disabled={!valid} onPress={() => { onAdd(ml); onClose(); }} />
          <Pressable
            accessibilityRole="button"
            accessibilityState={{ disabled: !valid || totalMl <= 0 }}
            disabled={!valid || totalMl <= 0}
            onPress={() => { onRemove(ml); onClose(); }}
            style={({ pressed }) => [styles.remove, (pressed || !valid || totalMl <= 0) && styles.faded]}
          >
            <Text style={styles.removeText}>{s.remove}{valid ? ` ${ml} ml` : ""}</Text>
          </Pressable>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const baseStyles = StyleSheet.create({
  overlay: { flex: 1, justifyContent: "flex-end", backgroundColor: "rgba(16, 18, 22, 0.28)" },
  sheet: { paddingHorizontal: 22, paddingTop: 22, paddingBottom: 22, gap: 14, borderTopLeftRadius: 38, borderTopRightRadius: 38, backgroundColor: theme.surface },
  header: { flexDirection: "row", alignItems: "center", gap: 12 },
  headerCopy: { flex: 1, gap: 3 },
  title: { color: theme.text, fontSize: 18, fontWeight: "600", letterSpacing: -0.4 },
  total: { color: theme.secondaryText, fontSize: 13 },
  field: { ...softButton, backgroundColor: theme.surface, borderRadius: 22, minHeight: 84, paddingHorizontal: 22, flexDirection: "row", alignItems: "center", justifyContent: "flex-end", gap: 8 },
  input: { ...inputText, flex: 1, textAlign: "right", color: theme.text, fontSize: 38, fontWeight: "600", fontVariant: ["tabular-nums"] },
  unit: { color: theme.secondaryText, fontSize: 15, fontWeight: "500" },
  presets: { flexDirection: "row", gap: 10 },
  preset: { ...softButton, backgroundColor: theme.surface, flex: 1, minHeight: 50, borderRadius: 999, alignItems: "center", justifyContent: "center" },
  remove: { ...softButton, backgroundColor: theme.surface, minHeight: 50, borderRadius: 999, alignItems: "center", justifyContent: "center" },
  removeText: { color: theme.text, fontSize: 14, fontWeight: "600" },
  faded: { opacity: 0.5 },
  presetText: { color: theme.text, fontSize: 15, fontWeight: "600" },
});
