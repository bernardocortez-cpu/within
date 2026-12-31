import { language, region } from '@/i18n';
import lists from './country-foods.json';
import type { Food } from './model';
import { prefixMatches } from './search-ranking';

/** Names by language, then kcal, protein, carbs, fat, saturated, sugar, salt, fibre, potassium, and the origin. */
type Row = [Record<string, string>, (number | null)[], string];

const rows = (lists as unknown as Record<string, Row[]>)[region];

/** True in the EU countries that have their own list; Portugal and everywhere else use the Portuguese catalogue. */
export const hasCountryFoods = rows !== undefined;

const toFood = ([, values, origin]: Row, index: number, name: string): Food => {
  const [kcal, protein, carbs, fat, saturatedFat, sugar, salt, fiber, potassiumMg] = values;
  return {
    id: `curated:eu:${region}:${String(index + 1).padStart(3, '0')}`,
    name,
    brand: '',
    basis: 'g',
    basisAmount: 100,
    nutrients: { kcal, protein, carbs, fat, fiber, sugar, salt },
    nutritionDetails: {
      energyKj: kcal === null ? null : Math.round(kcal * 4.184),
      saturatedFat,
      monounsaturatedFat: null,
      polyunsaturatedFat: null,
      cholesterolMg: null,
      potassiumMg,
    },
    servingAmount: null,
    servingLabel: '100 g',
    source: 'curated',
    nutritionNote: origin,
    favorite: false,
  };
};

// The name in the app's language when the list has it, otherwise the name used in the country.
const displayName = (names: Record<string, string>) => names[language] ?? Object.values(names)[0];

// Built once: the list of one country is small and never changes while the app runs.
const entries = (rows ?? []).map((row, index) => ({
  names: Object.values(row[0]),
  food: toFood(row, index, displayName(row[0])),
}));

/** The country's foods whose names start as typed, in any of their languages. */
export function countryFoodsForQuery(query: string): Food[] {
  return prefixMatches(query, entries, entry => entry.names).map(entry => entry.food);
}
