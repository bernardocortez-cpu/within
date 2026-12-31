import { useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { router } from "expo-router";
import { randomUUID } from "expo-crypto";
import Ionicons from "@expo/vector-icons/Ionicons";
import { useWellness } from "@/features/wellness/provider";
import { documentsOf } from "@/features/wellness/model";
import { changeDocument, removeDocument, saveDocument } from "@/features/wellness/store";
import { entriesOnDate } from "@/features/nutrition/service";
import { pickedDay } from "@/features/nutrition/diary-date";
import {
  brandLabel,
  entryNutrients,
  formatNutrient,
  MEALS,
  totalNutrients,
  waterGoalFromKcal,
  type Meal,
} from "@/features/nutrition/model";
import {
  AddIconButton,
  ErrorText,
  ui as wellnessUiBase,
  useWellnessAction,
} from "@/components/wellness/ui";
import { appTheme as theme, useAppTheme, useAppThemeStyles, softCard } from "@/theme/app-theme";

import { WATER_COLOR } from "@/components/home/home-summary-cards";
import { WaterSheet } from "@/components/wellness/water-sheet";
import { NutritionQuickAdd } from "@/components/wellness/nutrition-quick-add";
import { NutritionEnergySummary } from "@/components/wellness/nutrition-energy-summary";
import { isMealCollapsed, setMealCollapsed } from "@/features/nutrition/meal-expansion";
import { Tween } from '@/components/tween';
import { appMessage } from "@/lib/app-error";
import { locale, strings } from '@/i18n';
import { useToday } from "@/hooks/use-today";
import { dayKey } from "@/lib/day-key";

const s = strings({
  pt: {
    saveFailed: "Não foi possível guardar. Tenta novamente.",
    previousDay: "Dia anterior",
    backToToday: "Voltar ao dia de hoje",
    today: "Hoje",
    nextDay: "Dia seguinte",
    mealToggle: (meal: string, open: boolean) => `${meal}, ${open ? 'fechar' : 'abrir'}`,
    addTo: (meal: string) => `Adicionar alimento a ${meal.toLocaleLowerCase(locale)}`,
    summaryToggle: (meal: string, open: boolean) => `${meal}: resumo dos nutrientes, ${open ? 'fechar' : 'abrir'}`,
    fats: "Lípidos",
    carbs: "Hidratos",
    proteins: "Proteínas",
    rdi: "IDR",
    emptyMeal: "Ainda sem registos nesta refeição. Usa + para adicionar alimentos.",
    water: "Água",
    addWater: "Adicionar água",
    goalReached: "Meta atingida",
    left: "faltam ",
    editEntry: (name: string, kcal: string) => `Editar ${name}, ${kcal} quilocalorias`,
    portion: "porção",
    portions: "porções",
  },
  en: {
    saveFailed: "Couldn't save. Try again.",
    previousDay: "Previous day",
    backToToday: "Back to today",
    today: "Today",
    nextDay: "Next day",
    mealToggle: (meal: string, open: boolean) => `${meal}, ${open ? 'close' : 'open'}`,
    addTo: (meal: string) => `Add food to ${meal.toLocaleLowerCase(locale)}`,
    summaryToggle: (meal: string, open: boolean) => `${meal}: nutrient summary, ${open ? 'close' : 'open'}`,
    fats: "Fat",
    carbs: "Carbs",
    proteins: "Protein",
    rdi: "RI",
    emptyMeal: "Nothing logged in this meal yet. Use + to add foods.",
    water: "Water",
    addWater: "Add water",
    goalReached: "Goal reached",
    left: "left: ",
    editEntry: (name: string, kcal: string) => `Edit ${name}, ${kcal} kilocalories`,
    portion: "serving",
    portions: "servings",
  },
  es: {
    saveFailed: "No se ha podido guardar. Inténtalo de nuevo.",
    previousDay: "Día anterior",
    backToToday: "Volver a hoy",
    today: "Hoy",
    nextDay: "Día siguiente",
    mealToggle: (meal: string, open: boolean) => `${meal}, ${open ? 'cerrar' : 'abrir'}`,
    addTo: (meal: string) => `Añadir alimento a ${meal.toLocaleLowerCase(locale)}`,
    summaryToggle: (meal: string, open: boolean) => `${meal}: resumen de nutrientes, ${open ? 'cerrar' : 'abrir'}`,
    fats: "Grasas",
    carbs: "Hidratos",
    proteins: "Proteínas",
    rdi: "IDR",
    emptyMeal: "Todavía no hay registros en esta comida. Usa + para añadir alimentos.",
    water: "Agua",
    addWater: "Añadir agua",
    goalReached: "Meta alcanzada",
    left: "faltan ",
    editEntry: (name: string, kcal: string) => `Editar ${name}, ${kcal} kilocalorías`,
    portion: "ración",
    portions: "raciones",
  },
  fr: {
    saveFailed: "Impossible d'enregistrer. Réessaie.",
    previousDay: "Jour précédent",
    backToToday: "Revenir à aujourd'hui",
    today: "Aujourd'hui",
    nextDay: "Jour suivant",
    mealToggle: (meal: string, open: boolean) => `${meal}, ${open ? 'fermer' : 'ouvrir'}`,
    addTo: (meal: string) => `Ajouter un aliment : ${meal.toLocaleLowerCase(locale)}`,
    summaryToggle: (meal: string, open: boolean) => `${meal} : résumé des nutriments, ${open ? 'fermer' : 'ouvrir'}`,
    fats: "Lipides",
    carbs: "Glucides",
    proteins: "Protéines",
    rdi: "AJR",
    emptyMeal: "Rien d'enregistré pour ce repas. Utilise + pour ajouter des aliments.",
    water: "Eau",
    addWater: "Ajouter de l'eau",
    goalReached: "Objectif atteint",
    left: "reste ",
    editEntry: (name: string, kcal: string) => `Modifier ${name}, ${kcal} kilocalories`,
    portion: "portion",
    portions: "portions",
  },
  de: {
    saveFailed: "Speichern nicht möglich. Versuch es noch einmal.",
    previousDay: "Vorheriger Tag",
    backToToday: "Zurück zu heute",
    today: "Heute",
    nextDay: "Nächster Tag",
    mealToggle: (meal: string, open: boolean) => `${meal}, ${open ? 'schließen' : 'öffnen'}`,
    addTo: (meal: string) => `Lebensmittel zu ${meal} hinzufügen`,
    summaryToggle: (meal: string, open: boolean) => `${meal}: Nährwertübersicht, ${open ? 'schließen' : 'öffnen'}`,
    fats: "Fett",
    carbs: "Kohlenhydrate",
    proteins: "Eiweiß",
    rdi: "RM",
    emptyMeal: "Noch nichts in dieser Mahlzeit eingetragen. Füg mit + Lebensmittel hinzu.",
    water: "Wasser",
    addWater: "Wasser hinzufügen",
    goalReached: "Ziel erreicht",
    left: "noch ",
    editEntry: (name: string, kcal: string) => `${name} bearbeiten, ${kcal} Kilokalorien`,
    portion: "Portion",
    portions: "Portionen",
  },
  it: {
    saveFailed: "Impossibile salvare. Riprova.",
    previousDay: "Giorno precedente",
    backToToday: "Torna a oggi",
    today: "Oggi",
    nextDay: "Giorno successivo",
    mealToggle: (meal: string, open: boolean) => `${meal}, ${open ? 'chiudi' : 'apri'}`,
    addTo: (meal: string) => `Aggiungi alimento a ${meal.toLocaleLowerCase(locale)}`,
    summaryToggle: (meal: string, open: boolean) => `${meal}: riepilogo dei nutrienti, ${open ? 'chiudi' : 'apri'}`,
    fats: "Grassi",
    carbs: "Carboidrati",
    proteins: "Proteine",
    rdi: "AR",
    emptyMeal: "Ancora nessuna voce in questo pasto. Usa + per aggiungere alimenti.",
    water: "Acqua",
    addWater: "Aggiungi acqua",
    goalReached: "Obiettivo raggiunto",
    left: "mancano ",
    editEntry: (name: string, kcal: string) => `Modifica ${name}, ${kcal} chilocalorie`,
    portion: "porzione",
    portions: "porzioni",
  },
});

// Text inside fixed-size rings and cards stops growing here, so large accessibility sizes do not clip it.
const CARD_TEXT = 1.3;
export function NutritionDiaryContent({
  initialDate,
  initialOpenMeal,
}: {
  initialDate?: string;
  initialOpenMeal?: Meal;
}) {
  const theme = useAppTheme();
  const styles = useAppThemeStyles(baseStyles);
  const ui = useAppThemeStyles(wellnessUiBase);
  const state = useWellness();
  const action = useWellnessAction();
  const today = useToday();
  const [picked, setPicked] = useState(() => pickedDay(initialDate, today));
  const date = picked ?? today;
  const [expandedMeals, setExpandedMeals] = useState<Partial<Record<Meal, boolean>>>(() =>
    initialOpenMeal && !isMealCollapsed(date, initialOpenMeal)
      ? { [initialOpenMeal]: true }
      : {},
  );
  const [quickAddMeal, setQuickAddMeal] = useState<Meal | null>(null);
  const [waterSheet, setWaterSheet] = useState(false);
  const entries = entriesOnDate(state.documents, date);
  const totals = totalNutrients(entries.map((d) => d.data));
  const settingsDocument = documentsOf(state.documents, "nutrition-settings")[0];
  const settings = settingsDocument?.data;
  const water = documentsOf(state.documents, "water").filter(
    (d) => d.data.date === date,
  );
  const savedWaterMl = water.reduce((sum, d) => sum + d.data.amountMl, 0);
  // Water just added that has not reached the store yet: shown at once.
  const [pendingWater, setPendingWater] = useState<
    { id: string; date: string; ml: number }[]
  >([]);
  const storedIds = new Set(state.documents.map((d) => d.id));
  const livePendingWater = pendingWater.filter((p) => !storedIds.has(p.id));
  const waterMl =
    savedWaterMl +
    livePendingWater
      .filter((p) => p.date === date)
      .reduce((sum, p) => sum + p.ml, 0);
  const waterGoalMl = settings?.waterMl ?? waterGoalFromKcal(settings?.kcal);

  function addWater(ml: number) {
    const owner = action.owner;
    if (!owner) return;
    const id = randomUUID();
    setPendingWater((current) => [...current, { id, date, ml }]);
    saveDocument(owner, "water", { date, amountMl: ml }, id).catch((e) => {
      setPendingWater((current) => current.filter((p) => p.id !== id));
      action.setError(appMessage(e, s.saveFailed));
    });
  }

  /** Takes water back, newest entries first: for when too much was added by mistake. */
  function removeWater(ml: number) {
    if (savedWaterMl <= 0 || livePendingWater.length) return;
    void action.run(async (owner) => {
      let remaining = Math.min(ml, savedWaterMl);
      const newestFirst = [...water].sort((a, b) => b.updatedAt - a.updatedAt);
      for (const entry of newestFirst) {
        if (remaining <= 0) break;
        const reduction = Math.min(remaining, entry.data.amountMl);
        if (reduction === entry.data.amountMl) {
          await removeDocument(entry.id, owner);
        } else {
          await changeDocument(entry.id, owner, "water", (current) => ({
            ...current,
            amountMl: current.amountMl - reduction,
          }));
        }
        remaining -= reduction;
      }
    }, { refresh: false, sync: false });
  }

  function move(delta: number) {
    const d = new Date(`${date}T12:00:00`);
    d.setDate(d.getDate() + delta);
    setPicked(pickedDay(dayKey(d), today));
  }

  return (
    <>
      <View style={ui.between}>
        <Pressable accessibilityRole="button" accessibilityLabel={s.previousDay} onPress={() => move(-1)} style={styles.dateArrow}>
          <Ionicons name="chevron-back-outline" size={18} color={theme.text} />
        </Pressable>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={s.backToToday}
          onPress={() => setPicked(null)}
        >
          <Text style={ui.section}>
            {date === today
              ? s.today
              : new Date(`${date}T12:00:00`).toLocaleDateString(locale, {
                  day: "numeric",
                  month: "long",
                })}
          </Text>
        </Pressable>
        <Pressable accessibilityRole="button" accessibilityLabel={s.nextDay} onPress={() => move(1)} style={styles.dateArrow}>
          <Ionicons name="chevron-forward-outline" size={18} color={theme.text} />
        </Pressable>
      </View>

      <NutritionEnergySummary
        totals={totals}
        settings={settings}
      />

      {(Object.entries(MEALS) as [Meal, string][]).map(([meal, label]) => {
        const foods = entries.filter((e) => e.data.meal === meal);
        const mealTotals = totalNutrients(foods.map((e) => e.data));
        const expanded = expandedMeals[meal] ?? (foods.length > 0 && !isMealCollapsed(date, meal));
        const mealIcon =
          meal === "breakfast"
            ? "sunny-outline"
            : meal === "lunch"
              ? "partly-sunny-outline"
              : meal === "dinner"
                ? "moon-outline"
                : "nutrition-outline";
        const kcalShare =
          settings?.kcal && mealTotals.kcal !== null
            ? `${Math.round((mealTotals.kcal / settings.kcal) * 100)}%`
            : "—";

        const toggle = () => {
          setMealCollapsed(date, meal, expanded);
          setExpandedMeals((current) => ({ ...current, [meal]: !expanded }));
        };

        return (
          <View key={meal} style={styles.mealCard}>
            <View style={styles.mealHeader}>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={s.mealToggle(label, expanded)}
                accessibilityState={{ expanded }}
                onPress={toggle}
                style={styles.mealTitleButton}
              >
                <Ionicons name={mealIcon} size={22} color={theme.text} />
                <View style={styles.mealTitleCopy}>
                  <Text maxFontSizeMultiplier={CARD_TEXT} style={styles.mealTitle}>{label}</Text>
                  <Text maxFontSizeMultiplier={CARD_TEXT} style={styles.mealEnergy}>
                    {formatNutrient(mealTotals.kcal)}
                    <Text style={styles.mealEnergyUnit}> kcal</Text>
                  </Text>
                </View>
              </Pressable>
              <AddIconButton
                accessibilityLabel={s.addTo(label)}
                onPress={() => setQuickAddMeal(meal)}
              />
            </View>

            <Pressable
              accessibilityRole="button"
              accessibilityLabel={s.summaryToggle(label, expanded)}
              accessibilityState={{ expanded }}
              onPress={toggle}
              style={styles.mealMacros}
            >
              {([
                { label: s.fats, value: formatNutrient(mealTotals.fat, 1) },
                { label: s.carbs, value: formatNutrient(mealTotals.carbs, 1) },
                { label: s.proteins, value: formatNutrient(mealTotals.protein, 1) },
                { label: s.rdi, value: kcalShare },
              ] as const).map((item) => (
                <View key={item.label} style={styles.mealMacro}>
                  <Text maxFontSizeMultiplier={CARD_TEXT} numberOfLines={1} style={styles.mealMacroLabel}>
                    {item.label}
                  </Text>
                  <Text maxFontSizeMultiplier={CARD_TEXT} numberOfLines={1} style={styles.mealMacroValue}>
                    {item.value}
                    {item.value !== "—" && item.label !== s.rdi ? (
                      <Text style={styles.mealMacroUnit}> g</Text>
                    ) : null}
                  </Text>
                </View>
              ))}
              <Ionicons
                name={expanded ? "chevron-up-outline" : "chevron-down-outline"}
                size={16}
                color={theme.secondaryText}
              />
            </Pressable>

            {expanded && !foods.length && (
              <Text style={[ui.secondary, styles.emptyMeal]}>
                {s.emptyMeal}
              </Text>
            )}

            {expanded &&
              foods.map((entry) => (
                <FoodDiaryEntry
                  key={entry.id}
                  entry={entry}
                  dailyKcal={settings?.kcal ?? null}
                />
              ))}

          </View>
        );
      })}

      <View style={styles.waterCard}>
        <View style={styles.waterHeader}>
          <Ionicons name="water-outline" size={22} color={theme.text} />
          <View style={styles.waterTitleBlock}>
            <Text maxFontSizeMultiplier={CARD_TEXT} style={styles.waterTitle}>{s.water}</Text>
            <Tween value={waterMl}>{(shown) => (
              <Text maxFontSizeMultiplier={CARD_TEXT} style={styles.waterAmount}>
                {Math.round(shown)}
                <Text style={styles.waterGoal}>{waterGoalMl ? ` / ${waterGoalMl} ml` : " ml"}</Text>
              </Text>
            )}</Tween>
          </View>
          <AddIconButton accessibilityLabel={s.addWater} disabled={action.busy} onPress={() => setWaterSheet(true)} />
        </View>
        <Tween value={waterMl}>{(shown) => (
        <View style={styles.waterProgress}>
          <View style={[styles.waterTrack, { backgroundColor: theme.statusBar === "light" ? "rgba(255,255,255,0.12)" : "#E6E9EF" }]}>
            <View style={[styles.waterFill, { width: `${waterGoalMl ? Math.min(100, (shown / waterGoalMl) * 100) : 0}%` }]} />
          </View>
          {/* The two ends of the bar: how far along on the left, what is left on the right. */}
          {!!waterGoalMl && (
            <View style={styles.waterEnds}>
              <Text maxFontSizeMultiplier={CARD_TEXT} style={styles.waterEndValue}>{Math.round((shown / waterGoalMl) * 100)}%</Text>
              <Text maxFontSizeMultiplier={CARD_TEXT} style={styles.waterLeft}>
                {shown >= waterGoalMl ? s.goalReached : <>{s.left}<Text style={styles.waterEndValue}>{Math.round(waterGoalMl - shown)} ml</Text></>}
              </Text>
            </View>
          )}
        </View>
        )}</Tween>
      </View>

      <ErrorText text={action.error || state.error} />
      {waterSheet && (
        <WaterSheet totalMl={waterMl} goalMl={waterGoalMl ?? null} onAdd={addWater} onRemove={removeWater} onClose={() => setWaterSheet(false)} />
      )}
      <NutritionQuickAdd
        visible={quickAddMeal !== null}
        date={date}
        meal={quickAddMeal ?? "snacks"}
        onClose={() => setQuickAddMeal(null)}
      />
    </>
  );
}

function FoodDiaryEntry({
  entry,
  dailyKcal,
}: {
  entry: ReturnType<typeof entriesOnDate>[number];
  dailyKcal: number | null;
}) {
  const theme = useAppTheme();
  const styles = useAppThemeStyles(baseStyles);
  const nutrients = entryNutrients(entry.data);
  const share = dailyKcal && nutrients.kcal !== null
    ? `${Math.round((nutrients.kcal / dailyKcal) * 100)}%`
    : "—";
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={s.editEntry(entry.data.food.name, formatNutrient(nutrients.kcal))}
      onPress={() => router.push({ pathname: "/nutrition/add", params: { entryId: entry.id } })}
      style={styles.foodEntry}
    >
      <View style={styles.foodEntryTop}>
        <View style={styles.foodEntryNameBlock}>
          <Text maxFontSizeMultiplier={CARD_TEXT} numberOfLines={2} style={styles.foodEntryName}>
            {entry.data.food.name}
          </Text>
          <Text maxFontSizeMultiplier={CARD_TEXT} numberOfLines={1} style={styles.foodEntryServing}>
            {formatNutrient(entry.data.amount, 2)} {entry.data.food.basis === "portion" ? (entry.data.amount === 1 ? s.portion : s.portions) : entry.data.food.basis}
            {entry.data.food.brand ? ` · ${brandLabel(entry.data.food.brand)}` : ""}
          </Text>
        </View>
        <View style={styles.foodEntryKcalBlock}>
          <Text maxFontSizeMultiplier={CARD_TEXT} style={styles.foodEntryKcal}>{formatNutrient(nutrients.kcal)}</Text>
          <Ionicons name="chevron-forward" size={16} color={theme.secondaryText} />
        </View>
      </View>
      <View style={styles.foodEntryMacros}>
        {[nutrients.fat, nutrients.carbs, nutrients.protein].map((value, index) => (
          <Text maxFontSizeMultiplier={CARD_TEXT} key={index} style={styles.foodEntryMacro}>
            {formatNutrient(value, 1)}
          </Text>
        ))}
        <Text maxFontSizeMultiplier={CARD_TEXT} style={styles.foodEntryMacro}>{share}</Text>
      </View>
    </Pressable>
  );
}

const baseStyles = StyleSheet.create({
  dateArrow: { width: 44, height: 44, alignItems: "center", justifyContent: "center" },
  mealCard: { ...softCard, borderRadius: 22, backgroundColor: theme.surface },
  mealHeader: { minHeight: 67, paddingHorizontal: 15, flexDirection: "row", alignItems: "center", gap: 12 },
  mealTitleButton: { flex: 1, minWidth: 0, minHeight: 58, flexDirection: "row", alignItems: "center", gap: 12 },
  mealTitleCopy: { flex: 1, minWidth: 0, gap: 3 },
  mealTitle: { color: theme.text, fontSize: 18, fontWeight: "600", letterSpacing: -0.4 },
  mealEnergy: { color: theme.text, fontSize: 15, fontWeight: "600", fontVariant: ["tabular-nums"] },
  mealEnergyUnit: { color: theme.secondaryText, fontSize: 11, fontWeight: "400" },
  mealMacros: { minHeight: 54, paddingHorizontal: 15, flexDirection: "row", alignItems: "center", gap: 8 },
  mealMacro: { flex: 1, minWidth: 0, gap: 3 },
  mealMacroLabel: { color: theme.secondaryText, fontSize: 9 },
  mealMacroValue: { color: theme.text, fontSize: 12, fontWeight: "500", fontVariant: ["tabular-nums"] },
  mealMacroUnit: { color: theme.secondaryText, fontSize: 9, fontWeight: "400" },
  emptyMeal: { paddingHorizontal: 15, paddingVertical: 14 },
  foodEntry: { paddingHorizontal: 15, paddingVertical: 12, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: theme.border, gap: 10 },
  foodEntryTop: { flexDirection: "row", alignItems: "center", gap: 12 },
  foodEntryNameBlock: { flex: 1, minWidth: 0, gap: 4 },
  foodEntryName: { color: theme.text, fontSize: 15, fontWeight: "500", lineHeight: 19 },
  foodEntryServing: { color: theme.secondaryText, fontSize: 12 },
  foodEntryKcalBlock: { flexDirection: "row", alignItems: "center", gap: 7 },
  foodEntryKcal: { color: theme.text, fontSize: 15, fontWeight: "600", fontVariant: ["tabular-nums"] },
  foodEntryMacros: { flexDirection: "row", gap: 8, paddingLeft: 2 },
  foodEntryMacro: { flex: 1, color: theme.secondaryText, fontSize: 12, fontVariant: ["tabular-nums"] },
  waterCard: { ...softCard, borderRadius: 22, backgroundColor: theme.surface },
  waterHeader: { minHeight: 67, paddingHorizontal: 15, flexDirection: "row", alignItems: "center", gap: 12 },
  waterTitleBlock: { flex: 1, minWidth: 0, gap: 3 },
  waterTitle: { color: theme.text, fontSize: 18, fontWeight: "600", letterSpacing: -0.4 },
  waterAmount: { color: theme.text, fontSize: 15, fontWeight: "600", fontVariant: ["tabular-nums"] },
  waterGoal: { color: theme.secondaryText, fontSize: 11, fontWeight: "400" },
  waterProgress: { minHeight: 54, paddingHorizontal: 15, paddingBottom: 10, gap: 8, justifyContent: "center" },
  waterEnds: { flexDirection: "row", justifyContent: "space-between", alignItems: "baseline" },
  waterEndValue: { color: theme.text, fontSize: 12, fontWeight: "600", fontVariant: ["tabular-nums"] },
  waterLeft: {  color: theme.secondaryText, fontSize: 12, fontWeight: "500", fontVariant: ["tabular-nums"] },
  waterTrack: { height: 8, borderRadius: 4, overflow: "hidden" },
  waterFill: { height: "100%", borderRadius: 4, backgroundColor: WATER_COLOR },
});
