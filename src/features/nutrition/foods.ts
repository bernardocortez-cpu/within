import type { Food } from "./model";
import { prefixMatches, filterFoodMatches, rankFoodMatches } from "./search-ranking";
import {
  barcodeOpenFoodFacts,
  getOpenFoodFactsFood,
  searchOpenFoodFacts,
} from "./openfoodfacts";
import { officialRestaurantFoods } from "./official-restaurant-foods";
import { PORTFIR_FOODS, portfirFoodsForQuery } from "./portfir-foods";
import { CURATED_FOODS, curatedFoodsForQuery } from "./curated-foods";
import { countryFoodsForQuery, hasCountryFoods } from "./country-foods";
import { strings } from '@/i18n';
import { foldAccents } from "@/lib/accents";

const s = strings({
  pt: {
    tooShort: "Escreve pelo menos duas letras.",
    wait: "Aguarda alguns segundos antes de pesquisar novamente.",
    invalidBarcode: "Indica um código de barras com 8 a 13 algarismos.",
  },
  en: {
    tooShort: "Type at least two letters.",
    wait: "Wait a few seconds before searching again.",
    invalidBarcode: "Enter a barcode with 8 to 13 digits.",
  },
  es: {
    tooShort: "Escribe al menos dos letras.",
    wait: "Espera unos segundos antes de volver a buscar.",
    invalidBarcode: "Indica un código de barras de 8 a 13 dígitos.",
  },
  fr: {
    tooShort: "Écris au moins deux lettres.",
    wait: "Attends quelques secondes avant de relancer la recherche.",
    invalidBarcode: "Indique un code-barres de 8 à 13 chiffres.",
  },
  de: {
    tooShort: "Gib mindestens zwei Buchstaben ein.",
    wait: "Warte ein paar Sekunden, bevor du erneut suchst.",
    invalidBarcode: "Gib einen Barcode mit 8 bis 13 Ziffern ein.",
  },
  it: {
    tooShort: "Scrivi almeno due lettere.",
    wait: "Aspetta qualche secondo prima di cercare di nuovo.",
    invalidBarcode: "Indica un codice a barre da 8 a 13 cifre.",
  },
});

interface FoodProvider {
  search: (query: string) => Promise<Food[]>;
  barcode: (barcode: string) => Promise<Food | null>;
  details: (food: Food) => Promise<Food>;
}

let lastSearch = 0;
const cache = new Map<string, { at: number; foods: Food[] }>();
const foodsWithCalories = (foods: Food[]) =>
  foods.filter((food) => food.nutrients.kcal !== null);
const normalizeIdentityPart = (value: string) =>
  foldAccents(value).toLocaleLowerCase("pt-PT").replace(/[^\p{L}\p{N}]+/gu, " ").trim();
const uniqueFoods = (foods: Food[]) => {
  const seen = new Set<string>();
  return foods.filter((food) => {
    const identity = `${normalizeIdentityPart(food.name)}|${normalizeIdentityPart(food.brand)}`;
    if (seen.has(identity)) return false;
    seen.add(identity);
    return true;
  });
};
const rank = (query: string, foods: Food[]) =>
  rankFoodMatches(query, uniqueFoods(foods));

// A food that is also in the INSA table shows the official values instead of ours.
const official = new Set([
  ...PORTFIR_FOODS.map(food => food.name),
  // Ours, which the INSA table has under another name.
  "Aveia em flocos", "Pão integral", "Iogurte grego", "Tomate", "Pepino", "Leite meio-gordo", "Leite magro", "Lombo de porco assado",
].map(normalizeIdentityPart));
const preferOfficial = (foods: Food[]) => foods.filter(food => !official.has(normalizeIdentityPart(food.name)));

// What the app knows without the network: the country's own list, or the Portuguese catalogue.
const catalogueFor = (text: string) => foodsWithCalories(hasCountryFoods
  ? countryFoodsForQuery(text)
  : [
      ...preferOfficial(curatedFoodsForQuery(text)),
      ...portfirFoodsForQuery(text),
      ...officialRestaurantFoods(text),
    ]);

/**
 * Foods to show before the search is sent, without going to the network (Open Food Facts does not allow searching
 * on every letter): the person's usual foods for this meal first, then the foods of their country.
 */
export function suggestFoods(query: string, usual: Food[] = []): Food[] {
  const text = query.trim();
  if (!text) return usual.slice(0, 6);
  if (text.length < 2) return [];
  const mine = prefixMatches(text, usual, food => [`${food.name} ${food.brand}`]);
  const found = hasCountryFoods
    ? countryFoodsForQuery(text)
    : prefixMatches(text, [...preferOfficial(CURATED_FOODS), ...PORTFIR_FOODS, ...officialRestaurantFoods(text)], food => [`${food.name} ${food.brand}`]);
  return uniqueFoods([...mine, ...foodsWithCalories(found)]).slice(0, 20);
}

export const foodProvider: FoodProvider = {
  async search(query) {
    const text = query.trim();
    if (text.length < 2) throw new Error(s.tooShort);
    const key = text.toLocaleLowerCase("pt-PT");
    const curatedFoods = catalogueFor(text);
    const saved = cache.get(key);
    if (saved && Date.now() - saved.at < 300_000) return rank(text, saved.foods);
    if (Date.now() - lastSearch < 6_000) {
      if (curatedFoods.length) return rank(text, curatedFoods);
      throw new Error(s.wait);
    }
    lastSearch = Date.now();
    let catalogFoods: Food[] = [];
    try {
      catalogFoods = foodsWithCalories(await searchOpenFoodFacts(text));
    } catch (error) {
      // The local INSA and restaurant catalogs remain useful when the network
      // is offline or Open Food Facts is rate-limiting requests.
      if (!curatedFoods.length) throw error;
    }
    const foods = rank(text, [
      ...curatedFoods,
      ...filterFoodMatches(text, catalogFoods),
    ]);
    if (cache.size > 30) cache.delete(cache.keys().next().value!);
    cache.set(key, { at: Date.now(), foods });
    return foods;
  },
  async barcode(barcode) {
    const code = barcode.trim();
    if (!/^\d{8,14}$/.test(code))
      throw new Error(s.invalidBarcode);
    return barcodeOpenFoodFacts(code);
  },
  details(food) {
    return getOpenFoodFactsFood(food);
  },
};
