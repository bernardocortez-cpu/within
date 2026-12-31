import { documentsOf, type WellnessDocument } from "../wellness/model";
import { listDocuments, saveDocument } from "../wellness/store";
import { entryNutrients, validDateKey, validateFood, type Food, type FoodEntry } from "./model";
import { strings } from '@/i18n';
import { dayKey } from '@/lib/day-key';
const s = strings({
  pt: {
    invalidMeal: "Escolhe uma data e uma refeição válidas.",
  },
  en: {
    invalidMeal: "Choose a valid date and meal.",
  },
  es: {
    invalidMeal: "Elige una fecha y una comida válidas.",
  },
  fr: {
    invalidMeal: "Choisis une date et un repas valides.",
  },
  de: {
    invalidMeal: "Wähl ein gültiges Datum und eine gültige Mahlzeit.",
  },
  it: {
    invalidMeal: "Scegli una data e un pasto validi.",
  },
});

export async function rememberFood(owner: string, food: Food) {
  validateFood(food);
  const existing = documentsOf(await listDocuments(owner, "food"), "food").find((d) => d.data.id === food.id);
  return saveDocument(
    owner,
    "food",
    { ...food, favorite: existing?.data.favorite ?? food.favorite },
    existing?.id,
  );
}
export async function saveMeal(owner: string, data: FoodEntry, id?: string) {
  if (
    !validDateKey(data.date) ||
    !["breakfast", "lunch", "dinner", "snacks"].includes(data.meal)
  )
    throw new Error(s.invalidMeal);
  entryNutrients(data);
  return saveDocument(
    owner,
    "meal",
    { ...data, food: { ...data.food, ingredients: undefined } },
    id,
  );
}
export function entriesOnDate(docs: WellnessDocument[], date = dayKey()) {
  return documentsOf(docs, "meal").filter((d) => d.data.date === date);
}
