import { locale, strings } from '@/i18n';
import { dayKey } from '@/lib/day-key';

const s = strings({
  pt: {
    breakfast: "Pequeno-almoço",
    lunch: "Almoço",
    dinner: "Jantar",
    snacks: "Snacks",
    personalRecipe: "Receita pessoal",
    reviewProfile: "Revê a idade, altura, peso, atividade e objetivo.",
    invalidFood: "Este alimento contém dados inválidos.",
    reviewRecipe: "Revê os ingredientes e as porções da receita.",
    reviewIngredients: "Revê a quantidade dos ingredientes.",
    needName: "Indica um nome e uma quantidade de referência válidos.",
    missingFields: "Este alimento não tem todos os campos nutricionais.",
    reviewValues: "Revê os valores nutricionais. Deixa em branco o que não souberes.",
    incomplete: "Este alimento tem informação nutricional incompleta.",
    invalidPortion: "Indica uma porção válida.",
    invalidAmount: "Indica uma quantidade válida.",
    needIngredients: "Adiciona ingredientes e indica quantas porções rende a receita.",
    reviewTargets: "Revê as metas. Podes deixar qualquer uma em branco.",
    ageRange: "A idade tem de estar entre 14 e 100 anos.",
    heightRange: "A altura tem de estar entre 120 e 230 cm.",
    weightRange: "O peso tem de estar entre 30 e 300 kg.",
    invalidSex: "Escolhe uma opção válida para a fórmula de energia.",
    invalidActivity: "Escolhe um nível de atividade válido.",
    invalidGoal: "Escolhe um objetivo válido.",
  },
  en: {
    breakfast: "Breakfast",
    lunch: "Lunch",
    dinner: "Dinner",
    snacks: "Snacks",
    personalRecipe: "Personal recipe",
    reviewProfile: "Check your age, height, weight, activity and goal.",
    invalidFood: "This food contains invalid data.",
    reviewRecipe: "Check the recipe's ingredients and servings.",
    reviewIngredients: "Check the ingredient amounts.",
    needName: "Enter a valid name and reference amount.",
    missingFields: "This food is missing some nutrition fields.",
    reviewValues: "Check the nutrition values. Leave blank what you don't know.",
    incomplete: "This food has incomplete nutrition information.",
    invalidPortion: "Enter a valid serving.",
    invalidAmount: "Enter a valid amount.",
    needIngredients: "Add ingredients and enter how many servings the recipe makes.",
    reviewTargets: "Check your targets. You can leave any of them blank.",
    ageRange: "Age must be between 14 and 100.",
    heightRange: "Height must be between 120 and 230 cm.",
    weightRange: "Weight must be between 30 and 300 kg.",
    invalidSex: "Choose a valid option for the energy formula.",
    invalidActivity: "Choose a valid activity level.",
    invalidGoal: "Choose a valid goal.",
  },
  es: {
    breakfast: "Desayuno",
    lunch: "Almuerzo",
    dinner: "Cena",
    snacks: "Snacks",
    personalRecipe: "Receta personal",
    reviewProfile: "Revisa la edad, la altura, el peso, la actividad y el objetivo.",
    invalidFood: "Este alimento contiene datos no válidos.",
    reviewRecipe: "Revisa los ingredientes y las raciones de la receta.",
    reviewIngredients: "Revisa la cantidad de los ingredientes.",
    needName: "Indica un nombre y una cantidad de referencia válidos.",
    missingFields: "A este alimento le faltan campos nutricionales.",
    reviewValues: "Revisa los valores nutricionales. Deja en blanco lo que no sepas.",
    incomplete: "Este alimento tiene información nutricional incompleta.",
    invalidPortion: "Indica una ración válida.",
    invalidAmount: "Indica una cantidad válida.",
    needIngredients: "Añade ingredientes e indica cuántas raciones salen de la receta.",
    reviewTargets: "Revisa las metas. Puedes dejar cualquiera en blanco.",
    ageRange: "La edad debe estar entre 14 y 100 años.",
    heightRange: "La altura debe estar entre 120 y 230 cm.",
    weightRange: "El peso debe estar entre 30 y 300 kg.",
    invalidSex: "Elige una opción válida para la fórmula de energía.",
    invalidActivity: "Elige un nivel de actividad válido.",
    invalidGoal: "Elige un objetivo válido.",
  },
  fr: {
    breakfast: "Petit-déjeuner",
    lunch: "Déjeuner",
    dinner: "Dîner",
    snacks: "Collations",
    personalRecipe: "Recette personnelle",
    reviewProfile: "Vérifie l'âge, la taille, le poids, l'activité et l'objectif.",
    invalidFood: "Cet aliment contient des données non valides.",
    reviewRecipe: "Vérifie les ingrédients et les portions de la recette.",
    reviewIngredients: "Vérifie la quantité des ingrédients.",
    needName: "Indique un nom et une quantité de référence valides.",
    missingFields: "Il manque des champs nutritionnels à cet aliment.",
    reviewValues: "Vérifie les valeurs nutritionnelles. Laisse vide ce que tu ne sais pas.",
    incomplete: "Les informations nutritionnelles de cet aliment sont incomplètes.",
    invalidPortion: "Indique une portion valide.",
    invalidAmount: "Indique une quantité valide.",
    needIngredients: "Ajoute des ingrédients et indique combien de portions donne la recette.",
    reviewTargets: "Vérifie les objectifs. Tu peux en laisser vides.",
    ageRange: "L'âge doit être compris entre 14 et 100 ans.",
    heightRange: "La taille doit être comprise entre 120 et 230 cm.",
    weightRange: "Le poids doit être compris entre 30 et 300 kg.",
    invalidSex: "Choisis une option valide pour la formule d'énergie.",
    invalidActivity: "Choisis un niveau d'activité valide.",
    invalidGoal: "Choisis un objectif valide.",
  },
  de: {
    breakfast: "Frühstück",
    lunch: "Mittagessen",
    dinner: "Abendessen",
    snacks: "Snacks",
    personalRecipe: "Eigenes Rezept",
    reviewProfile: "Prüf Alter, Größe, Gewicht, Aktivität und Ziel.",
    invalidFood: "Dieses Lebensmittel enthält ungültige Daten.",
    reviewRecipe: "Prüf die Zutaten und Portionen des Rezepts.",
    reviewIngredients: "Prüf die Zutatenmengen.",
    needName: "Gib einen gültigen Namen und eine gültige Bezugsmenge an.",
    missingFields: "Diesem Lebensmittel fehlen Nährwertfelder.",
    reviewValues: "Prüf die Nährwerte. Lass leer, was du nicht weißt.",
    incomplete: "Die Nährwertangaben dieses Lebensmittels sind unvollständig.",
    invalidPortion: "Gib eine gültige Portion an.",
    invalidAmount: "Gib eine gültige Menge an.",
    needIngredients: "Füg Zutaten hinzu und gib an, wie viele Portionen das Rezept ergibt.",
    reviewTargets: "Prüf die Ziele. Du kannst jedes leer lassen.",
    ageRange: "Das Alter muss zwischen 14 und 100 Jahren liegen.",
    heightRange: "Die Größe muss zwischen 120 und 230 cm liegen.",
    weightRange: "Das Gewicht muss zwischen 30 und 300 kg liegen.",
    invalidSex: "Wähl eine gültige Option für die Energieformel.",
    invalidActivity: "Wähl ein gültiges Aktivitätsniveau.",
    invalidGoal: "Wähl ein gültiges Ziel.",
  },
  it: {
    breakfast: "Colazione",
    lunch: "Pranzo",
    dinner: "Cena",
    snacks: "Spuntini",
    personalRecipe: "Ricetta personale",
    reviewProfile: "Controlla età, altezza, peso, attività e obiettivo.",
    invalidFood: "Questo alimento contiene dati non validi.",
    reviewRecipe: "Controlla gli ingredienti e le porzioni della ricetta.",
    reviewIngredients: "Controlla la quantità degli ingredienti.",
    needName: "Indica un nome e una quantità di riferimento validi.",
    missingFields: "A questo alimento mancano alcuni campi nutrizionali.",
    reviewValues: "Controlla i valori nutrizionali. Lascia vuoto ciò che non sai.",
    incomplete: "Le informazioni nutrizionali di questo alimento sono incomplete.",
    invalidPortion: "Indica una porzione valida.",
    invalidAmount: "Indica una quantità valida.",
    needIngredients: "Aggiungi ingredienti e indica quante porzioni rende la ricetta.",
    reviewTargets: "Controlla gli obiettivi. Puoi lasciarne vuoto qualsiasi.",
    ageRange: "L'età deve essere tra 14 e 100 anni.",
    heightRange: "L'altezza deve essere tra 120 e 230 cm.",
    weightRange: "Il peso deve essere tra 30 e 300 kg.",
    invalidSex: "Scegli un'opzione valida per la formula dell'energia.",
    invalidActivity: "Scegli un livello di attività valido.",
    invalidGoal: "Scegli un obiettivo valido.",
  },
});

/** Stored in the brand field of the person's own recipes; `brandLabel` translates it on screen. */
export const RECIPE_BRAND = "Receita pessoal";
export const brandLabel = (brand: string) => (brand === RECIPE_BRAND ? s.personalRecipe : brand);

export const MEALS = {
  breakfast: s.breakfast,
  lunch: s.lunch,
  dinner: s.dinner,
  snacks: s.snacks,
} as const;
export type Meal = keyof typeof MEALS;
const NUTRIENTS = [
  "kcal",
  "protein",
  "carbs",
  "fat",
  "fiber",
  "sugar",
  "salt",
] as const;
type Nutrient = (typeof NUTRIENTS)[number];
export type Nutrients = Record<Nutrient, number | null>;
export const unknownNutrients = (): Nutrients => ({
  kcal: null,
  protein: null,
  carbs: null,
  fat: null,
  fiber: null,
  sugar: null,
  salt: null,
});
const NUTRITION_DETAIL_KEYS = [
  "energyKj",
  "saturatedFat",
  "monounsaturatedFat",
  "polyunsaturatedFat",
  "cholesterolMg",
  "potassiumMg",
] as const;
type NutritionDetailKey = (typeof NUTRITION_DETAIL_KEYS)[number];
type NutritionDetails = Record<NutritionDetailKey, number | null>;
export const unknownNutritionDetails = (): NutritionDetails => ({
  energyKj: null,
  saturatedFat: null,
  monounsaturatedFat: null,
  polyunsaturatedFat: null,
  cholesterolMg: null,
  potassiumMg: null,
});
export type Food = {
  id: string;
  name: string;
  brand: string;
  basis: "g" | "ml" | "portion";
  basisAmount: number;
  nutrients: Nutrients;
  nutritionDetails?: NutritionDetails;
  /** Short data provenance or recipe-variation note shown with curated foods. */
  nutritionNote?: string;
  servingAmount: number | null;
  servingLabel: string;
  /** `fatsecret` is only in foods saved by old versions: they must stay valid. */
  source: "manual" | "openfoodfacts" | "fatsecret" | "restaurant" | "portfir" | "curated" | "recipe";
  sourceUrl?: string;
  barcode?: string;
  favorite: boolean;
  ingredients?: { food: Food; amount: number }[];
  recipePortions?: number;
};
export type FoodEntry = {
  date: string;
  meal: Meal;
  food: Food;
  amount: number;
};
export type NutritionSettings = {
  kcal: number | null;
  protein: number | null;
  carbs: number | null;
  fat: number | null;
  waterMl: number | null;
  ageYears?: number | null;
  heightCm?: number | null;
  weightKg?: number | null;
  formulaSex?: "female" | "male" | null;
  activityLevel?: NutritionActivityLevel | null;
  nutritionGoal?: NutritionGoal | null;
};
export type NutritionActivityLevel = "low" | "light" | "moderate" | "high";
export type NutritionGoal = "lose" | "maintain" | "gain";
export type NutritionEstimateInput = {
  ageYears: number;
  heightCm: number;
  weightKg: number;
  formulaSex: "female" | "male";
  activityLevel: NutritionActivityLevel;
  nutritionGoal: NutritionGoal;
};

/** Estimate daily calories with the Mifflin-St Jeor equation and activity factors. */
export function estimateNutritionTargets(input: NutritionEstimateInput) {
  validateNutritionEstimateInput(input);
  const restingEnergy =
    10 * input.weightKg +
    6.25 * input.heightCm -
    5 * input.ageYears +
    (input.formulaSex === "male" ? 5 : -161);
  const activityFactor: Record<NutritionActivityLevel, number> = {
    low: 1.2,
    light: 1.375,
    moderate: 1.55,
    high: 1.725,
  };
  const goalFactor: Record<NutritionGoal, number> = {
    lose: 0.9,
    maintain: 1,
    gain: 1.1,
  };
  const kcal = Math.round(
    restingEnergy *
      activityFactor[input.activityLevel] *
      goalFactor[input.nutritionGoal],
  );
  return {
    kcal,
    protein: Math.round((kcal * 0.25) / 4),
    carbs: Math.round((kcal * 0.5) / 4),
    fat: Math.round((kcal * 0.25) / 9),
  };
}

export function validateNutritionEstimateInput(input: NutritionEstimateInput) {
  if (
    !Number.isInteger(input.ageYears) || input.ageYears < 14 || input.ageYears > 100 ||
    !Number.isFinite(input.heightCm) || input.heightCm < 120 || input.heightCm > 230 ||
    !Number.isFinite(input.weightKg) || input.weightKg < 30 || input.weightKg > 300 ||
    !["female", "male"].includes(input.formulaSex) ||
    !["low", "light", "moderate", "high"].includes(input.activityLevel) ||
    !["lose", "maintain", "gain"].includes(input.nutritionGoal)
  ) throw new Error(s.reviewProfile);
}
export type WaterEntry = { date: string; amountMl: number };
export type WeightEntry = { date: string; kg: number };
export function validDateKey(value: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const d = new Date(`${value}T12:00:00`);
  return Number.isFinite(+d) && dayKey(d) === value;
}
export function validateFood(food: Food, depth = 0) {
  if (
    !food ||
    depth > 2 ||
    typeof food.id !== "string" ||
    !food.id ||
    food.id.length > 200 ||
    typeof food.name !== "string" ||
    typeof food.brand !== "string" ||
    food.brand.length > 150 ||
    typeof food.servingLabel !== "string" ||
    food.servingLabel.length > 150 ||
    typeof food.favorite !== "boolean" ||
    !["manual", "openfoodfacts", "fatsecret", "restaurant", "portfir", "curated", "recipe"].includes(food.source) ||
    (food.nutritionNote !== undefined &&
      (typeof food.nutritionNote !== "string" || food.nutritionNote.length > 200)) ||
    !food.nutrients ||
    (food.sourceUrl !== undefined &&
      !(food.source === "openfoodfacts"
        ? /^https:\/\/world\.openfoodfacts\.org\/product\/\d{8,14}$/.test(food.sourceUrl)
        : food.source === "fatsecret"
          ? /^https:\/\/(?:www\.|foods\.)?fatsecret\.(?:com|pt)\//.test(food.sourceUrl)
          : food.source === "restaurant"
            ? (
                /^https:\/\/(?:www\.)?(?:mcdonalds\.pt\/(?:produtos\/|media\/)|h3\.com\/|kfc\.pt\/|tacobell\.pt\/)/.test(food.sourceUrl) ||
                /^https:\/\/static\.burgerkingencasa\.es\/bkhomewebsite\/pt\/nutrition_pt\.pdf$/.test(food.sourceUrl) ||
                /^https:\/\/(?:www\.)?vivabem\.pt\/tabelas\/tabela_taco_bell\.pdf$/.test(food.sourceUrl)
              )
            : food.source === "portfir" || food.source === "curated"
              ? /^https:\/\/portfir\.insa\.min-saude\.pt\//.test(food.sourceUrl)
                || (food.source === "curated" && /^https:\/\/www\.ipsantarem\.pt\/wp-content\/uploads\/2025\/09\/22\.26-18\.Ementa\.2025-IPS_ESDRM\.pdf$/.test(food.sourceUrl))
                || (food.source === "curated" && /^https:\/\/www\.matvaretabellen\.no\/en\/sushi-nigiri-salmon\/$/.test(food.sourceUrl))
                || (food.source === "curated" && /^https:\/\/www\.ars\.usda\.gov\/ARSUserFiles\/80400525\/Data\/Beef\/Retail_Beef_Cuts03\.pdf$/.test(food.sourceUrl))
          : false))
  )
    throw new Error(s.invalidFood);
  if (food.ingredients !== undefined) {
    if (
      !Array.isArray(food.ingredients) ||
      food.ingredients.length > 100 ||
      food.source !== "recipe" ||
      !Number.isFinite(food.recipePortions) ||
      food.recipePortions! <= 0 ||
      food.recipePortions! > 1000
    )
      throw new Error(s.reviewRecipe);
    for (const item of food.ingredients) {
      validateFood(item.food, depth + 1);
      if (
        !Number.isFinite(item.amount) ||
        item.amount <= 0 ||
        item.amount > 100000
      )
        throw new Error(s.reviewIngredients);
    }
  }
  if (
    !food.name.trim() ||
    food.name.length > 150 ||
    !["g", "ml", "portion"].includes(food.basis) ||
    !Number.isFinite(food.basisAmount) ||
    food.basisAmount <= 0 ||
    food.basisAmount > 10000
  )
    throw new Error(s.needName);
  for (const key of NUTRIENTS) {
    if (!Object.prototype.hasOwnProperty.call(food.nutrients, key))
      throw new Error(s.missingFields);
    const n = food.nutrients[key];
    if (
      n !== null && n !== undefined &&
      (!Number.isFinite(n) || n < 0 || n > (key === "kcal" ? 10000 : 1000))
    )
      throw new Error(s.reviewValues);
  }
  if (food.nutritionDetails) {
    for (const key of NUTRITION_DETAIL_KEYS) {
      if (!Object.prototype.hasOwnProperty.call(food.nutritionDetails, key))
        throw new Error(s.incomplete);
      const value = food.nutritionDetails[key];
      const maximum =
        key === "energyKj"
          ? 50000
          : key === "cholesterolMg" || key === "potassiumMg"
            ? 100000
            : 1000;
      if (
        value !== null &&
        value !== undefined &&
        (!Number.isFinite(value) || value < 0 || value > maximum)
      )
        throw new Error(s.reviewValues);
    }
  }
  if (
    food.servingAmount !== null &&
    (!Number.isFinite(food.servingAmount) ||
      food.servingAmount <= 0 ||
      food.servingAmount > 10000)
  )
    throw new Error(s.invalidPortion);
}
export function entryNutrients(
  entry: Pick<FoodEntry, "food" | "amount">,
): Nutrients {
  if (
    !Number.isFinite(entry.amount) ||
    entry.amount <= 0 ||
    entry.amount > 100000
  )
    throw new Error(s.invalidAmount);
  validateFood(entry.food);
  const factor = entry.amount / entry.food.basisAmount;
  return Object.fromEntries(
    NUTRIENTS.map((key) => [
      key,
      entry.food.nutrients[key] === null
        ? null
        : entry.food.nutrients[key]! * factor,
    ]),
  ) as Nutrients;
}
export function entryNutritionDetails(
  entry: Pick<FoodEntry, "food" | "amount">,
): NutritionDetails {
  if (
    !Number.isFinite(entry.amount) ||
    entry.amount <= 0 ||
    entry.amount > 100000
  )
    throw new Error(s.invalidAmount);
  validateFood(entry.food);
  const factor = entry.amount / entry.food.basisAmount;
  return Object.fromEntries(
    NUTRITION_DETAIL_KEYS.map((key) => {
      const value = entry.food.nutritionDetails?.[key];
      return [key, value == null ? null : value * factor];
    }),
  ) as NutritionDetails;
}
function totalNutritionDetails(
  entries: Pick<FoodEntry, "food" | "amount">[],
): NutritionDetails {
  if (!entries.length)
    return Object.fromEntries(
      NUTRITION_DETAIL_KEYS.map((key) => [key, 0]),
    ) as NutritionDetails;
  const values = entries.map(entryNutritionDetails);
  return Object.fromEntries(
    NUTRITION_DETAIL_KEYS.map((key) => {
      return [
        key,
        values.some((value) => value[key] === null)
          ? null
          : values.reduce((sum, value) => sum + value[key]!, 0),
      ];
    }),
  ) as NutritionDetails;
}
export function totalNutrients(
  entries: Pick<FoodEntry, "food" | "amount">[],
): Nutrients {
  if (!entries.length)
    return Object.fromEntries(NUTRIENTS.map((key) => [key, 0])) as Nutrients;
  const values = entries.map(entryNutrients);
  return Object.fromEntries(
    NUTRIENTS.map((key) => {
      return [
        key,
        values.some((value) => value[key] === null)
          ? null
          : values.reduce((sum, value) => sum + value[key]!, 0),
      ];
    }),
  ) as Nutrients;
}
export function recipeFood(
  id: string,
  name: string,
  ingredients: { food: Food; amount: number }[],
  portions: number,
): Food {
  if (
    !ingredients.length ||
    ingredients.length > 100 ||
    !Number.isFinite(portions) ||
    portions <= 0 ||
    portions > 1000
  )
    throw new Error(s.needIngredients);
  const totals = totalNutrients(ingredients);
  const detailTotals = totalNutritionDetails(ingredients);
  const food: Food = {
    id,
    name: name.trim(),
    brand: RECIPE_BRAND,
    basis: "portion",
    basisAmount: 1,
    nutrients: Object.fromEntries(
      NUTRIENTS.map((key) => [
        key,
        totals[key] === null ? null : totals[key]! / portions,
      ]),
    ) as Nutrients,
    nutritionDetails: Object.fromEntries(
      NUTRITION_DETAIL_KEYS.map((key) => [
        key,
        detailTotals[key] === null ? null : detailTotals[key]! / portions,
      ]),
    ) as NutritionDetails,
    servingAmount: 1,
    servingLabel: "porção",
    source: "recipe",
    favorite: false,
    ingredients,
    recipePortions: portions,
  };
  validateFood(food);
  return food;
}
/** Daily water goal worked out from the calorie goal: about 1 ml per kcal, to the nearest 50 ml, kept between 1.5 and 4 litres. */
export function waterGoalFromKcal(kcal: number | null | undefined): number | null {
  if (kcal === null || kcal === undefined || !Number.isFinite(kcal) || kcal <= 0) return null;
  return Math.min(4000, Math.max(1500, Math.round(kcal / 50) * 50));
}
export function validateNutritionSettings(settings: NutritionSettings) {
  for (const key of ["kcal", "protein", "carbs", "fat", "waterMl"] as const)
    if (
      settings[key] !== null &&
      (!Number.isFinite(settings[key]) ||
        settings[key]! <= 0 ||
        settings[key]! > (key === "kcal" || key === "waterMl" ? 20000 : 1000))
    )
      throw new Error(s.reviewTargets);
  if (settings.ageYears !== undefined && settings.ageYears !== null && (!Number.isInteger(settings.ageYears) || settings.ageYears < 14 || settings.ageYears > 100))
    throw new Error(s.ageRange);
  if (settings.heightCm !== undefined && settings.heightCm !== null && (!Number.isFinite(settings.heightCm) || settings.heightCm < 120 || settings.heightCm > 230))
    throw new Error(s.heightRange);
  if (settings.weightKg !== undefined && settings.weightKg !== null && (!Number.isFinite(settings.weightKg) || settings.weightKg < 30 || settings.weightKg > 300))
    throw new Error(s.weightRange);
  if (settings.formulaSex !== undefined && settings.formulaSex !== null && !["female", "male"].includes(settings.formulaSex))
    throw new Error(s.invalidSex);
  if (settings.activityLevel !== undefined && settings.activityLevel !== null && !["low", "light", "moderate", "high"].includes(settings.activityLevel))
    throw new Error(s.invalidActivity);
  if (settings.nutritionGoal !== undefined && settings.nutritionGoal !== null && !["lose", "maintain", "gain"].includes(settings.nutritionGoal))
    throw new Error(s.invalidGoal);
}
export function formatNutrient(value: number | null, decimals = 0) {
  return value === null
    ? "—"
    : value.toLocaleString(locale, { maximumFractionDigits: decimals });
}
