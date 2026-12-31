import type { Food } from "./model";
import { foldAccents } from "@/lib/accents";

// Published by McDonald's Portugal. This is a product serving, not a value
// extrapolated from the 100 g entry in the community catalog.
const MCDONALDS_PORTUGAL_BIG_MAC: Food = {
  id: "restaurant:mcdonalds-pt:big-mac",
  name: "Big Mac®",
  brand: "McDonald's",
  basis: "portion",
  basisAmount: 1,
  nutrients: {
    kcal: 544,
    protein: 27,
    carbs: 42,
    fat: 29,
    fiber: null,
    sugar: null,
    salt: 2.3,
  },
  nutritionDetails: {
    energyKj: 2273,
    saturatedFat: null,
    monounsaturatedFat: null,
    polyunsaturatedFat: null,
    cholesterolMg: null,
    potassiumMg: null,
  },
  servingAmount: 1,
  servingLabel: "1 unidade (236 g)",
  source: "restaurant",
  sourceUrl: "https://www.mcdonalds.pt/produtos/mcmenu/sanduiches/big-mac",
  favorite: false,
};

const MCDONALDS_NUTRITION_URL =
  "https://www.mcdonalds.pt/media/11222/8-nutricao-balcao-9-junho-2026.pdf";
type McDonaldsValues = {
  kcal: number;
  kj: number;
  fat: number;
  saturatedFat: number;
  carbs: number;
  sugar: number;
  fiber: number;
  protein: number;
  salt: number;
};
const mcdonaldsDish = (
  id: string,
  name: string,
  values: McDonaldsValues,
  servingLabel: string,
): Food => ({
  id: `restaurant:mcdonalds-pt:${id}`,
  name,
  brand: "McDonald's",
  basis: "portion",
  basisAmount: 1,
  nutrients: {
    kcal: values.kcal,
    protein: values.protein,
    carbs: values.carbs,
    fat: values.fat,
    fiber: values.fiber,
    sugar: values.sugar,
    salt: values.salt,
  },
  nutritionDetails: {
    energyKj: values.kj,
    saturatedFat: values.saturatedFat,
    monounsaturatedFat: null,
    polyunsaturatedFat: null,
    cholesterolMg: null,
    potassiumMg: null,
  },
  servingAmount: 1,
  servingLabel,
  source: "restaurant",
  sourceUrl: MCDONALDS_NUTRITION_URL,
  favorite: false,
});

const MCDONALDS_PORTUGAL_FOODS: Food[] = [
  mcdonaldsDish("hamburger", "Hambúrguer McDonald's", { kcal: 258, kj: 1085, fat: 9, saturatedFat: 3.7, carbs: 29, sugar: 6.8, fiber: 2.3, protein: 13, salt: 1.1 }, "1 unidade (106 g)"),
  mcdonaldsDish("cheeseburger", "Cheeseburger McDonald's", { kcal: 306, kj: 1283, fat: 13, saturatedFat: 6.1, carbs: 30, sugar: 7.3, fiber: 2.3, protein: 16, salt: 1.6 }, "1 unidade (121 g)"),
  mcdonaldsDish("double-cheeseburger", "Double Cheeseburger McDonald's", { kcal: 445, kj: 1863, fat: 23, saturatedFat: 11, carbs: 31, sugar: 8.1, fiber: 2.2, protein: 28, salt: 2.2 }, "1 unidade (179 g)"),
  mcdonaldsDish("mcnuggets-4", "Chicken McNuggets McDonald's (4 unidades)", { kcal: 175, kj: 732, fat: 8, saturatedFat: 1, carbs: 14, sugar: 0.5, fiber: 0.6, protein: 11, salt: 0.8 }, "4 unidades (72 g)"),
  mcdonaldsDish("mcnuggets-10", "Chicken McNuggets McDonald's (10 unidades)", { kcal: 437, kj: 1829, fat: 21, saturatedFat: 2.5, carbs: 34, sugar: 1.3, fiber: 1.6, protein: 27, salt: 2 }, "10 unidades (181 g)"),
  mcdonaldsDish("mcchicken", "McChicken®", { kcal: 419, kj: 1757, fat: 19, saturatedFat: 3.1, carbs: 41, sugar: 6.5, fiber: 3.6, protein: 19, salt: 2.1 }, "1 unidade (182 g)"),
];

type H3Nutrition = {
  kcal: number;
  kj: number;
  fat: number;
  saturatedFat: number;
  carbs: number;
  sugar: number;
  fiber: number;
  protein: number;
  salt: number;
};

// H3 publishes nutrition per served component, not for most assembled plates.
// These menu totals sum the official component values on each linked H3 sheet.
const h3Dish = (
  id: string,
  name: string,
  sourceUrl: string,
  parts: H3Nutrition[],
  servingLabel = "1 dose H3",
): Food => {
  const total = parts.reduce(
    (sum, part) => ({
      kcal: sum.kcal + part.kcal,
      kj: sum.kj + part.kj,
      fat: sum.fat + part.fat,
      saturatedFat: sum.saturatedFat + part.saturatedFat,
      carbs: sum.carbs + part.carbs,
      sugar: sum.sugar + part.sugar,
      fiber: sum.fiber + part.fiber,
      protein: sum.protein + part.protein,
      salt: sum.salt + part.salt,
    }),
    {
      kcal: 0,
      kj: 0,
      fat: 0,
      saturatedFat: 0,
      carbs: 0,
      sugar: 0,
      fiber: 0,
      protein: 0,
      salt: 0,
    },
  );
  return {
    id: `restaurant:h3-pt:${id}`,
    name,
    brand: "H3",
    basis: "portion",
    basisAmount: 1,
    nutrients: {
      kcal: total.kcal,
      protein: total.protein,
      carbs: total.carbs,
      fat: total.fat,
      fiber: total.fiber,
      sugar: total.sugar,
      salt: total.salt,
    },
    nutritionDetails: {
      energyKj: total.kj,
      saturatedFat: total.saturatedFat,
      monounsaturatedFat: null,
      polyunsaturatedFat: null,
      cholesterolMg: null,
      potassiumMg: null,
    },
    servingAmount: 1,
    servingLabel,
    source: "restaurant",
    sourceUrl,
    favorite: false,
  };
};

const H3_BURGER = {
  kcal: 340,
  kj: 1417,
  fat: 21.8,
  saturatedFat: 9.8,
  carbs: 0.7,
  sugar: 0.7,
  fiber: 1.8,
  protein: 35.1,
  salt: 0.7,
} satisfies H3Nutrition;
const h3Part = (values: Partial<H3Nutrition>): H3Nutrition => ({
  kcal: 0,
  kj: 0,
  fat: 0,
  saturatedFat: 0,
  carbs: 0,
  sugar: 0,
  fiber: 0,
  protein: 0,
  salt: 0,
  ...values,
});

const H3_PORTUGAL_FOODS: Food[] = [
  h3Dish("grelhado", "Pura Carne H3 · hambúrguer bem passado", "https://www.h3.com/info-nutri-h3-grelhado/", [
    H3_BURGER,
  ]),
  h3Dish("tuga", "Tuga", "https://www.h3.com/info-nutri-tuga/", [
    H3_BURGER,
    h3Part({ kcal: 26, kj: 108, fat: 0.8, saturatedFat: 0.1, carbs: 3.9, sugar: 3.5, protein: 0.3, salt: 1.3 }),
    h3Part({ kcal: 116, kj: 482, fat: 9.2, saturatedFat: 1.6, protein: 8.2, salt: 0.4 }),
    h3Part({ kcal: 6, kj: 2, fat: 2, carbs: 1.3, fiber: 0.1, protein: 0.3 }),
  ]),
  h3Dish("barbecue", "Barbecue", "https://www.h3.com/info-nutri-barbecue/", [
    H3_BURGER,
    h3Part({ kcal: 10, kj: 42, carbs: 1.8, sugar: 1.8, fiber: 0.7, protein: 0.4, salt: 0.5 }),
    h3Part({ kcal: 85, kj: 349, fat: 8.4, saturatedFat: 0.7, carbs: 1.5, sugar: 1.3, fiber: 1, protein: 0.9, salt: 0.3 }),
    h3Part({ kcal: 31, kj: 125, carbs: 7.3, sugar: 6.3, salt: 0.8 }),
  ]),
  h3Dish("benedict", "Benedict", "https://www.h3.com/info-nutri-benedict/", [
    H3_BURGER,
    h3Part({ kcal: 42, kj: 178, fat: 3, saturatedFat: 0.4, carbs: 0.4, sugar: 0.4, fiber: 1.3, protein: 2.7, salt: 0.2 }),
    h3Part({ kcal: 75, kj: 314, fat: 5.5, saturatedFat: 1.4, protein: 6.5, salt: 0.2 }),
    h3Part({ kcal: 132, kj: 550, fat: 11.2, saturatedFat: 5, protein: 1, salt: 0 }),
  ]),
  h3Dish("carbonara", "Carbonara", "https://www.h3.com/info-nutri-carbonara/", [
    H3_BURGER,
    h3Part({ kcal: 73.68, kj: 306.73, fat: 5.02, saturatedFat: 3.32, carbs: 5.41, sugar: 0.95, fiber: 0.07, protein: 1.63, salt: 0.26 }),
    h3Part({ kcal: 36.7, kj: 153.4, fat: 3.46, saturatedFat: 1.19, protein: 1.38, salt: 0.3 }),
    h3Part({ kcal: 116, kj: 482, fat: 9.2, saturatedFat: 1.6, protein: 8.2, salt: 0.4 }),
    h3Part({ kcal: 49, kj: 204, fat: 3.3, saturatedFat: 1.8, protein: 4.5, salt: 0.2 }),
  ]),
  h3Dish("cheese", "Cheese", "https://www.h3.com/info-nutri-cheese/", [
    H3_BURGER,
    h3Part({ kcal: 17, kj: 70, fat: 1.2, saturatedFat: 0.2, carbs: 1.1, sugar: 1.1, fiber: 0.3, protein: 0.3, salt: 0.1 }),
    h3Part({ kcal: 15, kj: 63, carbs: 3.4, sugar: 2.6, fiber: 0.1, salt: 0.3 }),
    h3Part({ kcal: 48, kj: 196, fat: 5, saturatedFat: 0.6, salt: 0.2 }),
    h3Part({ kcal: 80, kj: 331, fat: 5.5, saturatedFat: 3.9, protein: 3, salt: 0.5 }),
  ]),
  h3Dish("mediterraneo", "Mediterrâneo", "https://www.h3.com/info-nutri-mediterraneo/", [
    H3_BURGER,
    h3Part({ protein: 0.6, fiber: 0.1 }),
    h3Part({ kcal: 49, kj: 204, fat: 3.3, saturatedFat: 1.8, protein: 4.5, salt: 0.2 }),
    h3Part({ kcal: 88, kj: 363, fat: 9.8, saturatedFat: 1.6 }),
  ]),
  h3Dish("french", "French H3 · foie gras", "https://www.h3.com/info-nutri-french/", [
    H3_BURGER,
    h3Part({ kcal: 13, kj: 53, fat: 0.3, carbs: 2.3, sugar: 2.3, fiber: 0.1, protein: 0.1 }),
    h3Part({ kcal: 23, kj: 97, fat: 0.7, carbs: 0.1, protein: 4 }),
    h3Part({ salt: 1.3 }),
    h3Part({ kcal: 32, kj: 135, carbs: 7.9, sugar: 5.5 }),
  ]),
  h3Dish("super-bread", "Super Bread H3 · Esquisito", "https://www.h3.com/info-nutri-super-bread/", [
    H3_BURGER,
    h3Part({ kcal: 341, kj: 1426, fat: 8.7, saturatedFat: 1.4, carbs: 55.5, sugar: 2.4, fiber: 2.4, protein: 10.2, salt: 1.7 }),
    h3Part({ kcal: 44, kj: 188, carbs: 10.2, sugar: 7.9, fiber: 0.4, protein: 0.4, salt: 0.8 }),
    h3Part({ kcal: 143, kj: 589, fat: 15.1, saturatedFat: 1.7, carbs: 1.4, sugar: 0.9, fiber: 0.2, salt: 0.5 }),
    h3Part({ kcal: 4, kj: 17, fat: 0.1, carbs: 1.7, sugar: 0.5, fiber: 0.6, protein: 0.6 }),
  ]),
  h3Dish("champignon", "Champignon", "https://www.h3.com/info-nutri-h3-com-molho-champignon/", [
    H3_BURGER,
    h3Part({ kcal: 117, kj: 484, fat: 5, saturatedFat: 0.9, carbs: 4.4, sugar: 2.5, fiber: 0.5, protein: 2.6, salt: 0.7 }),
  ]),
  h3Dish("com-molho", "H3 com Molho", "https://www.h3.com/info-nutri-h3-com-molho/", [
    H3_BURGER,
    h3Part({ kcal: 114, kj: 473, fat: 4.9, saturatedFat: 0.9, carbs: 4.3, sugar: 2.4, fiber: 0, protein: 2.2, salt: 0.7 }),
  ]),
  h3Dish("arroz", "Arroz H3 (dose)", "https://www.h3.com/info-nutri-arroz/", [
    h3Part({ kcal: 390, kj: 1642, fat: 8.4, saturatedFat: 3.8, carbs: 70, sugar: 1, fiber: 4.8, protein: 6.4, salt: 1.2 }),
  ]),
  h3Dish("croquetes", "Croquetes H3 (3 unidades)", "https://www.h3.com/info-nutri-croquetes/", [
    h3Part({ kcal: 208, kj: 874, fat: 11.5, saturatedFat: 3.1, carbs: 17.3, sugar: 5, fiber: 1.4, protein: 7.9, salt: 1.8 }),
  ]),
  h3Dish("fit", "H3 Fit", "https://www.h3.com/info-nutri-fit/", [
    H3_BURGER,
    h3Part({ kcal: 52, kj: 216, fat: 4, saturatedFat: 0.7, carbs: 2.4, sugar: 0.1, fiber: 2.3, protein: 0.6, salt: 0.5 }),
    h3Part({ kcal: 15, kj: 63, fat: 0.5, carbs: 2.5, sugar: 2.1, fiber: 1, protein: 0.8 }),
    h3Part({ kcal: 26, kj: 107, fat: 2.1, saturatedFat: 1.4, protein: 1.9, salt: 0.3 }),
    h3Part({ kcal: 1, kj: 2, carbs: 0.1, protein: 0.1 }),
    h3Part({ kcal: 16, kj: 67, fat: 1.8, saturatedFat: 0.2, carbs: 0.1, salt: 0.1 }),
  ]),
  h3Dish("francesinha", "H3 à la Francesinha", "https://www.h3.com/info-nutri-francesinha/", [
    H3_BURGER,
    h3Part({ kcal: 33, kj: 137, fat: 1.3, saturatedFat: 0.4, carbs: 4.1, sugar: 1.5, fiber: 0.4, protein: 1, salt: 0.7 }),
    h3Part({ kcal: 96, kj: 403, fat: 1, saturatedFat: 0.2, carbs: 18.4, sugar: 0.6, fiber: 1, protein: 3, salt: 0.5 }),
    h3Part({ kcal: 39, kj: 160, fat: 3.4, saturatedFat: 2.4, carbs: 0.4, sugar: 0.3, protein: 1.6, salt: 0.3 }),
    h3Part({ kcal: 116, kj: 482, fat: 9.2, saturatedFat: 1.6, protein: 8.2, salt: 0.4 }),
  ]),
  h3Dish("batatas", "Batata frita H3 (dose)", "https://www.h3.com/info-nutri-batatas/", [
    h3Part({ kcal: 411, kj: 1717, fat: 21.5, saturatedFat: 6.8, carbs: 47.7, sugar: 1.1, fiber: 3.4, protein: 5, salt: 0.3 }),
  ]),
  h3Dish("meia-dose-batatas", "Batata frita H3 (meia dose)", "https://www.h3.com/info-nutri-batatas/", [
    h3Part({ kcal: 274, kj: 1145, fat: 14.3, saturatedFat: 4.5, carbs: 31.8, sugar: 0.7, fiber: 2.3, protein: 3.4, salt: 0.2 }),
  ], "1/2 dose H3"),
  h3Dish("salada", "Salada H3", "https://www.h3.com/info-nutri-salada/", [
    h3Part({ kcal: 4, kj: 17, fat: 0.1, carbs: 2.5, sugar: 1, fiber: 1.2, protein: 1.3 }),
  ]),
  h3Dish("vinagreta", "Vinagreta H3", "https://www.h3.com/info-nutri-salada/", [
    h3Part({ kcal: 113, kj: 467, fat: 12.3, saturatedFat: 1.7, carbs: 0.5, sugar: 0.5, fiber: 0.1, protein: 0.1, salt: 0.5 }),
  ]),
  h3Dish("esparregado", "Esparregado H3", "https://www.h3.com/info-nutri-esparregado/", [
    h3Part({ kcal: 116, kj: 483, fat: 5.6, saturatedFat: 1.1, carbs: 1.8, sugar: 3.1, fiber: 4.8, protein: 4.5, salt: 1.1 }),
  ]),
  h3Dish("limonada", "Limonada H3", "https://www.h3.com/info-nutri-bebidas/", [
    h3Part({ kcal: 135, kj: 563, carbs: 32.3, sugar: 32.2 }),
  ]),
  h3Dish("limonada-zero", "Limonada H3 sem açúcar", "https://www.h3.com/info-nutri-bebidas/", [
    h3Part({ kcal: 10, kj: 44, carbs: 0.7, sugar: 0.7 }),
  ]),
  h3Dish("cha-gelado", "Chá gelado H3", "https://www.h3.com/info-nutri-bebidas/", [
    h3Part({ kcal: 62, kj: 260, carbs: 15.8, sugar: 15.8 }),
  ]),
  h3Dish("cha-gelado-zero", "Chá gelado H3 sem açúcar", "https://www.h3.com/info-nutri-bebidas/", [
    h3Part({ kcal: 0, kj: 0 }),
  ]),
  h3Dish("cha-limao", "Chá de limão H3", "https://www.h3.com/info-nutri-bebidas/", [
    h3Part({ kcal: 65, kj: 274, carbs: 16, sugar: 16 }),
  ]),
  h3Dish("cha-limao-zero", "Chá de limão H3 sem açúcar", "https://www.h3.com/info-nutri-bebidas/", [
    h3Part({ kcal: 3, kj: 14, carbs: 0.2, sugar: 0.2 }),
  ]),
  h3Dish("everydae-nata", "Everydae H3 (nata)", "https://www.h3.com/info-nutri-everydae/", [
    h3Part({ kcal: 86, kj: 365, fat: 2.2, saturatedFat: 1.7, carbs: 14.3, sugar: 11, protein: 2.1 }),
  ], "1 bola"),
  h3Dish("everydae-iogurte", "Everydae H3 (iogurte)", "https://www.h3.com/info-nutri-everydae/", [
    h3Part({ kcal: 109, kj: 457, fat: 3.4, saturatedFat: 2.6, carbs: 17.5, sugar: 11.4, protein: 2 }),
  ], "1 bola"),
  h3Dish("mousse-chocolate", "Mousse de chocolate H3", "https://www.h3.com/info-nutri-mousse/", [
    h3Part({ kcal: 454, kj: 1900, fat: 36.6, saturatedFat: 21.24, carbs: 31.2, sugar: 30, fiber: 3.84, protein: 0.84, salt: 0.07 }),
  ]),
  h3Dish("mini-mousse-avelã-chocolate", "Mini mousse H3 de avelã e chocolate", "https://www.h3.com/info-nutri-sobremesas-mini/", [
    h3Part({ kcal: 129, kj: 541, fat: 10.1, saturatedFat: 4.2, carbs: 9, sugar: 8.4, fiber: 0.2, protein: 1.2 }),
  ], "1 unidade"),
  h3Dish("mini-doce-leite", "Mini doce de leite H3", "https://www.h3.com/info-nutri-sobremesas-mini/", [
    h3Part({ kcal: 121, kj: 506, fat: 7.8, saturatedFat: 4.5, carbs: 11.7, sugar: 11.1, protein: 2, salt: 0.2 }),
  ], "1 unidade"),
  h3Dish("bolo-chocolate", "Bolo de chocolate H3", "https://www.h3.com/info-nutri-bolo/", [
    h3Part({ kcal: 173, kj: 723, fat: 14.8, saturatedFat: 7.4, carbs: 7.9, sugar: 7.5, protein: 2.6 }),
  ], "1 dose"),
  h3Dish("gelado-nata", "Bola de gelado de nata H3", "https://www.h3.com/info-nutri-bolo/", [
    h3Part({ kcal: 86, kj: 365, fat: 2.2, saturatedFat: 1.7, carbs: 14.3, sugar: 11, protein: 2.1 }),
  ], "1 bola"),
  h3Dish("croquetes-com-molho", "Croquetes H3 com molho de iogurte", "https://www.h3.com/info-nutri-croquetes/", [
    h3Part({ kcal: 208, kj: 874, fat: 11.5, saturatedFat: 3.1, carbs: 17.3, sugar: 5, fiber: 1.4, protein: 7.9, salt: 1.8 }),
    h3Part({ kcal: 24, kj: 98, fat: 2.3, saturatedFat: 0.3, carbs: 0.6, sugar: 0.4, fiber: 0.1, protein: 0.1, salt: 0.1 }),
  ], "3 croquetes + molho"),
];

const KFC_NUTRITION_URL =
  "https://www.kfc.pt/wp-content/uploads/2025/05/44.-INF.NUTRICIONAL-KFC-15.04.2025.pdf";
type KfcValues = {
  kcal: number;
  kj: number;
  fat: number;
  saturatedFat: number;
  carbs: number;
  sugar: number;
  protein: number;
  salt: number;
};
const kfcDish = (
  id: string,
  name: string,
  values: KfcValues,
  servingLabel: string,
): Food => ({
  id: `restaurant:kfc-pt:${id}`,
  name,
  brand: "KFC",
  basis: "portion",
  basisAmount: 1,
  nutrients: {
    kcal: values.kcal,
    protein: values.protein,
    carbs: values.carbs,
    fat: values.fat,
    fiber: null,
    sugar: values.sugar,
    salt: values.salt,
  },
  nutritionDetails: {
    energyKj: values.kj,
    saturatedFat: values.saturatedFat,
    monounsaturatedFat: null,
    polyunsaturatedFat: null,
    cholesterolMg: null,
    potassiumMg: null,
  },
  servingAmount: 1,
  servingLabel,
  source: "restaurant",
  sourceUrl: KFC_NUTRITION_URL,
  favorite: false,
});

const KFC_PORTUGAL_FOODS: Food[] = [
  kfcDish("salada-veggie", "Salada Veggie KFC (sem molho)", { kcal: 227, kj: 920, fat: 9.4, saturatedFat: 1, carbs: 18.8, sugar: 5.3, protein: 13.4, salt: 1.2 }, "1 unidade"),
  kfcDish("classica-veggie", "Clássica Veggie KFC", { kcal: 412, kj: 1723, fat: 16.1, saturatedFat: 1.5, carbs: 49.5, sugar: 9.4, protein: 17.2, salt: 2.2 }, "1 unidade"),
  kfcDish("tenders-veggie", "Tenders Veggie KFC", { kcal: 71, kj: 299, fat: 3.2, saturatedFat: 0.3, carbs: 4.7, sugar: 0.9, protein: 5.2, salt: 0.5 }, "1 unidade"),
  kfcDish("wrap-junior-cheese-veggie", "Wrap Junior Cheese Veggie KFC", { kcal: 256, kj: 1070, fat: 10.2, saturatedFat: 3.6, carbs: 29.3, sugar: 5.2, protein: 10.6, salt: 1.7 }, "1 unidade"),
  kfcDish("wrap-junior-classico-veggie", "Wrap Junior Clássico Veggie KFC", { kcal: 237, kj: 991, fat: 10.1, saturatedFat: 1.9, carbs: 26.7, sugar: 2.6, protein: 8.6, salt: 1.2 }, "1 unidade"),
  kfcDish("wrap-veggie", "Wrap Veggie KFC", { kcal: 415, kj: 1737, fat: 18, saturatedFat: 3.2, carbs: 45.6, sugar: 5.6, protein: 16.1, salt: 2.2 }, "1 unidade"),
  kfcDish("salada-coronel", "Salada Coronel KFC (sem molho)", { kcal: 289, kj: 1182, fat: 12.2, saturatedFat: 1.5, carbs: 19, sugar: 3.9, protein: 24.7, salt: 3 }, "1 unidade"),
  kfcDish("salada-emmental", "Salada Emmental KFC (sem molho)", { kcal: 320, kj: 1309, fat: 13.4, saturatedFat: 5.5, carbs: 24.5, sugar: 4.4, protein: 10, salt: 0.9 }, "1 unidade"),
  kfcDish("macaroca-meia", "Meia maçaroca KFC", { kcal: 252, kj: 1053, fat: 5, saturatedFat: 1, carbs: 40.1, sugar: 25.2, protein: 8.1, salt: 0.1 }, "1/2 unidade"),
  kfcDish("aros-cebola", "Aros de cebola KFC", { kcal: 255, kj: 1067, fat: 11.1, saturatedFat: 1.3, carbs: 32.6, sugar: 4.3, protein: 4.6, salt: 0.7 }, "1 dose"),
  kfcDish("batatas-temperadas-pequenas", "Batatas temperadas KFC (pequenas)", { kcal: 336, kj: 1407, fat: 12.5, saturatedFat: 1.4, carbs: 47.6, sugar: 0.7, protein: 5.9, salt: 0.5 }, "1 dose pequena"),
  kfcDish("batatas-temperadas-medias", "Batatas temperadas KFC (médias)", { kcal: 378, kj: 1583, fat: 14.1, saturatedFat: 1.6, carbs: 53.5, sugar: 0.8, protein: 6.6, salt: 0.6 }, "1 dose média"),
  kfcDish("batatas-temperadas-grandes", "Batatas temperadas KFC (grandes)", { kcal: 435, kj: 1819, fat: 16.1, saturatedFat: 1.9, carbs: 61.5, sugar: 0.9, protein: 7.6, salt: 0.7 }, "1 dose grande"),
  kfcDish("batatas-palitos-pequenas", "Batatas palitos KFC (pequenas)", { kcal: 249, kj: 1046, fat: 9.4, saturatedFat: 1.1, carbs: 35.1, sugar: 0.5, protein: 4.3, salt: 0.1 }, "1 dose pequena"),
  kfcDish("batatas-palitos-medias", "Batatas palitos KFC (médias)", { kcal: 321, kj: 1348, fat: 12.1, saturatedFat: 1.4, carbs: 45.2, sugar: 0.6, protein: 5.6, salt: 0.1 }, "1 dose média"),
  kfcDish("batatas-palitos-grandes", "Batatas palitos KFC (grandes)", { kcal: 388, kj: 1627, fat: 14.6, saturatedFat: 1.7, carbs: 54.6, sugar: 0.7, protein: 6.7, salt: 0.1 }, "1 dose grande"),
  kfcDish("batatas-rusticas-pequenas", "Batatas rústicas KFC (pequenas)", { kcal: 182, kj: 760, fat: 8.5, saturatedFat: 1, carbs: 22.5, sugar: 0.5, protein: 2.4, salt: 0.8 }, "1 dose pequena"),
  kfcDish("batatas-rusticas-medias", "Batatas rústicas KFC (médias)", { kcal: 234, kj: 979, fat: 10.9, saturatedFat: 1.3, carbs: 29, sugar: 0.6, protein: 3.1, salt: 1 }, "1 dose média"),
  kfcDish("batatas-rusticas-grandes", "Batatas rústicas KFC (grandes)", { kcal: 283, kj: 1182, fat: 13.2, saturatedFat: 1.5, carbs: 35, sugar: 0.7, protein: 3.8, salt: 1.3 }, "1 dose grande"),
  kfcDish("emmental-bites", "Emmental Bites KFC", { kcal: 83, kj: 347, fat: 3.7, saturatedFat: 1.6, carbs: 6.1, sugar: 0.4, protein: 2.3, salt: 0.3 }, "1 unidade"),
  kfcDish("salada-snack", "Salada Snack KFC", { kcal: 29, kj: 121, fat: 0.6, saturatedFat: 0.1, carbs: 4.2, sugar: 2.4, protein: 1.9, salt: 0 }, "1 dose"),
];

const BURGER_KING_NUTRITION_URL =
  "https://static.burgerkingencasa.es/bkhomewebsite/pt/nutrition_pt.pdf";
type BurgerKingValues = {
  kcal: number;
  kj: number;
  fat: number;
  saturatedFat: number;
  carbs: number;
  sugar: number;
  fiber: number;
  protein: number;
  salt: number;
};
const burgerKingDish = (
  id: string,
  name: string,
  values: BurgerKingValues,
  servingLabel: string,
): Food => ({
  id: `restaurant:burger-king-pt:${id}`,
  name,
  brand: "Burger King",
  basis: "portion",
  basisAmount: 1,
  nutrients: {
    kcal: values.kcal,
    protein: values.protein,
    carbs: values.carbs,
    fat: values.fat,
    fiber: values.fiber,
    sugar: values.sugar,
    salt: values.salt,
  },
  nutritionDetails: {
    energyKj: values.kj,
    saturatedFat: values.saturatedFat,
    monounsaturatedFat: null,
    polyunsaturatedFat: null,
    cholesterolMg: null,
    potassiumMg: null,
  },
  servingAmount: 1,
  servingLabel,
  source: "restaurant",
  sourceUrl: BURGER_KING_NUTRITION_URL,
  favorite: false,
});

// Standard Portugal menu values from Burger King's published nutrition PDF.
const BURGER_KING_PORTUGAL_FOODS: Food[] = [
  burgerKingDish("whopper", "Whopper®", { kcal: 643, kj: 2698, fat: 36, saturatedFat: 10.2, carbs: 48.9, sugar: 14.6, fiber: 5.2, protein: 30.4, salt: 2.6 }, "1 unidade (289 g)"),
  burgerKingDish("double-whopper", "Double Whopper®", { kcal: 893, kj: 3743, fat: 54.7, saturatedFat: 18.8, carbs: 49.3, sugar: 15.1, fiber: 5.2, protein: 51.7, salt: 2.8 }, "1 unidade (378 g)"),
  burgerKingDish("big-king", "Big King®", { kcal: 458, kj: 1914, fat: 26, saturatedFat: 8, carbs: 32.2, sugar: 9.1, fiber: 3.6, protein: 22, salt: 2.2 }, "1 unidade (197 g)"),
  burgerKingDish("hamburger", "Hambúrguer Burger King", { kcal: 231, kj: 967, fat: 9.6, saturatedFat: 3.3, carbs: 23.2, sugar: 7, fiber: 1.9, protein: 11.9, salt: 1 }, "1 unidade (100 g)"),
  burgerKingDish("cheeseburger", "Cheeseburger Burger King", { kcal: 267, kj: 1117, fat: 12.4, saturatedFat: 5.1, carbs: 24, sugar: 7.5, fiber: 2.1, protein: 13.9, salt: 1.5 }, "1 unidade (111 g)"),
  burgerKingDish("chicken-burger", "Chicken Burger Burger King", { kcal: 443, kj: 1853, fat: 28.7, saturatedFat: 5, carbs: 34.3, sugar: 5.8, fiber: 2.7, protein: 10.8, salt: 1.9 }, "1 unidade (144 g)"),
  burgerKingDish("fries-small", "Batatas fritas Burger King (pequenas)", { kcal: 299, kj: 1251, fat: 12, saturatedFat: 2.1, carbs: 42, sugar: 0.5, fiber: 2, protein: 4.1, salt: 0.6 }, "1 dose pequena (123 g)"),
  burgerKingDish("fries-medium", "Batatas fritas Burger King (médias)", { kcal: 386, kj: 1617, fat: 16, saturatedFat: 2.7, carbs: 54, sugar: 0.5, fiber: 2.5, protein: 5.3, salt: 0.7 }, "1 dose média (159 g)"),
  burgerKingDish("onion-rings-7", "Aros de cebola Burger King (7 unidades)", { kcal: 142, kj: 595, fat: 6.8, saturatedFat: 3.1, carbs: 18, sugar: 2.4, fiber: 0.5, protein: 2.3, salt: 0.3 }, "7 unidades (59 g)"),
  burgerKingDish("nuggets-6", "King Nuggets Burger King (6 unidades)", { kcal: 271, kj: 1134, fat: 14, saturatedFat: 1.6, carbs: 19.4, sugar: 1, fiber: 1, protein: 15.1, salt: 1.4 }, "6 unidades (108 g)"),
];

const TACO_BELL_NUTRITION_URL =
  "https://www.vivabem.pt/tabelas/tabela_taco_bell.pdf";
type TacoBellValues = {
  kcal: number;
  kj: number;
  fat: number;
  saturatedFat: number;
  carbs: number;
  sugar: number;
  protein: number;
  salt: number;
};
const tacoBellDish = (id: string, name: string, values: TacoBellValues): Food => ({
  id: `restaurant:taco-bell-pt:${id}`,
  name,
  brand: "Taco Bell",
  basis: "portion",
  basisAmount: 1,
  nutrients: {
    kcal: values.kcal,
    protein: values.protein,
    carbs: values.carbs,
    fat: values.fat,
    fiber: null,
    sugar: values.sugar,
    salt: values.salt,
  },
  nutritionDetails: {
    energyKj: values.kj,
    saturatedFat: values.saturatedFat,
    monounsaturatedFat: null,
    polyunsaturatedFat: null,
    cholesterolMg: null,
    potassiumMg: null,
  },
  servingAmount: 1,
  servingLabel: "1 unidade",
  source: "restaurant",
  sourceUrl: TACO_BELL_NUTRITION_URL,
  favorite: false,
});

// Portugal values from the nutritional table linked from Taco Bell Portugal;
// the linked table is dated November 2025 and reports per-serving values.
const TACO_BELL_PORTUGAL_FOODS: Food[] = [
  tacoBellDish("soft-taco-carne", "Soft Taco com carne picada", { kcal: 187, kj: 783, fat: 8.5, saturatedFat: 3.9, carbs: 17, sugar: 1.2, protein: 10.7, salt: 1.1 }),
  tacoBellDish("soft-taco-frango", "Soft Taco com frango assado", { kcal: 168, kj: 705, fat: 5.9, saturatedFat: 1.3, carbs: 15.9, sugar: 1.2, protein: 13, salt: 1.1 }),
  tacoBellDish("crunchy-taco-carne", "Crunchy Taco com carne picada", { kcal: 157, kj: 658, fat: 8.4, saturatedFat: 1.9, carbs: 10.8, sugar: 0.5, protein: 9.3, salt: 0.8 }),
  tacoBellDish("crunchy-taco-frango", "Crunchy Taco com frango assado", { kcal: 138, kj: 580, fat: 5.8, saturatedFat: 0.6, carbs: 9.7, sugar: 0.4, protein: 11.6, salt: 0.8 }),
];

const normalize = (value: string) =>
  foldAccents(value)
    .replace(/[’']/g, "")
    .toLocaleLowerCase("pt-PT")
    .replace(/[^\p{L}\p{N}]+/gu, " ")
    .trim();

export function officialRestaurantFoods(query: string): Food[] {
  const normalized = normalize(query);
  const queryTokens = normalized.split(/\s+/).filter(Boolean);
  const requestedChains = new Set<string>();
  if (queryTokens.includes("h3")) requestedChains.add("h3");
  if (queryTokens.includes("kfc")) requestedChains.add("kfc");
  if (queryTokens.includes("bk") || normalized.includes("burger king") || normalized.includes("burgerking"))
    requestedChains.add("burger-king");
  if (normalized.includes("mcdonald") || normalized.includes("mc donald"))
    requestedChains.add("mcdonalds");
  if (normalized.includes("taco bell") || normalized.includes("tacobell"))
    requestedChains.add("taco-bell");

  const chainTerms = new Set<string>();
  if (requestedChains.has("h3")) chainTerms.add("h3");
  if (requestedChains.has("kfc")) chainTerms.add("kfc");
  if (requestedChains.has("burger-king")) {
    chainTerms.add("bk");
    chainTerms.add("burger");
    chainTerms.add("king");
    chainTerms.add("burgerking");
  }
  if (requestedChains.has("mcdonalds")) {
    chainTerms.add("mc");
    chainTerms.add("mcdonald");
    chainTerms.add("donald");
    chainTerms.add("mcdonalds");
    chainTerms.add("donalds");
  }
  if (requestedChains.has("taco-bell")) {
    chainTerms.add("taco");
    chainTerms.add("bell");
    chainTerms.add("tacobell");
  }
  const productTokens = queryTokens.filter((token) => !chainTerms.has(token));
  const allFoods = [
    MCDONALDS_PORTUGAL_BIG_MAC,
    ...MCDONALDS_PORTUGAL_FOODS,
    ...H3_PORTUGAL_FOODS,
    ...KFC_PORTUGAL_FOODS,
    ...BURGER_KING_PORTUGAL_FOODS,
    ...TACO_BELL_PORTUGAL_FOODS,
  ];
  const brandFor = (food: Food) => {
    if (food.brand === "H3") return "h3";
    if (food.brand === "KFC") return "kfc";
    if (food.brand === "McDonald's") return "mcdonalds";
    if (food.brand === "Burger King") return "burger-king";
    if (food.brand === "Taco Bell") return "taco-bell";
    return "";
  };

  return allFoods.filter((food) => {
    const chain = brandFor(food);
    if (requestedChains.size && !requestedChains.has(chain)) return false;
    if (!productTokens.length) return requestedChains.size > 0;
    const tokens = [...normalize(food.name), ...normalize(food.brand)]
      .join(" ")
      .split(/\s+/)
      .filter(Boolean);
    // Match complete words only; short queries such as "arroz" or "a" must
    // not accidentally return unrelated items from every chain.
    return productTokens.every((token) => tokens.includes(token));
  });
}
