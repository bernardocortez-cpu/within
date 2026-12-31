import type { Food } from "./model";
import { foldAccents } from "@/lib/accents";

// Small Portuguese/English concept groups let text search understand common
// names without downloading a large model or sending user text to an AI API.
const CONCEPTS = [
  ["caesar", "ceasar", "césar", "cesar"],
  ["frango", "galinha", "chicken"],
  ["peru", "turkey"],
  ["vaca", "bovino", "bovina", "beef"],
  ["porco", "suíno", "suina", "pork"],
  ["atum", "tuna"],
  ["salmão", "salmao", "salmon"],
  ["bacalhau", "cod"],
  ["pescada", "hake"],
  ["maçã", "maca", "apple"],
  ["leite", "milk"],
  ["iogurte", "yogurt", "yoghurt"],
  ["queijo", "cheese"],
  ["ovo", "ovos", "egg", "eggs"],
  ["pão", "pao", "bread"],
  ["arroz", "rice"],
  ["branco", "branca", "white"],
  ["integral", "brown", "wholegrain"],
  ["cozido", "cozida", "cozidos", "cozidas", "cooked", "boiled"],
  ["grelhado", "grelhada", "grelhados", "grelhadas", "grilled"],
  ["assado", "assada", "assados", "assadas", "roasted", "baked"],
  ["cru", "crua", "crus", "cruas", "raw"],
  ["massa", "macarrão", "macarrao", "pasta"],
  ["batata", "batatas", "potato", "potatoes"],
  ["cenoura", "cenouras", "carrot", "carrots"],
  ["tomate", "tomato"],
  ["cebola", "onion"],
  ["brócolos", "brocolos", "broccoli"],
  ["espinafres", "espinafre", "spinach"],
  ["alface", "lettuce"],
  ["courgette", "abobrinha", "zucchini"],
  ["aveia", "oats", "oat"],
  ["lentilhas", "lentilha", "lentils", "lentil"],
  ["feijão", "feijao", "beans", "bean"],
  ["salada", "salad"],
  ["camarão", "camarao", "shrimp", "prawn"],
];

const STOP_WORDS = new Set(["de", "da", "do", "das", "dos", "com", "the", "of"]);
const normalize = (value: string) =>
  foldAccents(value)
    .toLocaleLowerCase("pt-PT");
const tokenize = (value: string) =>
  normalize(value)
    .match(/[\p{L}\p{N}]+/gu)
    ?.filter((token) => !STOP_WORDS.has(token)) ?? [];

const conceptByTerm = new Map<string, string[]>();
for (const concept of CONCEPTS) {
  const group = [...new Set(concept.map(normalize))];
  for (const term of group) conceptByTerm.set(term, group);
}

const canonical = (term: string) => conceptByTerm.get(normalize(term))?.[0] ?? normalize(term);

function editDistanceAtMostOne(left: string, right: string) {
  if (left === right) return true;
  if (Math.abs(left.length - right.length) > 1 || Math.min(left.length, right.length) < 5)
    return false;
  let i = 0;
  let j = 0;
  let edits = 0;
  while (i < left.length && j < right.length) {
    if (left[i] === right[j]) {
      i++;
      j++;
      continue;
    }
    if (++edits > 1) return false;
    if (left.length === right.length) {
      // Accept a single adjacent transposition (e.g. caesar / ceasar).
      if (left[i] === right[j + 1] && left[i + 1] === right[j]) {
        i += 2;
        j += 2;
      } else {
        i++;
        j++;
      }
    } else if (left.length > right.length) i++;
    else j++;
  }
  return edits + Number(i < left.length || j < right.length) <= 1;
}

function tokenMatch(queryToken: string, candidateTokens: string[]) {
  const wanted = canonical(queryToken);
  let best = 0;
  for (const candidate of candidateTokens) {
    if (candidate === queryToken) return 1;
    if (canonical(candidate) === wanted) best = Math.max(best, 0.9);
    else if (editDistanceAtMostOne(queryToken, candidate)) best = Math.max(best, 0.72);
  }
  return best;
}

/** Avoid presenting unrelated foods as matches for a specific dish. */
export function filterFoodMatches(query: string, foods: Food[]) {
  const tokens = [...new Set(tokenize(query))];
  if (!tokens.length) return foods;
  const preparation = new Set(["cozido", "grelhado", "assado", "cru"]);
  return foods.filter((food) => {
    const names = tokenize(food.name);
    const candidates = [...names, ...tokenize(food.brand)];
    if (tokens.some((token) => preparation.has(canonical(token)) && tokenMatch(token, names) < 0.7)) return false;
    // A specific query such as "arroz branco cozido" must not match
    // unrelated foods that only share two of its terms.
    return tokens.every((token) => tokenMatch(token, candidates) >= 0.7);
  });
}

/** Rerank the API's best matches using concept overlap, brand, and data quality. */
export function rankFoodMatches(
  query: string,
  foods: Food[],
  preferredIds: ReadonlySet<string> = new Set(),
) {
  const queryTokens = [...new Set(tokenize(query))];
  if (foods.length < 2 || !queryTokens.length) return foods;

  return foods
    .map((food, index) => {
      const nameTokens = tokenize(food.name);
      const brandTokens = tokenize(food.brand);
      const matches = queryTokens.map((token) => ({
        name: tokenMatch(token, nameTokens),
        brand: tokenMatch(token, brandTokens),
      }));
      const nameCoverage = matches.reduce((sum, item) => sum + item.name, 0) / queryTokens.length;
      const brandCoverage = matches.reduce((sum, item) => sum + item.brand, 0) / queryTokens.length;
      const semantic = matches.reduce((sum, item) => sum + Math.max(item.name, item.brand * 0.88), 0) /
        queryTokens.length;
      const normalizedQuery = queryTokens.join(" ");
      const normalizedName = nameTokens.join(" ");
      const phraseMatch = normalizedName.includes(normalizedQuery) ? 1 : 0;
      const exactName = normalizedName === normalizedQuery ? 1 : 0;
      const knownNutrients = [
        food.nutrients.kcal,
        food.nutrients.protein,
        food.nutrients.carbs,
        food.nutrients.fat,
      ].filter((value) => value !== null).length / 4;
      const providerOrder = 1 - index / foods.length;
      const score =
        semantic * 0.68 +
        nameCoverage * 0.1 +
        brandCoverage * 0.08 +
        phraseMatch * 0.06 +
        exactName * 0.3 +
        knownNutrients * 0.1 +
        (preferredIds.has(food.id) ? 0.06 : 0) +
        providerOrder * 0.02;
      return { food, index, score };
    })
    .sort((a, b) => {
      const preferredDifference =
        Number(preferredIds.has(b.food.id)) - Number(preferredIds.has(a.food.id));
      return preferredDifference || b.score - a.score || a.index - b.index;
    })
    .map(({ food }) => food);
}

const words = (value: string) => normalize(value).match(/[\p{L}\p{N}]+/gu) ?? [];

// One wrong, missing, extra or swapped letter in the start of a word; short words must be typed right.
const almostStarts = (word: string, part: string) => part.length >= 4 &&
  [part.length - 1, part.length, part.length + 1].some(length => editDistanceAtMostOne(word.slice(0, length), part));

/**
 * Matches while typing: every typed word starts a word of one of the names, and names that start with the text come
 * first. When nothing starts that way, one typing mistake per word is forgiven.
 */
export function prefixMatches<T>(query: string, items: T[], namesOf: (item: T) => string[]): T[] {
  const typed = words(query);
  if (!typed.length) return [];
  const start = typed.join(' ');
  const match = (starts: (word: string, part: string) => boolean) => items
    .flatMap(item => {
      const names = namesOf(item).map(words).filter(name => typed.every(part => name.some(word => starts(word, part))));
      if (!names.length) return [];
      const rank = names.some(name => name.join(' ').startsWith(start)) ? 0 : 1;
      return [{ item, rank, length: Math.min(...names.map(name => name.join(' ').length)) }];
    })
    .sort((a, b) => a.rank - b.rank || a.length - b.length)
    .map(found => found.item);
  const exact = match((word, part) => word.startsWith(part));
  return exact.length ? exact : match(almostStarts);
}
