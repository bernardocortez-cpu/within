import { useState } from "react";
import {
  Alert,
  Keyboard,
  Linking,
  Modal,
  Pressable,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { router, useLocalSearchParams } from "expo-router";
import Ionicons from "@expo/vector-icons/Ionicons";
import { useWellness } from "@/features/wellness/provider";
import { documentsOf, type WellnessDocument } from "@/features/wellness/model";
import { changeDocument, removeDocument } from "@/features/wellness/store";
import { saveMeal } from "@/features/nutrition/service";
import { refreshKnownFood } from "@/features/nutrition/openfoodfacts";
import { setMealCollapsed } from "@/features/nutrition/meal-expansion";
import {
  brandLabel,
  entryNutritionDetails,
  entryNutrients,
  formatNutrient,
  MEALS,
  recipeFood,
  type Food,
  type Meal,
} from "@/features/nutrition/model";
import { PrimaryAction } from "@/components/activity/ui";
import {
  ErrorText,
  NumberField,
  SmallButton,
  WellnessScreen,
  ui as wellnessUiBase,
  useWellnessAction,
} from "@/components/wellness/ui";
import { appTheme as theme, useAppTheme, useAppThemeStyles, softCard, softButton } from "@/theme/app-theme";
import { s } from '@/components/nutrition/add.strings';
import { dayKey } from "@/lib/day-key";

type NutritionRow = {
  id: string;
  label: string;
  value: number | null;
  unit: string;
  reference?: number;
  detail?: boolean;
  bold?: boolean;
  secondary?: string | null;
};

type AmountUnit = {
  id: string;
  label: string;
  description?: string;
  factor: number;
};

function availableUnits(food: Food): AmountUnit[] {
  const units: AmountUnit[] = [];
  if (food.basis === "g" || food.basis === "ml") {
    units.push({ id: food.basis, label: food.basis, factor: 1 });
    const serving = food.servingAmount;
    if (serving && (food.source !== "portfir" || !/^\s*\d+(?:[.,]\d+)?\s*(?:g|ml)\s*$/i.test(food.servingLabel))) {
      units.push({ id: "serving", label: s.portion, description: `${formatNutrient(serving, 2)} ${food.basis}`, factor: serving });
    }
  } else {
    const measure = food.servingLabel.match(/^1\s+[^()]+\(\s*(\d+(?:[.,]\d+)?)\s*(g|ml)\s*\)/i);
    units.push({ id: "portion", label: s.portion, description: measure ? `${measure[1]} ${measure[2].toLowerCase()}` : undefined, factor: food.servingAmount ?? 1 });
    if (measure) {
      const quantity = Number(measure[1].replace(",", "."));
      if (quantity > 0) {
        const metric = measure[2].toLowerCase();
        const factor = (food.servingAmount ?? 1) / quantity;
        units.push({ id: metric, label: metric, factor });
      }
    }
  }
  return units;
}

export default function AddFood() {
  const ui = useAppThemeStyles(wellnessUiBase);
  const params = useLocalSearchParams<{
    foodId?: string;
    entryId?: string;
    date?: string;
    meal?: string;
    recipeId?: string;
  }>();
  const state = useWellness();
  const entry = documentsOf(state.documents, "meal").find(
    (e) => e.id === params.entryId,
  );
  const foodDoc = documentsOf(state.documents, "food").find(
    (d) => d.id === params.foodId || d.data.id === entry?.data.food.id,
  );
  const food = entry?.data.food ?? (foodDoc ? refreshKnownFood(foodDoc.data) : undefined);

  if (!food) {
    return (
      <WellnessScreen title={s.quantity}>
        <Text style={ui.secondary}>
          {state.loading ? s.loading : s.notFound}
        </Text>
      </WellnessScreen>
    );
  }

  return (
    <FoodAmount
      key={`${params.entryId ?? params.foodId}:${food.basis}:${food.basisAmount}`}
      food={food}
      entry={entry}
      params={params}
    />
  );
}

function FoodAmount({
  food,
  entry,
  params,
}: {
  food: Food;
  entry?: WellnessDocument<"meal">;
  params: { date?: string; meal?: string; recipeId?: string };
}) {
  const theme = useAppTheme();
  const styles = useAppThemeStyles(baseStyles);
  const action = useWellnessAction();
  const [amount, setAmount] = useState<number | null>(
    entry?.data.amount ?? (food.basis === "portion" ? food.servingAmount ?? 1 : 100),
  );
  const units = availableUnits(food);
  const [unitId, setUnitId] = useState(units[0].id);
  const [unitsVisible, setUnitsVisible] = useState(false);
  const selectedUnit = units.find((item) => item.id === unitId) ?? units[0];
  const meal: Meal =
    entry?.data.meal ??
      (params.meal && params.meal in MEALS
        ? (params.meal as Meal)
        : "snacks");
  const snapshot = { ...food };
  let totals;
  try {
    totals = entryNutrients({ food: snapshot, amount: amount ?? 0 });
  } catch {
    totals = null;
  }
  let details;
  try {
    details = entryNutritionDetails({ food: snapshot, amount: amount ?? 0 });
  } catch {
    details = null;
  }
  const unit = selectedUnit.label;
  const displayAmount = amount === null ? null : Number((amount / selectedUnit.factor).toPrecision(10));
  const amountLabel = (() => {
    if (amount === null) return "—";
    const label = unit === s.portion && displayAmount !== null && displayAmount > 1 ? s.portions : unit;
    return `${formatNutrient(displayAmount, 3)} ${label}`;
  })();
  const rows: NutritionRow[] = [
    {
      id: "energy",
      label: s.energy,
      value: totals?.kcal ?? null,
      unit: "kcal",
      reference: 2000,
      bold: true,
      secondary:
        details?.energyKj == null
          ? null
          : `${formatNutrient(details.energyKj)} kJ`,
    },
    {
      id: "fat",
      label: s.fatLipids,
      value: totals?.fat ?? null,
      unit: "g",
      reference: 70,
      bold: true,
    },
    {
      id: "saturated-fat",
      label: s.saturated,
      value: details?.saturatedFat ?? null,
      unit: "g",
      reference: 20,
      detail: true,
      bold: true,
    },
    {
      id: "monounsaturated-fat",
      label: s.mono,
      value: details?.monounsaturatedFat ?? null,
      unit: "g",
      detail: true,
    },
    {
      id: "polyunsaturated-fat",
      label: s.poly,
      value: details?.polyunsaturatedFat ?? null,
      unit: "g",
      detail: true,
    },
    {
      id: "carbs",
      label: s.carbohydrates,
      value: totals?.carbs ?? null,
      unit: "g",
      reference: 260,
      bold: true,
    },
    {
      id: "sugar",
      label: s.sugar,
      value: totals?.sugar ?? null,
      unit: "g",
      reference: 90,
      detail: true,
      bold: true,
    },
    {
      id: "fiber",
      label: s.fiber,
      value: totals?.fiber ?? null,
      unit: "g",
      detail: true,
    },
    {
      id: "protein",
      label: s.proteins,
      value: totals?.protein ?? null,
      unit: "g",
      reference: 50,
      bold: true,
    },
    {
      id: "salt",
      label: s.salt,
      value: totals?.salt ?? null,
      unit: "g",
      reference: 6,
      bold: true,
    },
    {
      id: "cholesterol",
      label: s.cholesterol,
      value: details?.cholesterolMg ?? null,
      unit: "mg",
      detail: true,
    },
    {
      id: "potassium",
      label: s.potassium,
      value: details?.potassiumMg ?? null,
      unit: "mg",
      reference: 2000,
    },
  ];

  async function save(owner: string) {
    if (amount === null) throw new Error(s.askAmount);
    entryNutrients({ food: snapshot, amount });
    if (params.recipeId) {
      await changeDocument(params.recipeId, owner, "food", (recipe) =>
        recipeFood(
          recipe.id,
          recipe.name,
          [
            ...(recipe.ingredients ?? []),
            { food: { ...snapshot, ingredients: undefined }, amount },
          ],
          recipe.recipePortions ?? 1,
        ),
      );
      router.dismissTo({
        pathname: "/nutrition/recipe",
        params: { id: params.recipeId },
      });
      return;
    }
    const mealDate = entry?.data.date ?? params.date ?? dayKey();
    const saved = await saveMeal(
      owner,
      {
        food: snapshot,
        amount,
        meal,
        date: mealDate,
      },
      entry?.id,
    );
    if (!entry) setMealCollapsed(mealDate, meal, false);
    router.replace({
      pathname: "/(tabs)/nutrition",
      params: {
        date: mealDate,
        openMeal: meal,
        openMealId: !entry ? saved.id : undefined,
      },
    });
  }

  return (
    <WellnessScreen
      title={food.name}
      footer={
        <>
          <ErrorText text={action.error} />
          <PrimaryAction
            label={action.busy ? s.saving : s.save}
            disabled={action.busy}
            onPress={() => void action.run(save)}
          />
          {entry && (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={s.deleteFromDiary}
              accessibilityState={{ disabled: action.busy }}
              disabled={action.busy}
              style={({ pressed }) => [styles.deleteAction, pressed && styles.pressed]}
              onPress={() =>
                Alert.alert(
                  s.deleteTitle,
                  s.deleteMessage,
                  [
                    { text: s.cancel, style: "cancel" },
                    {
                      text: s.delete,
                      style: "destructive",
                      onPress: () =>
                        void action.run(async (owner) => {
                          await removeDocument(entry.id, owner);
                          router.replace({
                            pathname: "/(tabs)/nutrition",
                            params: { date: entry.data.date },
                          });
                        }),
                    },
                  ],
                )
              }
            >
              <Ionicons name="trash-outline" size={16} color={theme.error} />
              <Text style={styles.deleteActionText}>{s.delete}</Text>
            </Pressable>
          )}
        </>
      }
    >
      <View style={styles.amountRow}>
        <NumberField
          key={unitId}
          label={s.quantity}
          accessibilityLabel={s.amountIn(unit)}
          value={displayAmount}
          onChange={(value) => setAmount(value === null ? null : value * selectedUnit.factor)}
        />
        <View style={styles.unitColumn}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={s.unitButton(unit)}
            style={styles.unitField}
            onPress={() => { Keyboard.dismiss(); setUnitsVisible(true); }}
          >
            <Text numberOfLines={1} style={styles.unitValue}>{unit}</Text>
            <Ionicons name="chevron-down" size={16} color={theme.secondaryText} />
          </Pressable>
        </View>
      </View>

      <Modal visible={unitsVisible} transparent animationType="fade" onRequestClose={() => setUnitsVisible(false)}>
        <View style={styles.modalBackdrop}>
          <Pressable accessibilityRole="button" accessibilityLabel={s.closeUnits} style={StyleSheet.absoluteFill} onPress={() => setUnitsVisible(false)} />
          <View style={styles.unitSheet}>
            <Text style={styles.unitTitle}>{s.chooseUnit}</Text>
            {units.map((option) => (
              <Pressable key={option.id} accessibilityRole="button" accessibilityState={{ selected: option.id === unitId }} style={styles.unitOption} onPress={() => {
                if (option.id !== unitId && option.label === s.portion) setAmount(option.factor);
                setUnitId(option.id);
                setUnitsVisible(false);
              }}>
                <View style={styles.unitOptionText}>
                  <Text style={styles.unitOptionLabel}>{option.label}</Text>
                  {option.description && <Text style={styles.unitOptionDescription}>{option.description}</Text>}
                </View>
                {option.id === unitId && <Ionicons name="checkmark" size={20} color={theme.text} />}
              </Pressable>
            ))}
          </View>
        </View>
      </Modal>

      {food.brand ? <Text style={styles.brand}>{brandLabel(food.brand)}</Text> : null}

      <View style={styles.summary}>
        <View style={styles.energyRow}>
          <View>
            <Text style={styles.energyLabel}>{s.energy}</Text>
            <Text style={styles.energyValue}>
              {formatNutrient(totals?.kcal ?? null)}
              <Text style={styles.energyUnit}> kcal</Text>
            </Text>
          </View>
        </View>
        <View style={styles.macroGrid}>
          {([
            ["protein", s.protein],
            ["carbs", s.carbs],
            ["fat", s.fat],
          ] as const).map(([key, label]) => (
            <View key={key} style={styles.macro}>
              <Text style={styles.macroLabel}>{label}</Text>
              <Text style={styles.macroValue}>
                {formatNutrient(totals?.[key] ?? null, 1)}
                {totals?.[key] != null && (
                  <Text style={styles.macroUnit}> g</Text>
                )}
              </Text>
            </View>
          ))}
        </View>
      </View>

      <View style={styles.nutritionCard}>
        <Text style={styles.nutritionTitle}>{s.nutritionTitle}</Text>
        {([totals?.kcal, totals?.protein, totals?.carbs, totals?.fat].some(
          (value) => value == null,
        )) && (
          <Text style={styles.missingNutrition}>
            {s.missing}
          </Text>
        )}
        <View style={styles.nutritionRule} />
        <View style={styles.amountReference}>
          <Text style={styles.amountReferenceLabel}>{s.quantity}</Text>
          <Text style={styles.amountReferenceValue}>
            {amountLabel}
          </Text>
        </View>
        <View style={styles.nutritionHeavyRule} />
        <View style={styles.tableHeader}>
          <View style={styles.tableName} />
          <Text style={[styles.tableText, styles.tableDoseHeading]}>{s.perDose}</Text>
          <Text style={[styles.tableText, styles.tableMeta]}>{s.dv}</Text>
        </View>
        <View style={styles.nutritionHeavyRule} />
        {rows.map((row) => {
          const value = row.value;
          const percentage =
            row.reference && value !== null
              ? Math.round((value / row.reference) * 100)
              : null;
          const decimals =
            row.unit === "mg" || row.unit === "kcal"
              ? 0
              : row.id.includes("unsaturated") || row.id === "saturated-fat"
                ? 3
                : 2;
          return (
            <View key={row.id} style={styles.nutrientRow}>
              <Text
                numberOfLines={2}
                style={[
                  styles.tableText,
                  styles.tableName,
                  row.detail && styles.tableDetail,
                  row.bold && styles.tableBold,
                ]}
              >
                {row.label}
              </Text>
              <View style={styles.tableDose}>
                <Text
                  style={[
                    styles.tableText,
                    styles.tableValue,
                    row.bold && styles.tableBold,
                  ]}
                >
                  {formatNutrient(value, decimals)} {row.unit}
                </Text>
                {row.secondary && (
                  <Text style={styles.tableSecondary}>{row.secondary}</Text>
                )}
              </View>
              <Text
                style={[
                  styles.tableText,
                  styles.tableMeta,
                  row.bold && styles.tableBold,
                ]}
              >
                {percentage === null ? "—" : `${percentage}%`}
              </Text>
            </View>
          );
        })}
        <View style={styles.nutritionHeavyRule} />
        <Text style={styles.dailyNote}>
          {s.dailyNote}
        </Text>
      </View>

      {food.sourceUrl && (
        <SmallButton
          label={s.dataSource}
          onPress={() => void Linking.openURL(food.sourceUrl!)}
        />
      )}
    </WellnessScreen>
  );
}

const baseStyles = StyleSheet.create({
  amountRow: { flexDirection: "row", alignItems: "flex-end", gap: 12 },
  unitColumn: { width: 100 },
  unitField: {
    minHeight: 50,
    paddingHorizontal: 14,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    ...softButton,
    borderRadius: 16,
  },
  unitValue: { color: theme.text, fontSize: 16, fontWeight: "500", flexShrink: 1 },
  modalBackdrop: { flex: 1, justifyContent: "flex-end", backgroundColor: "rgba(0,0,0,0.35)" },
  unitSheet: { backgroundColor: theme.surface, borderTopLeftRadius: 24, borderTopRightRadius: 24, paddingHorizontal: 20, paddingTop: 20, paddingBottom: 52 },
  unitTitle: { color: theme.text, fontSize: 18, fontWeight: "700", marginBottom: 8 },
  unitOption: { minHeight: 56, flexDirection: "row", alignItems: "center", gap: 12, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: theme.border },
  unitOptionText: { flex: 1, paddingVertical: 10 },
  unitOptionLabel: { color: theme.text, fontSize: 16, fontWeight: "500" },
  unitOptionDescription: { color: theme.secondaryText, fontSize: 12, marginTop: 3 },
  brand: { marginTop: -8, color: theme.secondaryText, fontSize: 12 },
  summary: {
    paddingHorizontal: 16,
    paddingVertical: 15,
    gap: 16,
    ...softCard,
    borderRadius: 20,
    backgroundColor: theme.surface,
  },
  energyRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  energyLabel: { color: theme.secondaryText, fontSize: 12 },
  energyValue: {
    marginTop: 3,
    color: theme.text,
    fontSize: 27,
    fontWeight: "600",
    letterSpacing: -0.7,
    fontVariant: ["tabular-nums"],
  },
  energyUnit: { color: theme.secondaryText, fontSize: 14, fontWeight: "400" },
  macroGrid: { flexDirection: "row", gap: 8 },
  macro: { flex: 1, gap: 4 },
  macroLabel: { color: theme.secondaryText, fontSize: 11 },
  macroValue: { color: theme.text, fontSize: 16, fontWeight: "600" },
  macroUnit: { color: theme.secondaryText, fontSize: 11, fontWeight: "400" },
  nutritionCard: {
    paddingHorizontal: 16,
    paddingTop: 18,
    paddingBottom: 15,
    ...softCard,
    borderRadius: 20,
    backgroundColor: theme.surface,
  },
  nutritionTitle: {
    color: theme.text,
    fontSize: 23,
    fontWeight: "700",
    letterSpacing: -0.65,
  },
  missingNutrition: {
    marginTop: 8,
    color: theme.secondaryText,
    fontSize: 11,
    lineHeight: 16,
  },
  nutritionRule: {
    height: 1,
    marginTop: 10,
    backgroundColor: theme.secondaryText,
  },
  amountReference: {
    minHeight: 57,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  amountReferenceLabel: { color: theme.text, fontSize: 15, fontWeight: "600" },
  amountReferenceValue: { color: theme.text, fontSize: 15, fontWeight: "600", fontVariant: ["tabular-nums"] },
  nutritionHeavyRule: { height: 6, backgroundColor: theme.border },
  tableHeader: {
    minHeight: 45,
    flexDirection: "row",
    alignItems: "center",
  },
  nutrientRow: {
    minHeight: 39,
    flexDirection: "row",
    alignItems: "center",
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: theme.border,
  },
  tableText: { color: theme.text, fontSize: 11 },
  tableName: { flex: 1, paddingRight: 6 },
  tableDose: { width: 94, alignItems: "flex-end" },
  tableDoseHeading: { width: 94, textAlign: "right" },
  tableValue: { textAlign: "right", fontVariant: ["tabular-nums"] },
  tableMeta: { width: 48, textAlign: "right" },
  tableDetail: { paddingLeft: 13, fontWeight: "400" },
  tableBold: { fontWeight: "700", fontSize: 12 },
  tableSecondary: { marginTop: 2, color: theme.text, fontSize: 10, textAlign: "right" },
  dailyNote: { marginTop: 14, color: theme.secondaryText, fontSize: 11, lineHeight: 16 },
  deleteAction: { minHeight: 50, marginTop: 8, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 7, borderWidth: 1, borderColor: "#E8C9CC", borderRadius: 999, backgroundColor: theme.surface },
  deleteActionText: { color: theme.error, fontSize: 14, fontWeight: "600" },
  pressed: { opacity: 0.65 },
});
