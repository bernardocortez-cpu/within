import { useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { goBack } from '@/lib/go-back';
import Ionicons from "@expo/vector-icons/Ionicons";
import { PrimaryAction } from "@/components/activity/ui";
import {
  ErrorText,
  NumberField,
  SegmentedControl,
  WellnessScreen,
  ui as wellnessUiBase,
  useWellnessAction,
} from "@/components/wellness/ui";
import { useWellness } from "@/features/wellness/provider";
import { documentsOf } from "@/features/wellness/model";
import { saveDocument } from "@/features/wellness/store";
import {
  estimateNutritionTargets,
  validateNutritionEstimateInput,
  validateNutritionSettings,
  type NutritionActivityLevel,
  type NutritionEstimateInput,
  type NutritionGoal,
  type NutritionSettings,
  waterGoalFromKcal,
} from "@/features/nutrition/model";
import { getSettings, saveSettings } from "@/features/activity/store";
import { GoalSlider } from "@/components/goal-slider";
import { appTheme as theme, useAppTheme, useAppThemeStyles } from "@/theme/app-theme";
import { s } from '@/components/nutrition/settings.strings';
import { dayKey } from "@/lib/day-key";

const ACTIVITY_OPTIONS: { id: NutritionActivityLevel; label: string }[] = [
  { id: "low", label: s.low },
  { id: "light", label: s.light },
  { id: "moderate", label: s.moderate },
  { id: "high", label: s.high },
];

const GOAL_OPTIONS: { id: NutritionGoal; label: string }[] = [
  { id: "lose", label: s.lose },
  { id: "maintain", label: s.maintain },
  { id: "gain", label: s.gain },
];

type ProfileDraft = {
  ageYears: number | null;
  heightCm: number | null;
  weightKg: number | null;
  formulaSex: NutritionEstimateInput["formulaSex"] | null;
  activityLevel: NutritionActivityLevel | null;
  nutritionGoal: NutritionGoal | null;
};

type NutritionTargets = Pick<NutritionSettings, "kcal" | "protein" | "carbs" | "fat" | "waterMl">;

export default function NutritionSettingsScreen() {
  const state = useWellness();
  const ui = useAppThemeStyles(wellnessUiBase);
  const settingsDocument = documentsOf(state.documents, "nutrition-settings")[0];
  const todayWeightId = documentsOf(state.documents, "weight").find(
    (weight) => weight.data.date === dayKey(),
  )?.id;

  return state.loading ? (
    <WellnessScreen title={s.screenTitle}>
      <Text style={ui.secondary}>{s.loading}</Text>
    </WellnessScreen>
  ) : (
    <NutritionSettingsForm
      key={settingsDocument?.updatedAt ?? "new-nutrition-settings"}
      initial={settingsDocument?.data}
      settingsId={settingsDocument?.id}
      todayWeightId={todayWeightId}
    />
  );
}

function NutritionSettingsForm({
  initial,
  settingsId,
  todayWeightId,
}: {
  initial?: NutritionSettings;
  settingsId?: string;
  todayWeightId?: string;
}) {
  const theme = useAppTheme();
  const styles = useAppThemeStyles(baseStyles);
  const ui = useAppThemeStyles(wellnessUiBase);
  const state = useWellness();
  const action = useWellnessAction();
  const initialProfile: ProfileDraft = {
    ageYears: initial?.ageYears ?? null,
    heightCm: initial?.heightCm ?? null,
    weightKg: initial?.weightKg ?? null,
    formulaSex: initial?.formulaSex ?? null,
    activityLevel: initial?.activityLevel ?? null,
    nutritionGoal: initial?.nutritionGoal ?? null,
  };
  const [profile, setProfile] = useState<ProfileDraft>(initialProfile);
  const [hasCalculated, setHasCalculated] = useState(() => profileIsComplete(initialProfile));
  const [formError, setFormError] = useState("");
  const [dragging, setDragging] = useState(false);
  const [scrollToResultsRequest, setScrollToResultsRequest] = useState(0);
  const [manual, setManual] = useState(() =>
    !profileIsComplete(initialProfile) && hasSavedTargets(initial),
  );
  const [manualTargets, setManualTargets] = useState<NutritionTargets>(() => targetsFromSettings(initial));
  // Water follows the calorie goal (about 1 ml per kcal) until the person moves its slider.
  const [waterOverride, setWaterOverride] = useState<number | null>(() =>
    initial?.waterMl && initial.waterMl !== waterGoalFromKcal(initial.kcal) ? initial.waterMl : null,
  );

  const input = buildEstimateInput(profile);
  const estimate = input ? estimateNutritionTargets(input) : null;
  const baseValues: NutritionTargets = manual
    ? manualTargets
    : estimate
      ? { ...estimate, waterMl: initial?.waterMl ?? null }
      : targetsFromSettings(initial);
  const values: NutritionTargets = { ...baseValues, waterMl: waterOverride ?? waterGoalFromKcal(baseValues.kcal) };
  const hasTargets = [values.kcal, values.protein, values.carbs, values.fat].some(
    (value) => value !== null && value !== undefined,
  );
  const hasProfileValues = Object.values(profile).some((value) => value !== null);
  const canSave = (manual ? hasTargets : estimate !== null) && !action.busy;
  const showSaveAction = manual || hasCalculated;

  function updateProfile(patch: Partial<ProfileDraft>) {
    setHasCalculated(false);
    setFormError("");
    setProfile((current) => ({ ...current, ...patch }));
  }

  function editTarget(key: keyof NutritionTargets, value: number | null) {
    // Moving energy must not drag water along: freeze water at what it shows now.
    if (key === "kcal" && waterOverride === null) setWaterOverride(values.waterMl ?? null);
    setManualTargets({ ...values, [key]: value });
    setManual(true);
  }

  function returnToCalculated() {
    setWaterOverride(null);
    setManual(false);
    setHasCalculated(true);
  }

  function calculate() {
    if (!estimate) {
      setFormError(s.review);
      return;
    }
    setFormError("");
    setHasCalculated(true);
    setScrollToResultsRequest((request) => request + 1);
  }

  async function save() {
    const result = await action.run(async (owner) => {
      if (hasProfileValues && !input) {
        throw new Error(s.completeOrClear);
      }
      if (!manual && !estimate) {
        throw new Error(s.fillIn);
      }
      const nextTargets = manual ? { ...manualTargets, waterMl: values.waterMl } : { ...estimate!, waterMl: values.waterMl };
      const nextSettings: NutritionSettings = {
        kcal: nextTargets.kcal,
        protein: nextTargets.protein,
        carbs: nextTargets.carbs,
        fat: nextTargets.fat,
        waterMl: nextTargets.waterMl,
        ageYears: profile.ageYears,
        heightCm: profile.heightCm,
        weightKg: profile.weightKg,
        formulaSex: profile.formulaSex,
        activityLevel: profile.activityLevel,
        nutritionGoal: profile.nutritionGoal,
      };
      validateNutritionSettings(nextSettings);
      await saveDocument(owner, "nutrition-settings", nextSettings, settingsId ?? owner);

      if (input) {
        await saveDocument(owner, "weight", { date: dayKey(), kg: input.weightKg }, todayWeightId);
        const activitySettings = await getSettings(owner);
        await saveSettings(owner, activitySettings.goal, input.weightKg, activitySettings.goalTimeH, activitySettings.goalEnergyKcal);
      }
      return true;
    });
    if (result) goBack();
  }

  return (
    <WellnessScreen
      title={s.screenTitle}
      scrollEnabled={!dragging}
      scrollToEndRequest={scrollToResultsRequest}
      footer={
        <View style={styles.footerActions}>
          {formError ? <Text style={styles.footerError}>{formError}</Text> : null}
          <PrimaryAction
            label={showSaveAction ? s.saveTargets : s.calculate}
            icon={null}
            disabled={action.busy || (showSaveAction && !canSave)}
            onPress={() => {
              if (showSaveAction) void save();
              else calculate();
            }}
          />
        </View>
      }
    >
      <View style={styles.section}>
        <View style={styles.sectionHeading}>
          <Ionicons name="person-outline" size={18} color={theme.secondaryText} />
          <Text style={styles.sectionLabel}>{s.yourData}</Text>
        </View>
        <Text style={styles.title}>{s.estimateTitle}</Text>
        <View style={styles.numberFields}>
          <NumberField
            label={s.age}
            value={profile.ageYears}
            onChange={(ageYears) => updateProfile({ ageYears })}
            placeholder="30"
          />
          <NumberField
            label={s.height}
            value={profile.heightCm}
            onChange={(heightCm) => updateProfile({ heightCm })}
            placeholder="175"
          />
          <NumberField
            label={s.weight}
            value={profile.weightKg}
            onChange={(weightKg) => updateProfile({ weightKg })}
            placeholder="70"
          />
        </View>
        <View style={styles.optionGroup}>
          <Text style={ui.label}>{s.formulaSex}</Text>
          <SegmentedControl
            accessibilityLabel={s.formulaSexLabel}
            options={[
              { id: "female", label: s.female },
              { id: "male", label: s.male },
            ]}
            selected={profile.formulaSex ?? ""}
            onSelect={(formulaSex) => updateProfile({ formulaSex: formulaSex as ProfileDraft["formulaSex"] })}
          />
        </View>
        <View style={styles.optionGroup}>
          <Text style={ui.label}>{s.activity}</Text>
          <SegmentedControl
            accessibilityLabel={s.activityLabel}
            options={ACTIVITY_OPTIONS}
            selected={profile.activityLevel ?? ""}
            onSelect={(activityLevel) => updateProfile({ activityLevel: activityLevel as NutritionActivityLevel })}
          />
        </View>
      </View>

      <View style={styles.rule} />

      <View style={styles.section}>
        <View style={styles.sectionHeading}>
          <Ionicons name="flag-outline" size={18} color={theme.secondaryText} />
          <Text style={styles.sectionLabel}>{s.nutritionGoal}</Text>
        </View>
        <Text style={styles.title}>{s.wantQuestion}</Text>
        <SegmentedControl
          accessibilityLabel={s.nutritionGoal}
          options={GOAL_OPTIONS}
          selected={profile.nutritionGoal ?? ""}
          onSelect={(nutritionGoal) => updateProfile({ nutritionGoal: nutritionGoal as NutritionGoal })}
        />
      </View>

      <View style={styles.rule} />

      <View style={styles.section}>
        <View style={styles.sectionHeading}>
          <Ionicons name="flame-outline" size={18} color={theme.secondaryText} />
          <Text style={styles.energyTitle}>{s.estimatedEnergy}</Text>
        </View>
        {estimate ? (
          <Text style={styles.helper}>
            {manual
              ? s.drag
              : hasCalculated
                ? s.initialEstimate
                : s.complete}
          </Text>
        ) : (
          <Text style={styles.helper}>{s.fillToCalculate}</Text>
        )}

        {manual || hasCalculated || !estimate ? (
          <>
            <View style={styles.manualFields}>
              <GoalSlider onDrag={setDragging} label={s.energy} color="#34C77B" unit="kcal" min={1000} max={5000} step={50} value={values.kcal ?? null} onChange={(v) => editTarget("kcal", v)} />
              <GoalSlider onDrag={setDragging} label={s.protein} color="#F16F86" unit="g" min={20} max={300} step={5} value={values.protein ?? null} onChange={(v) => editTarget("protein", v)} />
              <GoalSlider onDrag={setDragging} label={s.carbs} color="#58A8EA" unit="g" min={50} max={600} step={5} value={values.carbs ?? null} onChange={(v) => editTarget("carbs", v)} />
              <GoalSlider onDrag={setDragging} label={s.fat} color="#E9C754" unit="g" min={20} max={200} step={5} value={values.fat ?? null} onChange={(v) => editTarget("fat", v)} />
              <GoalSlider onDrag={setDragging} label={s.water} color="#4FC3C7" unit="ml" min={1000} max={5000} step={50} value={values.waterMl ?? null} onChange={(v) => setWaterOverride(v)} />
            </View>
            {manual && estimate ? (
              <Pressable accessibilityRole="button" onPress={returnToCalculated} style={styles.modeButton}>
                <Text style={styles.modeButtonText}>{s.backToCalculated}</Text>
              </Pressable>
            ) : null}
          </>
        ) : null}
      </View>

      <ErrorText text={action.error || state.error} />
    </WellnessScreen>
  );
}

function buildEstimateInput(profile: ProfileDraft): NutritionEstimateInput | null {
  if (
    profile.ageYears === null || profile.heightCm === null || profile.weightKg === null ||
    profile.formulaSex === null || profile.activityLevel === null || profile.nutritionGoal === null
  ) return null;
  const input: NutritionEstimateInput = {
    ageYears: profile.ageYears,
    heightCm: profile.heightCm,
    weightKg: profile.weightKg,
    formulaSex: profile.formulaSex,
    activityLevel: profile.activityLevel,
    nutritionGoal: profile.nutritionGoal,
  };
  try {
    validateNutritionEstimateInput(input);
    return input;
  } catch {
    return null;
  }
}

function profileIsComplete(profile: ProfileDraft) {
  return buildEstimateInput(profile) !== null;
}

function targetsFromSettings(settings?: NutritionSettings): NutritionTargets {
  return {
    kcal: settings?.kcal ?? null,
    protein: settings?.protein ?? null,
    carbs: settings?.carbs ?? null,
    fat: settings?.fat ?? null,
    waterMl: settings?.waterMl ?? null,
  };
}

function hasSavedTargets(settings?: NutritionSettings) {
  const targets = targetsFromSettings(settings);
  return [targets.kcal, targets.protein, targets.carbs, targets.fat].some(
    (value) => value !== null,
  );
}

const baseStyles = StyleSheet.create({
  section: { gap: 13 },
  footerActions: { gap: 8 },
  footerError: { color: theme.error, fontSize: 12, lineHeight: 17, paddingHorizontal: 4 },
  sectionHeading: { flexDirection: "row", alignItems: "center", gap: 8 },
  sectionLabel: { color: theme.secondaryText, fontSize: 14, fontWeight: "500" },
  title: { color: theme.text, fontSize: 23, lineHeight: 29, fontWeight: "600", letterSpacing: -0.6 },
  numberFields: { flexDirection: "row", gap: 9 },
  optionGroup: { gap: 6 },
  rule: { height: StyleSheet.hairlineWidth, backgroundColor: theme.border, marginVertical: 2 },
  energyTitle: { color: theme.text, fontSize: 17, fontWeight: "600", letterSpacing: -0.3 },
  helper: { color: theme.secondaryText, fontSize: 13, lineHeight: 19 },
  manualFields: { gap: 14 },
  modeButton: { minHeight: 44, alignItems: "center", justifyContent: "center", paddingHorizontal: 8 },
  modeButtonText: { color: theme.secondaryText, fontSize: 13, fontWeight: "500", textDecorationLine: "underline" },
});
