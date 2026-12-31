import { useEffect, useRef, useState, type ReactNode } from "react";
import {
  KeyboardAvoidingView,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { SafeAreaView, useSafeAreaInsets } from "react-native-safe-area-context";
import Ionicons from "@expo/vector-icons/Ionicons";
import { ActivityHeader, activityStyles as base } from "../activity/ui";
import { appTheme as theme, DARK_CARD, useAppTheme, useAppThemeStyles, softButton, softFinish, softPrimary } from "@/theme/app-theme";

import { useAuth } from "@/features/auth/provider";
import { useWellness } from "@/features/wellness/provider";
import { appMessage } from "@/lib/app-error";
import { strings, typedNumber } from '@/i18n';

const s = strings({
  pt: {
    cardio: "Cardio",
    strength: "Força",
    saveFailed: "Não foi possível guardar. Tenta novamente.",
  },
  en: {
    cardio: "Cardio",
    strength: "Strength",
    saveFailed: "Couldn't save. Try again.",
  },
  es: {
    cardio: "Cardio",
    strength: "Fuerza",
    saveFailed: "No se ha podido guardar. Inténtalo de nuevo.",
  },
  fr: {
    cardio: "Cardio",
    strength: "Force",
    saveFailed: "Impossible d'enregistrer. Réessaie.",
  },
  de: {
    cardio: "Cardio",
    strength: "Kraft",
    saveFailed: "Speichern nicht möglich. Versuch es noch einmal.",
  },
  it: {
    cardio: "Cardio",
    strength: "Forza",
    saveFailed: "Impossibile salvare. Riprova.",
  },
});

const uiBase = StyleSheet.create({
  ...base,
  between: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 12,
  },
  tiny: { fontSize: 11, color: theme.secondaryText, lineHeight: 17 },
  button: {
    minHeight: 44,
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 999,
    ...softButton,
    alignItems: "center",
    justifyContent: "center",
    flexDirection: "row",
    gap: 8,
  },
  buttonText: { fontSize: 13, color: theme.text, fontWeight: "500" },
  addIconButton: {
    width: 36,
    height: 36,
    borderRadius: 18,
    ...softButton,
    backgroundColor: theme.surface,
    borderWidth: 1,
    borderColor: theme.subtleBorder,
    shadowColor: "#000000",
    shadowOpacity: 0.06,
    shadowRadius: 1.5,
    shadowOffset: { width: 0, height: 2 },
    alignItems: "center",
    justifyContent: "center",
  },
  addIconButtonSelected: {
    backgroundColor: theme.primary,
  },
});
export { uiBase as ui };
export function WellnessScreen({
  title,
  children,
  action,
  footer,
  scrollToEndRequest,
  scrollEnabled = true,
  compact = false,
}: {
  title: string;
  children: ReactNode;
  footer?: ReactNode;
  scrollToEndRequest?: number;
  scrollEnabled?: boolean;
  /** More room for the content: the title closer to the top and the footer closer to the bottom edge. */
  compact?: boolean;
  action?: {
    icon: React.ComponentProps<typeof Ionicons>["name"];
    label: string;
    onPress: () => void;
  };
}) {
  const theme = useAppTheme();
  const ui = useAppThemeStyles(uiBase);
  const insets = useSafeAreaInsets();
  const scrollViewRef = useRef<ScrollView | null>(null);
  useEffect(() => {
    if (!scrollToEndRequest) return;
    const frame = requestAnimationFrame(() => {
      scrollViewRef.current?.scrollToEnd({ animated: true });
    });
    return () => cancelAnimationFrame(frame);
  }, [scrollToEndRequest]);
  return (
    <SafeAreaView style={ui.root} edges={compact ? ["top", "left", "right"] : ["top", "bottom", "left", "right"]}>
      <ActivityHeader title={title} back compact={compact} action={action} />
      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior="padding"
      >
        <ScrollView
          ref={scrollViewRef}
          scrollEnabled={scrollEnabled}
          style={{ flex: 1 }}
          contentContainerStyle={ui.content}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          {children}
        </ScrollView>
        {footer && (
          <View
            style={{
              paddingHorizontal: 20,
              paddingTop: 12,
              paddingBottom: compact ? Math.max(insets.bottom - 12, 12) : 12,
              borderTopWidth: StyleSheet.hairlineWidth,
              borderTopColor: theme.border,
              backgroundColor: theme.background,
            }}
          >
            {footer}
          </View>
        )}
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}
export function SmallButton({
  label,
  onPress,
  disabled = false,
  selected = false,
  accessibilityLabel,
  large = false,
}: {
  label: string;
  onPress: () => void;
  disabled?: boolean;
  selected?: boolean;
  accessibilityLabel?: string;
  /** Same size as the screen's primary action, for a second button stacked under it. */
  large?: boolean;
}) {
  const theme = useAppTheme();
  const ui = useAppThemeStyles(uiBase);
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel??label}
      accessibilityState={{ disabled, selected }}
      onPress={onPress}
      disabled={disabled}
      style={[
        ui.button,
        large && { minHeight: 50, paddingVertical: 13 },
        selected && {
          backgroundColor: theme.primary,
          ...softFinish(theme, softPrimary),
        },
        disabled && { opacity: 0.4 },
      ]}
    >
      <Text style={[ui.buttonText, large && { fontSize: 14, fontWeight: "600" }, selected && { color: theme.onPrimary }]}>
        {label}
      </Text>
    </Pressable>
  );
}

export function AddIconButton({
  accessibilityLabel,
  onPress,
  selected = false,
  disabled = false,
}: {
  accessibilityLabel: string;
  onPress: () => void;
  selected?: boolean;
  disabled?: boolean;
}) {
  const theme = useAppTheme();
  const ui = useAppThemeStyles(uiBase);
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      accessibilityState={{ selected, disabled }}
      disabled={disabled}
      hitSlop={6}
      onPress={onPress}
      style={({ pressed }) => [
        ui.addIconButton,
        theme.statusBar === "light" && !selected && { ...DARK_CARD, shadowOpacity: 0 },
        selected && ui.addIconButtonSelected,
        disabled && !selected && { opacity: 0.4 },
        pressed && !disabled && { opacity: 0.68 },
      ]}
    >
      <Ionicons
        name={selected ? "checkmark" : "add"}
        size={selected ? 18 : 20}
        color={selected ? theme.onPrimary : theme.text}
      />
    </Pressable>
  );
}

const wellnessAreas = [
  { id: "cardio", label: s.cardio },
  { id: "strength", label: s.strength },
] as const;

export function WellnessDomainSwitcher({
  selected,
  onSelect,
}: {
  selected: (typeof wellnessAreas)[number]["id"];
  onSelect: (area: (typeof wellnessAreas)[number]["id"]) => void;
}) {
  const theme = useAppTheme();
  return (
    <View
      accessibilityRole="tablist"
      style={{
        flexDirection: "row",
        padding: 3,
        borderRadius: 999,
        ...softFinish(theme, softButton),
      }}
    >
      {wellnessAreas.map((area) => {
        const active = selected === area.id;
        return (
          <Pressable
            key={area.id}
            accessibilityRole="button"
            accessibilityLabel={area.label}
            accessibilityState={{ selected: active }}
            onPress={() => onSelect(area.id)}
            style={{
              flex: 1,
              minHeight: 38,
              paddingHorizontal: 6,
              borderRadius: 999,
              alignItems: "center",
              justifyContent: "center",
              backgroundColor: active ? theme.primary : "transparent",
              ...(active ? softFinish(theme, softPrimary) : null),
            }}
          >
            <Text
              numberOfLines={1}
              style={{
                color: active ? theme.onPrimary : theme.text,
                fontSize: 12,
                fontWeight: active ? "600" : "500",
              }}
            >
              {area.label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

export function SegmentedControl({
  options,
  selected,
  onSelect,
  accessibilityLabel,
}: {
  options: readonly { id: string; label: string }[];
  selected: string;
  onSelect: (id: string) => void;
  accessibilityLabel: string;
}) {
  const theme = useAppTheme();
  return (
    <View
      accessibilityLabel={accessibilityLabel}
      style={{
        flexDirection: "row",
        padding: 4,
        borderRadius: 999,
        ...softFinish(theme, softButton),
      }}
    >
      {options.map((option) => {
        const active = selected === option.id;
        return (
          <Pressable
            key={option.id}
            accessibilityRole="button"
            accessibilityLabel={option.label}
            accessibilityState={{ selected: active }}
            onPress={() => onSelect(option.id)}
            style={{
              flex: 1,
              minHeight: 38,
              borderRadius: 999,
              alignItems: "center",
              justifyContent: "center",
              backgroundColor: active ? theme.primary : "transparent",
              ...(active ? softFinish(theme, softPrimary) : null),
            }}
          >
            <Text
              style={{
                color: active ? theme.onPrimary : theme.secondaryText,
                fontSize: 12,
                fontWeight: active ? "600" : "500",
              }}
            >
              {option.label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

export function Field({
  label,
  value,
  onChange,
  placeholder,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  placeholder?: string;
}) {
  const theme = useAppTheme();
  const ui = useAppThemeStyles(uiBase);
  return (
    <View style={{ gap: 5 }}>
      <Text style={ui.label}>{label}</Text>
      <TextInput
        accessibilityLabel={label}
        style={ui.input}
        value={value}
        onChangeText={onChange}
        placeholder={placeholder}
        placeholderTextColor={theme.placeholder}
        maxLength={150}
      />
    </View>
  );
}
export function NumberField({
  label,
  value,
  onChange,
  placeholder = "—",
  accessibilityLabel,
}: {
  label: string;
  value: number | null;
  onChange: (n: number | null) => void;
  placeholder?: string;
  accessibilityLabel?: string;
}) {
  const theme = useAppTheme();
  const ui = useAppThemeStyles(uiBase);
  const [text, setText] = useState(value === null ? "" : typedNumber(value)),
    [focused, setFocused] = useState(false);
  return (
    <View style={{ flex: 1, minWidth: 65, gap: 4 }}>
      <Text style={ui.label}>{label}</Text>
      <TextInput
        accessibilityLabel={accessibilityLabel??label}
        value={
          focused
            ? text
            : value === null || !Number.isFinite(value)
              ? ""
              : typedNumber(value)
        }
        onFocus={() => {
          setText(value === null ? "" : typedNumber(value));
          setFocused(true);
        }}
        onBlur={() => setFocused(false)}
        onChangeText={(text) => {
          setText(text);
          onChange(text.trim() ? Number(text.replace(",", ".")) : null);
        }}
        style={ui.input}
        keyboardType="decimal-pad"
        maxLength={9}
        placeholder={placeholder}
        placeholderTextColor={theme.placeholder}
      />
    </View>
  );
}
export function useWellnessAction() {
  const state = useWellness(),
    owner = useAuth().session?.user.id,
    current = useRef(owner),
    lock = useRef(false);
  useEffect(() => {
    current.current = owner;
  }, [owner]);
  const [busy, setBusy] = useState(false),
    [error, setError] = useState("");
  async function run<T>(
    work: (owner: string) => Promise<T>,
    options: { refresh?: boolean; sync?: boolean } = {},
  ): Promise<T | undefined> {
    if (!owner || lock.current) return;
    lock.current = true;
    setBusy(true);
    setError("");
    try {
      const result = await work(owner);
      if (current.current === owner) {
        if (options.refresh !== false) await state.refresh();
        if (options.sync !== false) void state.sync();
        return result;
      }
    } catch (e) {
      if (current.current === owner) setError(appMessage(e, s.saveFailed));
    } finally {
      lock.current = false;
      if (current.current === owner) setBusy(false);
    }
    return undefined;
  }
  return { run, busy, error, setError, owner };
}
export function ErrorText({ text }: { text: string }) {
  const ui = useAppThemeStyles(uiBase);
  return text ? (
    <Text style={ui.error}>
      {text}
    </Text>
  ) : null;
}
