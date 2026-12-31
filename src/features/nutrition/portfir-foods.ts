import type { Food } from "./model";
import { filterFoodMatches } from "./search-ranking";

// Curated everyday foods transcribed from the PortFIR/INSA Food Composition
// Table v7.1 (2026). Values are per 100 g edible portion; the original food
// names are kept in the source comments to make the mapping auditable.
const PORTFIR_URL = "https://portfir.insa.min-saude.pt/pt/versoes-e-atualizacoes/";

type Values = {
  kcal: number;
  energyKj: number;
  fat: number;
  saturatedFat: number;
  carbs: number;
  sugar: number;
  salt: number;
  fiber: number;
  protein: number;
  potassiumMg: number;
};

function makeFood(code: string, name: string, values: Values): Food {
  return {
    id: `portfir:insa:${code}`,
    name,
    brand: "",
    basis: "g",
    basisAmount: 100,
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
      energyKj: values.energyKj,
      saturatedFat: values.saturatedFat,
      monounsaturatedFat: null,
      polyunsaturatedFat: null,
      cholesterolMg: null,
      potassiumMg: values.potassiumMg,
    },
    servingAmount: null,
    servingLabel: "100 g",
    source: "portfir",
    sourceUrl: PORTFIR_URL,
    favorite: false,
  };
}

export const PORTFIR_FOODS: Food[] = [
  // PortFIR 403, "Arroz cozido simples".
  makeFood("403", "Arroz branco cozido", { kcal: 125, energyKj: 532, fat: 0.2, saturatedFat: 0, carbs: 28, sugar: 0, salt: 0.8, fiber: 0.8, protein: 2.5, potassiumMg: 36 }),
  // PortFIR 401, "Arroz integral cru".
  makeFood("401", "Arroz integral cru", { kcal: 351, energyKj: 1490, fat: 2.5, saturatedFat: 0.5, carbs: 71.6, sugar: 0, salt: 0, fiber: 3.8, protein: 8.6, potassiumMg: 250 }),
  // PortFIR 586, "Batata cozida".
  makeFood("586", "Batata cozida", { kcal: 59, energyKj: 251, fat: 0, saturatedFat: 0, carbs: 12.4, sugar: 0.8, salt: 0.3, fiber: 1.8, protein: 1.5, potassiumMg: 370 }),
  // PortFIR 594, "Batata doce assada".
  makeFood("594", "Batata-doce assada", { kcal: 123, energyKj: 522, fat: 0, saturatedFat: 0, carbs: 28.3, sugar: 7.9, salt: 0.1, fiber: 3, protein: 1, potassiumMg: 390 }),
  // PortFIR 419, "Esparguete cozido".
  makeFood("419", "Esparguete cozido", { kcal: 102, energyKj: 430, fat: 0.6, saturatedFat: 0.1, carbs: 19.9, sugar: 0.9, salt: 0.6, fiber: 1.5, protein: 3.4, potassiumMg: 31 }),
  // PortFIR 444, "Flocos de aveia".
  makeFood("444", "Flocos de aveia", { kcal: 366, energyKj: 1550, fat: 5.8, saturatedFat: 1.2, carbs: 61.7, sugar: 3, salt: 0, fiber: 6.7, protein: 13.5, potassiumMg: 350 }),
  // PortFIR 270, "Frango, peito sem pele, cozido".
  makeFood("270", "Peito de frango cozido, sem pele", { kcal: 148, energyKj: 627, fat: 1.1, saturatedFat: 0.3, carbs: 0, sugar: 0, salt: 0.6, fiber: 0, protein: 34.5, potassiumMg: 300 }),
  // PortFIR 878, "Salmão grelhado".
  makeFood("878", "Salmão grelhado", { kcal: 309, energyKj: 1280, fat: 23.7, saturatedFat: 4.5, carbs: 0, sugar: 0, salt: 2, fiber: 0, protein: 23.8, potassiumMg: 410 }),
  // PortFIR 218, average of acém, alcatra and lombo.
  makeFood("218", "Bife de vaca grelhado (média de cortes)", { kcal: 163, energyKj: 686, fat: 6.4, saturatedFat: 2.7, carbs: 0, sugar: 0, salt: 0.5, fiber: 0, protein: 26.4, potassiumMg: 390 }),
  // PortFIR 812, "Atum fresco grelhado".
  makeFood("812", "Atum fresco grelhado", { kcal: 166, energyKj: 697, fat: 5.8, saturatedFat: 2, carbs: 0, sugar: 0, salt: 0.8, fiber: 0, protein: 28.4, potassiumMg: 380 }),
  // PortFIR 803, "Bacalhau fresco cozido".
  makeFood("803", "Bacalhau fresco cozido", { kcal: 84, energyKj: 354, fat: 0.8, saturatedFat: 0.1, carbs: 0, sugar: 0, salt: 0.8, fiber: 0, protein: 19.1, potassiumMg: 350 }),
  // PortFIR 86, "Ovo de galinha, cozido".
  makeFood("86", "Ovo cozido", { kcal: 149, energyKj: 621, fat: 10.8, saturatedFat: 2.7, carbs: 0, sugar: 0, salt: 0.4, fiber: 0, protein: 13, potassiumMg: 130 }),
  // PortFIR 532, "Feijão branco, demolhado, cozido".
  makeFood("532", "Feijão branco cozido", { kcal: 102, energyKj: 431, fat: 0.6, saturatedFat: 0.1, carbs: 14.6, sugar: 0.7, salt: 0.6, fiber: 6.5, protein: 6.5, potassiumMg: 320 }),
  // PortFIR 240002, "Feijão encarnado, seco, demolhado, cozido".
  makeFood("240002", "Feijão encarnado cozido", { kcal: 90, energyKj: 379, fat: 0.1, saturatedFat: 0, carbs: 13.8, sugar: 0.5, salt: 0, fiber: 4, protein: 6.2, potassiumMg: 380 }),
  // PortFIR 240001, "Feijão preto, seco, demolhado, cozido".
  makeFood("240001", "Feijão preto cozido", { kcal: 80, energyKj: 336, fat: 0.3, saturatedFat: 0.1, carbs: 8.4, sugar: 1.4, salt: 0, fiber: 9, protein: 6.5, potassiumMg: 440 }),
  // PortFIR 536, "Grão-de-bico, demolhado, cozido".
  makeFood("536", "Grão-de-bico cozido", { kcal: 119, energyKj: 500, fat: 2.1, saturatedFat: 0.2, carbs: 15.1, sugar: 0.6, salt: 0.6, fiber: 6.2, protein: 6.8, potassiumMg: 270 }),
  // PortFIR 538, "Lentilhas, secas, demolhadas, cozidas".
  makeFood("538", "Lentilhas cozidas", { kcal: 115, energyKj: 485, fat: 0.3, saturatedFat: 0, carbs: 16.7, sugar: 0.4, salt: 0.4, fiber: 4.4, protein: 9.1, potassiumMg: 280 }),
  // PortFIR 636, "Banana".
  makeFood("636", "Banana", { kcal: 97, energyKj: 412, fat: 0, saturatedFat: 0.1, carbs: 22.1, sugar: 17.5, salt: 0, fiber: 1.1, protein: 1.4, potassiumMg: 430 }),
  // PortFIR 40200010, "Maçã (média com e sem casca)".
  makeFood("40200010", "Maçã", { kcal: 57, energyKj: 239, fat: 0.5, saturatedFat: 0.1, carbs: 12.2, sugar: 11.4, salt: 0, fiber: 1.4, protein: 0, potassiumMg: 130 }),
  // PortFIR 551, "Brócolos cozidos".
  makeFood("551", "Brócolos cozidos", { kcal: 29, energyKj: 122, fat: 0.3, saturatedFat: 0, carbs: 2.2, sugar: 1, salt: 0.3, fiber: 3, protein: 2.9, potassiumMg: 240 }),
  // PortFIR 601, "Cenoura cozida".
  makeFood("601", "Cenoura cozida", { kcal: 33, energyKj: 137, fat: 0, saturatedFat: 0, carbs: 5.7, sugar: 3.3, salt: 0.3, fiber: 3.2, protein: 0.9, potassiumMg: 220 }),
  // PortFIR 615, "Tomate cru".
  makeFood("615", "Tomate cru", { kcal: 21, energyKj: 89, fat: 0.3, saturatedFat: 0, carbs: 3.1, sugar: 3.1, salt: 0, fiber: 1.5, protein: 0.8, potassiumMg: 250 }),
  // PortFIR 611, "Pepino cru".
  makeFood("611", "Pepino cru", { kcal: 19, energyKj: 81, fat: 0.6, saturatedFat: 0.2, carbs: 1.7, sugar: 1.6, salt: 0, fiber: 0.7, protein: 1.4, potassiumMg: 140 }),
  // PortFIR 570, "Ervilhas, grão, frescas cozidas".
  makeFood("570", "Ervilhas cozidas", { kcal: 72, energyKj: 304, fat: 0.7, saturatedFat: 0.1, carbs: 7.9, sugar: 1.6, salt: 0.3, fiber: 4.8, protein: 6.2, potassiumMg: 330 }),
  // PortFIR 25, "Leite meio gordo, UHT".
  makeFood("25", "Leite meio-gordo UHT", { kcal: 47, energyKj: 199, fat: 1.6, saturatedFat: 0.9, carbs: 4.9, sugar: 4.9, salt: 0.1, fiber: 0, protein: 3.3, potassiumMg: 160 }),
  // PortFIR 27, "Leite magro, UHT".
  makeFood("27", "Leite magro UHT", { kcal: 35, energyKj: 149, fat: 0.2, saturatedFat: 0.1, carbs: 4.9, sugar: 4.9, salt: 0.1, fiber: 0, protein: 3.4, potassiumMg: 160 }),
  // PortFIR 76, "Iogurte meio gordo, natural".
  makeFood("76", "Iogurte natural meio-gordo", { kcal: 54, energyKj: 228, fat: 1.8, saturatedFat: 1, carbs: 5, sugar: 5, salt: 0.2, fiber: 0, protein: 4.2, potassiumMg: 180 }),
  // PortFIR 79, "Iogurte magro, natural".
  makeFood("79", "Iogurte natural magro", { kcal: 42, energyKj: 177, fat: 0.2, saturatedFat: 0.1, carbs: 5.2, sugar: 5.2, salt: 0.2, fiber: 0, protein: 4.6, potassiumMg: 200 }),
  // PortFIR 2122000008, "Iogurte grego natural".
  makeFood("2122000008", "Iogurte grego natural", { kcal: 85, energyKj: 354, fat: 6.6, saturatedFat: 4.2, carbs: 4.8, sugar: 4.8, salt: 0.1, fiber: 0, protein: 1.4, potassiumMg: 140 }),
  // PortFIR 429, "Pão de trigo".
  makeFood("429", "Pão de trigo", { kcal: 290, energyKj: 1230, fat: 2.2, saturatedFat: 0.5, carbs: 57.3, sugar: 2.1, salt: 1.5, fiber: 3.8, protein: 8.4, potassiumMg: 120 }),
  // PortFIR 433, "Pão de trigo integral".
  makeFood("433", "Pão de trigo integral", { kcal: 232, energyKj: 978, fat: 3, saturatedFat: 0.7, carbs: 39.9, sugar: 2.2, salt: 1.2, fiber: 7.4, protein: 7.6, potassiumMg: 220 }),
  // PortFIR 395, mean of four olive oil brands.
  makeFood("395", "Azeite", { kcal: 899, energyKj: 3700, fat: 99.9, saturatedFat: 14.4, carbs: 0, sugar: 0, salt: 0, fiber: 0, protein: 0, potassiumMg: 0 }),
  // PortFIR 1122, prepared salad with oil and vinegar; keep separate from plain vegetables.
  makeFood("1122", "Salada de alface e tomate com azeite e vinagre", { kcal: 30, energyKj: 125, fat: 1.4, saturatedFat: 0.2, carbs: 2.6, sugar: 2.6, salt: 0.5, fiber: 1.3, protein: 1.1, potassiumMg: 260 }),
  // PortFIR 176, "Porco, lombo grelhado".
  makeFood("176", "Lombo de porco grelhado", { kcal: 189, energyKj: 794, fat: 8.1, saturatedFat: 2.8, carbs: 0, sugar: 0, salt: 0.4, fiber: 0, protein: 29.1, potassiumMg: 440 }),
  // PortFIR 180, "Porco, lombo assado, sem molho".
  makeFood("180", "Lombo de porco assado sem molho", { kcal: 210, energyKj: 882, fat: 8.8, saturatedFat: 3, carbs: 0, sugar: 0, salt: 0.5, fiber: 0, protein: 32.7, potassiumMg: 430 }),
  // PortFIR 600, "Cenoura crua".
  makeFood("600", "Cenoura crua", { kcal: 25, energyKj: 106, fat: 0, saturatedFat: 0, carbs: 4.4, sugar: 4.1, salt: 0, fiber: 2.6, protein: 0.6, potassiumMg: 310 }),
  // PortFIR 658, "Laranja (3 variedades)".
  makeFood("658", "Laranja", { kcal: 52, energyKj: 219, fat: 0.1, saturatedFat: 0, carbs: 10.5, sugar: 9.8, salt: 0, fiber: 1.6, protein: 0.9, potassiumMg: 160 }),
  // PortFIR 50800032, "Queijo flamengo".
  makeFood("50800032", "Queijo flamengo", { kcal: 349, energyKj: 1450, fat: 28.3, saturatedFat: 18.5, carbs: 0.8, sugar: 0.3, salt: 1.3, fiber: 0, protein: 22.7, potassiumMg: 110 }),
  // PortFIR 814, "Atum conserva em óleo".
  makeFood("814", "Atum em conserva em óleo", { kcal: 214, energyKj: 894, fat: 13, saturatedFat: 0.9, carbs: 0, sugar: 0, salt: 1.1, fiber: 0, protein: 24.3, potassiumMg: 260 }),
  // PortFIR 883, "Sardinha gorda grelhada".
  makeFood("883", "Sardinha grelhada", { kcal: 211, energyKj: 880, fat: 12.3, saturatedFat: 4.4, carbs: 0, sugar: 0, salt: 1, fiber: 0, protein: 25, potassiumMg: 420 }),
];

export function portfirFoodsForQuery(query: string): Food[] {
  return filterFoodMatches(query, PORTFIR_FOODS);
}
