import {
  unknownNutritionDetails,
  unknownNutrients,
  validateFood,
  type Food,
} from "./model";
import { rankFoodMatches } from "./search-ranking";
import { language, strings, region } from '@/i18n';
import { foldAccents } from "@/lib/accents";

const s = strings({
  pt: {
    rateLimited: "O Open Food Facts pediu uma pausa. Tenta novamente daqui a pouco.",
    unavailable: "A pesquisa de alimentos está temporariamente indisponível.",
    offline: "Não foi possível ligar ao Open Food Facts.",
  },
  en: {
    rateLimited: "Open Food Facts asked for a pause. Try again shortly.",
    unavailable: "Food search is temporarily unavailable.",
    offline: "Couldn't connect to Open Food Facts.",
  },
  es: {
    rateLimited: "Open Food Facts ha pedido una pausa. Inténtalo de nuevo en un momento.",
    unavailable: "La búsqueda de alimentos no está disponible temporalmente.",
    offline: "No se ha podido conectar con Open Food Facts.",
  },
  fr: {
    rateLimited: "Open Food Facts a demandé une pause. Réessaie dans un instant.",
    unavailable: "La recherche d'aliments est temporairement indisponible.",
    offline: "Impossible de se connecter à Open Food Facts.",
  },
  de: {
    rateLimited: "Open Food Facts bittet um eine Pause. Versuch es gleich noch einmal.",
    unavailable: "Die Lebensmittelsuche ist vorübergehend nicht verfügbar.",
    offline: "Keine Verbindung zu Open Food Facts möglich.",
  },
  it: {
    rateLimited: "Open Food Facts ha chiesto una pausa. Riprova tra poco.",
    unavailable: "La ricerca di alimenti è temporaneamente non disponibile.",
    offline: "Impossibile connettersi al server di Open Food Facts.",
  },
});

type JsonObject = Record<string, unknown>;
const asObject = (value: unknown): JsonObject | null =>
  value && typeof value === "object" ? (value as JsonObject) : null;
const text = (value: unknown) =>
  typeof value === "string" || typeof value === "number" ? String(value) : "";
const number = (value: unknown): number | null => {
  const parsed = typeof value === "number" ? value : Number(value);
  return value !== null && value !== "" && Number.isFinite(parsed) && parsed >= 0
    ? parsed
    : null;
};

// Use the public production catalog in both development and release. The
// staging catalog is intentionally isolated and does not contain the full
// Portuguese product dataset people expect to search in the app.
const API_ROOT = "https://world.openfoodfacts.org";
const SEARCH_ROOT = "https://search.openfoodfacts.org";
const PORTUGUESE_RETAILERS = [
  { names: ["continente"], brand: "Continente" },
  { names: ["pingo doce"], brand: "Pingo Doce" },
  { names: ["intermarché", "intermarche"], brand: "Intermarché" },
  { names: ["minipreço", "minipreco"], brand: "Minipreço" },
  { names: ["el corte inglés", "el corte ingles"], brand: "El Corte Inglés" },
  { names: ["mercadona"], brand: "Mercadona" },
  { names: ["auchan"], brand: "Auchan" },
  { names: ["lidl"], brand: "Lidl" },
  { names: ["aldi"], brand: "ALDI" },
  { names: ["froiz"], brand: "Froiz" },
  { names: ["celeiro"], brand: "Celeiro" },
  { names: ["recheio"], brand: "Recheio" },
];

// Refresh food snapshots created before the manufacturer's serving was added.
export function refreshKnownFood(food: Food): Food {
  const normalizedName = foldAccents(food.name).trim().toLowerCase();
  if (food.source !== "openfoodfacts" || food.basis !== "g" || !/mimosa/i.test(food.brand) || normalizedName !== "leite proteina") return food;
  return {
    ...food,
    basis: "ml",
    basisAmount: 250,
    servingAmount: 250,
    servingLabel: "1 copo (250 ml)",
    nutrients: { ...food.nutrients, kcal: 147, protein: 25, carbs: 11, fat: 0.4, sugar: 11, salt: 0.28 },
    nutritionDetails: { ...unknownNutritionDetails(), energyKj: 626, saturatedFat: 0.2, potassiumMg: 450 },
  };
}

async function request(path: string, root = API_ROOT): Promise<unknown> {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 12_000);
  let receivedResponse = false;
  try {
    const response = await fetch(`${root}${path}`, {
      signal: controller.signal,
      headers: {
        Accept: "application/json",
        "User-Agent": "Within/1.0",
      },
    });
    receivedResponse = true;
    // An unknown barcode answers 404: that is "no product", not a failure.
    if (response.status === 404 && path.startsWith("/api/v2/product/")) return null;
    if (response.status === 429)
      throw new Error(s.rateLimited);
    if (!response.ok)
      throw new Error(s.unavailable);
    return await response.json();
  } catch (error) {
    if (error instanceof Error && error.message === s.rateLimited)
      throw error;
    if (error instanceof Error && error.message === s.unavailable)
      throw error;
    if (!receivedResponse || (error instanceof Error && error.name === "AbortError"))
      throw new Error(s.offline);
    throw new Error(s.unavailable);
  } finally {
    clearTimeout(timeout);
  }
}

// The search API returns brands as language-tagged values such as "xx:pingo-doce".
// Drop the tag and make the slug readable ("Pingo Doce") before it reaches the UI.
function cleanBrand(value: string) {
  return value
    .trim()
    .replace(/^[a-z]{2,3}:/i, "")
    .replace(/-/g, " ")
    .replace(/\s+/g, " ")
    .replace(/(^|\s)(\p{Ll})/gu, (_, space: string, letter: string) => space + letter.toLocaleUpperCase("pt-PT"))
    .trim();
}

// Names to show, best first. Portuguese also accepts the English name, as it always has.
const NAME_LANGUAGES = language === "pt" ? ["pt", "en"] : [language];
const localizedName = (raw: JsonObject) =>
  NAME_LANGUAGES.map((code) => text(raw[`product_name_${code}`]).trim()).find(Boolean) ?? "";

export function toFood(raw: JsonObject): Food | null {
  const code = text(raw.code).trim();
  const name = localizedName(raw) || text(raw.product_name).trim();
  if (!code || !name) return null;
  const brand = cleanBrand(Array.isArray(raw.brands)
    ? text(raw.brands[0])
    : text(raw.brands).split(",")[0]
  ).slice(0, 150);
  // The product is recognised by its Portuguese name, whichever language is shown.
  const mimosaProteinMilk =
    /mimosa/i.test(brand) &&
    [name, text(raw.product_name_pt)].some((value) =>
      /leite\s+prote[ií]na/i.test(foldAccents(value)),
    );

  const servingSize = text(raw.serving_size).trim();
  const servingUnit = text(raw.serving_quantity_unit).trim().toLowerCase();
  const productQuantityUnit = text(raw.product_quantity_unit).trim().toLowerCase();
  const servingMeasures = [
    ...`${servingSize} ${text(raw.serving_quantity)}`.matchAll(/(\d+(?:[.,]\d+)?)\s*(ml|g)\b/gi),
  ];
  const parsedMeasure = servingMeasures.at(-1);
  const parsedMeasureUnit = parsedMeasure?.[2]?.toLowerCase();
  const normalizedServingAmount = number(raw.serving_quantity);
  const parsedServingAmount = parsedMeasure
    ? number(parsedMeasure[1].replace(",", "."))
    : null;
  const massServingAmount =
    (servingUnit === "g" || servingUnit === "ml"
      ? normalizedServingAmount
      : null) ??
    (parsedMeasureUnit === "g" || parsedMeasureUnit === "ml"
      ? parsedServingAmount
      : null);
  const nutriments = asObject(raw.nutriments) ?? {};
  const hasPerMlNutrition = Object.keys(nutriments).some((key) => key.endsWith("_100ml"));
  // Open Food Facts uses the _100g suffix for 100 ml of liquid products too.
  const categories = Array.isArray(raw.categories_tags) ? raw.categories_tags.map(text) : [];
  const liquidCategory = categories.some((category) =>
    ["en:beverages", "en:milks", "en:soft-drinks", "en:fruit-juices", "en:waters"].includes(category),
  ) && !categories.some((category) => /powder|concentrat|syrup|condensed|milk-powder/i.test(category));
  const hasPer100Nutrition = ["energy-kcal", "energy-kj", "proteins", "carbohydrates", "fat"]
    .some((key) => number(nutriments[`${key}_100g`]) !== null);
  const hasServingNutrition = [
    "energy-kcal",
    "energy-kj",
    "proteins",
    "carbohydrates",
    "fat",
  ].some((key) => number(nutriments[`${key}_serving`]) !== null);
  const basis: Food["basis"] = massServingAmount == null && hasServingNutrition && !hasPer100Nutrition
    ? "portion"
    :
    servingUnit === "ml" ||
    parsedMeasureUnit === "ml" ||
    (servingUnit !== "g" && parsedMeasureUnit !== "g" &&
      (liquidCategory || (productQuantityUnit === "ml" && hasPerMlNutrition)))
      ? "ml"
      : "g";
  const resolvedBasis: Food["basis"] = mimosaProteinMilk ? "ml" : basis;
  const servingAmount = mimosaProteinMilk
    ? 250
    :
    resolvedBasis === "portion"
      ? 1
      : (servingUnit === resolvedBasis ? normalizedServingAmount : null) ??
        (parsedMeasureUnit === resolvedBasis ? parsedServingAmount : null);

  const normalizedNutrient = (key: string) =>
    resolvedBasis === "portion"
      ? number(nutriments[`${key}_serving`])
      : resolvedBasis === "ml"
        ? number(nutriments[`${key}_100ml`]) ?? number(nutriments[`${key}_100g`])
        : number(nutriments[`${key}_100g`]);
  const nutrients = unknownNutrients();
  nutrients.kcal = normalizedNutrient("energy-kcal");
  if (nutrients.kcal === null) {
    const kj = normalizedNutrient("energy-kj");
    nutrients.kcal = kj === null ? null : kj / 4.184;
  }
  nutrients.protein = normalizedNutrient("proteins");
  nutrients.carbs = normalizedNutrient("carbohydrates");
  nutrients.fat = normalizedNutrient("fat");
  nutrients.fiber = normalizedNutrient("fiber");
  nutrients.sugar = normalizedNutrient("sugars");
  nutrients.salt = normalizedNutrient("salt");
  if (mimosaProteinMilk) {
    nutrients.kcal = 147;
    nutrients.protein = 25;
    nutrients.carbs = 11;
    nutrients.fat = 0.4;
    nutrients.sugar = 11;
    nutrients.salt = 0.28;
  }

  const details = unknownNutritionDetails();
  details.energyKj = normalizedNutrient("energy-kj");
  details.saturatedFat = normalizedNutrient("saturated-fat");
  details.monounsaturatedFat = normalizedNutrient("monounsaturated-fat");
  details.polyunsaturatedFat = normalizedNutrient("polyunsaturated-fat");
  details.cholesterolMg = normalizedNutrient("cholesterol");
  details.potassiumMg = normalizedNutrient("potassium");
  if (mimosaProteinMilk) {
    details.energyKj = 626;
    details.saturatedFat = 0.2;
    details.potassiumMg = 450;
  }

  const food: Food = {
    id: `openfoodfacts:${code}`,
    name: name.slice(0, 150),
    brand,
    basis: resolvedBasis,
    basisAmount: mimosaProteinMilk
      ? 250
      : resolvedBasis === "portion"
        ? 1
        : 100,
    nutrients,
    nutritionDetails: details,
    servingAmount: servingAmount && servingAmount > 0 ? servingAmount : null,
    servingLabel:
      mimosaProteinMilk
        ? "1 copo (250 ml)"
        : resolvedBasis === "portion"
        ? servingSize.slice(0, 100) || "1 porção"
        : servingAmount
          ? servingSize.slice(0, 100) || `${servingAmount} ${resolvedBasis}`
          : `100 ${resolvedBasis}`,
    source: "openfoodfacts",
    sourceUrl: `https://world.openfoodfacts.org/product/${code}`,
    barcode: code,
    favorite: false,
  };
  try {
    validateFood(food);
    return food;
  } catch {
    return null;
  }
}

// Open Food Facts country tags of the EU. Elsewhere the search has no country filter.
const EU_COUNTRIES: Record<string, string> = {
  AT: "austria", BE: "belgium", BG: "bulgaria", CY: "cyprus", CZ: "czech-republic", DE: "germany", DK: "denmark",
  EE: "estonia", ES: "spain", FI: "finland", FR: "france", GR: "greece", HR: "croatia", HU: "hungary",
  IE: "ireland", IT: "italy", LT: "lithuania", LU: "luxembourg", LV: "latvia", MT: "malta", NL: "netherlands",
  PL: "poland", PT: "portugal", RO: "romania", SE: "sweden", SI: "slovenia", SK: "slovakia",
};
const COUNTRY = EU_COUNTRIES[region];

function isLocalCatalogMatch(raw: JsonObject) {
  const countryTags = Array.isArray(raw.countries_tags)
    ? raw.countries_tags.map((value) => text(value).toLocaleLowerCase("en"))
    : [];
  if (
    COUNTRY &&
    countryTags.length > 0 &&
    !countryTags.some((tag) => tag === COUNTRY || tag.endsWith(`:${COUNTRY}`))
  ) {
    return false;
  }

  // Search-a-licious can return a product whose only name is in another
  // script even when `langs=pt,en` is requested. Keep those out of the
  // UI instead of rendering titles such as Cyrillic McDonald's.
  // The Portuguese name also counts as readable for the other languages.
  const preferredName = localizedName(raw) || text(raw.product_name_pt).trim();
  if (!preferredName) {
    const fallbackName = text(raw.product_name).trim();
    const letters = fallbackName.match(/\p{L}/gu) ?? [];
    const latinLetters = fallbackName.match(/\p{Script=Latin}/gu) ?? [];
    if (letters.length > 0 && latinLetters.length / letters.length < 0.7)
      return false;
  }
  return true;
}

/** The Portuguese supermarket named in the search, as a whole word. */
function retailerIn(query: string): string | null {
  const lower = query.toLocaleLowerCase("pt-PT");
  for (const retailer of PORTUGUESE_RETAILERS) {
    for (const name of retailer.names) {
      const index = lower.indexOf(name);
      if (index < 0) continue;
      const previous = lower[index - 1] ?? "";
      const next = lower[index + name.length] ?? "";
      if (/^[\p{L}\p{N}]$/u.test(previous) || /^[\p{L}\p{N}]$/u.test(next))
        continue;
      return retailer.brand;
    }
  }
  return null;
}

function foodDataQuality(food: Food) {
  const knownMacros = [
    food.nutrients.kcal,
    food.nutrients.protein,
    food.nutrients.carbs,
    food.nutrients.fat,
  ].filter((value) => value !== null).length;
  const knownDetails = Object.values(food.nutritionDetails ?? {}).filter(
    (value) => value !== null,
  ).length;
  return knownMacros * 2 + knownDetails * 0.1 + (food.servingAmount ? 7 : 0);
}

function mergeFoodSources(...groups: Food[][]) {
  const merged = new Map<string, Food>();
  for (const food of groups.flat()) {
    const existing = merged.get(food.id);
    if (!existing || foodDataQuality(food) > foodDataQuality(existing))
      merged.set(food.id, food);
  }
  return [...merged.values()];
}

async function searchRequest(
  query: string,
  brand: string | null,
  localOnly: boolean,
) {
  const searchText = query.trim();
  const params = new URLSearchParams({
    q: `${searchText}${brand ? ` brands:"${brand}"` : ""}${localOnly && COUNTRY ? ` countries_tags:"en:${COUNTRY}"` : ""}`,
    page_size: "50",
    fields: [
      "code",
      "product_name",
      ...[...new Set(["pt", "en", language])].map((code) => `product_name_${code}`),
      "brands",
      "serving_size",
      "serving_quantity",
      "serving_quantity_unit",
      "product_quantity_unit",
      "categories_tags",
      "nutriments",
      "countries_tags",
    ].join(","),
    langs: [...new Set([language, "en"])].join(","),
  });
  const data = asObject(
    await request(`/search?${params.toString()}`, SEARCH_ROOT),
  );
  const products = Array.isArray(data?.hits) ? data.hits : [];
  const foods = products
    .map(asObject)
    .filter((item): item is JsonObject => item !== null)
    .filter(isLocalCatalogMatch)
    .map(toFood)
    .filter((food): food is Food => food !== null);
  const uniqueFoods = new Map<string, Food>();
  for (const food of foods) {
    const normalize = (value: string) =>
      foldAccents(value)
        .toLocaleLowerCase("pt-PT")
        .replace(/[^\p{L}\p{N}]/gu, "");
    const key = [
      normalize(food.name),
      normalize(food.brand),
      food.nutrients.kcal,
      food.nutrients.protein,
      food.nutrients.carbs,
      food.nutrients.fat,
    ].join("|");
    const existing = uniqueFoods.get(key);
    if (!existing || foodDataQuality(food) > foodDataQuality(existing))
      uniqueFoods.set(key, food);
  }
  return [...uniqueFoods.values()];
}

export async function searchOpenFoodFacts(query: string): Promise<Food[]> {
  const [localResult, globalResult] = await Promise.allSettled([
    searchRequest(query, retailerIn(query), true),
    searchRequest(query, null, false),
  ]);
  const localFoods = localResult.status === "fulfilled" ? localResult.value : [];
  const globalFoods = globalResult.status === "fulfilled" ? globalResult.value : [];
  if (localResult.status === "rejected" && globalResult.status === "rejected") {
    const limited = [localResult.reason, globalResult.reason].find(
      (error) => error instanceof Error && error.message === s.rateLimited,
    );
    if (limited) throw limited;
    const networkFailure = [localResult.reason, globalResult.reason].some(
      (error) => error instanceof Error && error.message === s.offline,
    );
    if (!networkFailure) throw globalResult.reason;
    // A temporary connection failure should not make the user repeat the search.
    const retried = await searchRequest(query, null, false);
    return rankFoodMatches(query, retried);
  }

  const preferredIds = new Set(localFoods.map((food) => food.id));
  const foods = mergeFoodSources(localFoods, globalFoods);
  if (foods.length) return rankFoodMatches(query, foods, preferredIds);

  const folded = foldAccents(query);
  if (folded === query) return [];
  const [foldedLocal, foldedGlobal] = await Promise.allSettled([
    searchRequest(folded, null, true),
    searchRequest(folded, null, false),
  ]);
  const local = foldedLocal.status === "fulfilled" ? foldedLocal.value : [];
  const global = foldedGlobal.status === "fulfilled" ? foldedGlobal.value : [];
  if (foldedLocal.status === "rejected" && foldedGlobal.status === "rejected")
    throw foldedLocal.reason;
  const preferredFoldedIds = new Set(local.map((food) => food.id));
  const foldedFoods = mergeFoodSources(local, global);
  return rankFoodMatches(query, foldedFoods, preferredFoldedIds);
}

export async function getOpenFoodFactsFood(food: Food): Promise<Food> {
  if (food.source !== "openfoodfacts" || !food.barcode) return food;
  let timeout: ReturnType<typeof setTimeout> | undefined;
  try {
    const data = await Promise.race([
      request(`/api/v2/product/${encodeURIComponent(food.barcode)}.json`).then(
        asObject,
      ),
      new Promise<null>((resolve) => {
        timeout = setTimeout(() => resolve(null), 3_000);
      }),
    ]);
    if (number(data?.status) !== 1) return food;
    const product = asObject(data?.product);
    const detailed = product && toFood({ ...product, code: food.barcode });
    if (!detailed) return food;
    return foodDataQuality(food) > foodDataQuality(detailed) ? food : detailed;
  } catch {
    // Search results already contain enough data to open and log the food.
    return food;
  } finally {
    if (timeout) clearTimeout(timeout);
  }
}

export async function barcodeOpenFoodFacts(code: string): Promise<Food | null> {
  const data = asObject(
    await request(`/api/v2/product/${encodeURIComponent(code)}.json`),
  );
  if (number(data?.status) !== 1) return null;
  const product = asObject(data?.product);
  return product ? toFood({ ...product, code }) : null;
}
