import { StyleSheet, Text, View } from "react-native";
import Svg, { Circle, Defs, LinearGradient, Stop } from "react-native-svg";
import type { Nutrients, NutritionSettings } from "@/features/nutrition/model";
import { formatNutrient } from "@/features/nutrition/model";
import { appTheme as theme, useAppTheme, useAppThemeStyles, softCard } from "@/theme/app-theme";
import { Tween } from '@/components/tween';
import { strings } from '@/i18n';

const s = strings({
  pt: {
    registered: (kcal: string, goal: string | null) => `${kcal} quilocalorias registadas${goal === null ? ', meta por definir' : ` de ${goal} quilocalorias`}`,
    protein: "Proteína",
    carbs: "Hidratos",
    fat: "Gordura",
    kcalLogged: "kcal registadas",
    noGoal: "meta por definir",
    ofKcal: (goal: string) => `de ${goal} kcal`,
    ofGrams: (goal: string) => `de ${goal} g`,
    macroSpoken: (label: string, value: string, goal: string | null) => `${label}: ${value} ${goal === null ? 'gramas, meta por definir' : `de ${goal} gramas`}`,
  },
  en: {
    registered: (kcal: string, goal: string | null) => `${kcal} kilocalories logged${goal === null ? ', no target set' : ` of ${goal} kilocalories`}`,
    protein: "Protein",
    carbs: "Carbs",
    fat: "Fat",
    kcalLogged: "kcal logged",
    noGoal: "no target set",
    ofKcal: (goal: string) => `of ${goal} kcal`,
    ofGrams: (goal: string) => `of ${goal} g`,
    macroSpoken: (label: string, value: string, goal: string | null) => `${label}: ${value} ${goal === null ? 'grams, no target set' : `of ${goal} grams`}`,
  },
  es: {
    registered: (kcal: string, goal: string | null) => `${kcal} kilocalorías registradas${goal === null ? ', meta sin definir' : ` de ${goal} kilocalorías`}`,
    protein: "Proteína",
    carbs: "Hidratos",
    fat: "Grasa",
    kcalLogged: "kcal registradas",
    noGoal: "meta sin definir",
    ofKcal: (goal: string) => `de ${goal} kcal`,
    ofGrams: (goal: string) => `de ${goal} g`,
    macroSpoken: (label: string, value: string, goal: string | null) => `${label}: ${value} ${goal === null ? 'gramos, meta sin definir' : `de ${goal} gramos`}`,
  },
  fr: {
    registered: (kcal: string, goal: string | null) => `${kcal} kilocalories enregistrées${goal === null ? ', objectif non défini' : ` sur ${goal} kilocalories`}`,
    protein: "Protéines",
    carbs: "Glucides",
    fat: "Lipides",
    kcalLogged: "kcal enregistrées",
    noGoal: "objectif non défini",
    ofKcal: (goal: string) => `sur ${goal} kcal`,
    ofGrams: (goal: string) => `sur ${goal} g`,
    macroSpoken: (label: string, value: string, goal: string | null) => `${label} : ${value} ${goal === null ? 'grammes, objectif non défini' : `sur ${goal} grammes`}`,
  },
  de: {
    registered: (kcal: string, goal: string | null) => `${kcal} Kilokalorien erfasst${goal === null ? ', kein Ziel festgelegt' : ` von ${goal} Kilokalorien`}`,
    protein: "Protein",
    carbs: "Kohlenhydrate",
    fat: "Fett",
    kcalLogged: "kcal erfasst",
    noGoal: "kein Ziel",
    ofKcal: (goal: string) => `von ${goal} kcal`,
    ofGrams: (goal: string) => `von ${goal} g`,
    macroSpoken: (label: string, value: string, goal: string | null) => `${label}: ${value} ${goal === null ? 'Gramm, kein Ziel festgelegt' : `von ${goal} Gramm`}`,
  },
  it: {
    registered: (kcal: string, goal: string | null) => `${kcal} chilocalorie registrate${goal === null ? ', obiettivo da definire' : ` su ${goal} chilocalorie`}`,
    protein: "Proteine",
    carbs: "Carboidrati",
    fat: "Grassi",
    kcalLogged: "kcal registrate",
    noGoal: "da definire",
    ofKcal: (goal: string) => `di ${goal} kcal`,
    ofGrams: (goal: string) => `di ${goal} g`,
    macroSpoken: (label: string, value: string, goal: string | null) => `${label}: ${value} ${goal === null ? 'grammi, obiettivo da definire' : `di ${goal} grammi`}`,
  },
});

// Text inside fixed-size rings and cards stops growing here, so large accessibility sizes do not clip it.
const RING_TEXT = 1.15;
const RING_SIZE = 192;
const RING_CENTER = RING_SIZE / 2;
const RING_RADIUS = 78;
const RING_STROKE = 12;
const RING_CIRCUMFERENCE = 2 * Math.PI * RING_RADIUS;
const MACRO_SIZE = 92;
const MACRO_STROKE = 8;
const MACRO_RADIUS = 38;
const MACRO_CIRCUMFERENCE = 2 * Math.PI * MACRO_RADIUS;

type Props = {
  totals: Nutrients;
  settings?: NutritionSettings;
};

export function NutritionEnergySummary({ totals, settings }: Props) {
  const theme = useAppTheme();
  const ringTrack = theme.statusBar === "dark" ? "#E8EAEE" : "rgba(255,255,255,0.16)";
  const styles = useAppThemeStyles(baseStyles);
  const kcalGoal = settings?.kcal ?? null;
  const kcalProgress = progress(totals.kcal, kcalGoal);
  const energyDescription = s.registered(formatNutrient(totals.kcal), kcalGoal === null ? null : formatNutrient(kcalGoal));
  const macros = [
    { key: "protein", label: s.protein, goal: settings?.protein ?? null, color: "#F16F86" },
    { key: "carbs", label: s.carbs, goal: settings?.carbs ?? null, color: "#58A8EA" },
    { key: "fat", label: s.fat, goal: settings?.fat ?? null, color: "#E9C754" },
  ] as const;

  return (
    <View style={styles.stack}>
      <View style={styles.ringCard}>
      <View
        accessible
        accessibilityRole="image"
        accessibilityLabel={energyDescription}
        style={styles.ringWrap}
      >
        <Svg width={RING_SIZE} height={RING_SIZE} viewBox={`0 0 ${RING_SIZE} ${RING_SIZE}`}>
          <Defs>
            <LinearGradient id="withinNutritionRing" x1="0%" y1="100%" x2="100%" y2="0%">
              <Stop offset="0%" stopColor="#39D6B1" />
              <Stop offset="100%" stopColor="#9BE36B" />
            </LinearGradient>
          </Defs>
          <Circle
            cx={RING_CENTER}
            cy={RING_CENTER}
            r={RING_RADIUS}
            fill="none"
            stroke={ringTrack}
            strokeWidth={RING_STROKE}
          />
          {kcalProgress > 0 ? (
            <Tween value={kcalProgress}>{shown => <Circle
              cx={RING_CENTER}
              cy={RING_CENTER}
              r={RING_RADIUS}
              fill="none"
              stroke="url(#withinNutritionRing)"
              strokeWidth={RING_STROKE}
              strokeDasharray={`${RING_CIRCUMFERENCE} ${RING_CIRCUMFERENCE}`}
              strokeDashoffset={RING_CIRCUMFERENCE * (1 - shown)}
              strokeLinecap="round"
              rotation={-90}
              origin={`${RING_CENTER}, ${RING_CENTER}`}
            />}</Tween>
          ) : null}
        </Svg>
        <View style={styles.ringCopy}>
          <Text maxFontSizeMultiplier={RING_TEXT} numberOfLines={1} adjustsFontSizeToFit style={styles.kcalValue}>
            {formatNutrient(totals.kcal)}
          </Text>
          <Text maxFontSizeMultiplier={RING_TEXT} style={styles.kcalCaption}>{s.kcalLogged}</Text>
          <Text maxFontSizeMultiplier={RING_TEXT} numberOfLines={1} style={styles.kcalTarget}>
            {kcalGoal === null ? s.noGoal : s.ofKcal(formatNutrient(kcalGoal))}
          </Text>
        </View>
      </View>
      </View>

      <View style={styles.macroRow}>
        {macros.map((macro) => {
          const value = totals[macro.key];
          const fraction = progress(value, macro.goal);
          return (
            <View
              key={macro.key}
              accessible
              accessibilityRole="progressbar"
              accessibilityLabel={s.macroSpoken(macro.label, formatNutrient(value, 1), macro.goal === null ? null : formatNutrient(macro.goal, 1))}
              accessibilityValue={macro.goal === null ? undefined : { min: 0, max: macro.goal, now: Math.min(value ?? 0, macro.goal) }}
              style={styles.macro}
            >
              <View style={styles.macroCard}>
                <View style={styles.macroRing}>
                  <Svg width={MACRO_SIZE} height={MACRO_SIZE} viewBox={`0 0 ${MACRO_SIZE} ${MACRO_SIZE}`}>
                    <Circle cx={MACRO_SIZE / 2} cy={MACRO_SIZE / 2} r={MACRO_RADIUS} fill="none" stroke={ringTrack} strokeWidth={MACRO_STROKE} />
                    {fraction > 0 ? (
                      <Tween value={fraction}>{shown => <Circle
                        cx={MACRO_SIZE / 2}
                        cy={MACRO_SIZE / 2}
                        r={MACRO_RADIUS}
                        fill="none"
                        stroke={macro.color}
                        strokeWidth={MACRO_STROKE}
                        strokeDasharray={`${MACRO_CIRCUMFERENCE} ${MACRO_CIRCUMFERENCE}`}
                        strokeDashoffset={MACRO_CIRCUMFERENCE * (1 - shown)}
                        strokeLinecap="round"
                        rotation={-90}
                        origin={`${MACRO_SIZE / 2}, ${MACRO_SIZE / 2}`}
                      />}</Tween>
                    ) : null}
                  </Svg>
                  <View style={styles.macroCopy}>
                    <Text maxFontSizeMultiplier={RING_TEXT} numberOfLines={1} adjustsFontSizeToFit style={styles.macroNumber}>{formatNutrient(value, 1)}</Text>
                    <Text maxFontSizeMultiplier={RING_TEXT} numberOfLines={1} style={styles.macroGoal}>{macro.goal === null ? "g" : s.ofGrams(formatNutrient(macro.goal, 1))}</Text>
                  </View>
                </View>
              </View>
              <Text maxFontSizeMultiplier={RING_TEXT} numberOfLines={1} style={styles.macroLabel}>{macro.label}</Text>
            </View>
          );
        })}
      </View>
    </View>
  );
}

function progress(value: number | null, goal: number | null) {
  if (value === null || goal === null || goal <= 0) return 0;
  return Math.max(0, Math.min(1, value / goal));
}

const baseStyles = StyleSheet.create({
  ringWrap: { width: RING_SIZE, height: RING_SIZE, alignSelf: "center", alignItems: "center", justifyContent: "center" },
  ringCopy: { position: "absolute", top: 0, right: 0, bottom: 0, left: 0, alignItems: "center", justifyContent: "center", paddingHorizontal: 28 },
  kcalValue: { color: theme.text, fontSize: 36, lineHeight: 43, fontWeight: "600", letterSpacing: -1.1, fontVariant: ["tabular-nums"] },
  kcalCaption: { color: theme.secondaryText, fontSize: 12, marginTop: -1 },
  kcalTarget: { color: theme.secondaryText, fontSize: 13, fontWeight: "500", marginTop: 6, fontVariant: ["tabular-nums"] },
  stack: { gap: 6 },
  ringCard: { alignSelf: "center", padding: 1, borderRadius: 999, ...softCard, backgroundColor: theme.surface },
  macroRow: { flexDirection: "row", gap: 6 },
  macro: { flex: 1, minWidth: 0, alignItems: "center", gap: 4 },
  macroCard: { padding: 1, borderRadius: 999, ...softCard, backgroundColor: theme.surface },
  macroRing: { width: MACRO_SIZE, height: MACRO_SIZE, alignItems: "center", justifyContent: "center" },
  macroCopy: { position: "absolute", top: 0, right: 0, bottom: 0, left: 0, alignItems: "center", justifyContent: "center", paddingHorizontal: 16 },
  macroNumber: { color: theme.text, fontSize: 19, lineHeight: 23, fontWeight: "600", letterSpacing: -0.5, fontVariant: ["tabular-nums"] },
  macroGoal: { color: theme.secondaryText, fontSize: 10, fontVariant: ["tabular-nums"] },
  macroLabel: { color: theme.secondaryText, fontSize: 12, fontWeight: "500" },
});
