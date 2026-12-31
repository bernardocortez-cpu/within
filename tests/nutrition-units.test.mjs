import { test } from 'node:test';
import assert from 'node:assert/strict';
import { searchOpenFoodFacts, toFood } from '../src/features/nutrition/openfoodfacts.ts';
import { entryNutrients } from '../src/features/nutrition/model.ts';
import { foodProvider } from '../src/features/nutrition/foods.ts';

test('Open Food Facts classifies categorized beverages in ml even when nutrients use the 100g suffix', () => {
  const food = toFood({ code: '57045399', product_name: 'Coca-Cola', categories_tags: ['en:beverages', 'en:colas'], nutriments: { 'energy-kcal_100g': 42 } });
  assert.equal(food.basis, 'ml');
  assert.equal(entryNutrients({ food, amount: 250 }).kcal, 105);
  assert.equal(food.servingAmount, null);
});

test('explicit serving measurements are kept and powders are not treated as liquids', () => {
  const drink = toFood({ code: '5449000000996', product_name: 'Coca-Cola Original', serving_size: '1 portion (330 ml)', serving_quantity: 330, serving_quantity_unit: 'ml', categories_tags: ['en:beverages'], nutriments: { 'energy-kcal_100g': 42.4 } });
  assert.equal(drink.basis, 'ml');
  assert.equal(drink.servingAmount, 330);
  const powder = toFood({ code: '5601234567890', product_name: 'Leite em pó', categories_tags: ['en:milks', 'en:milk-powders'], nutriments: { 'energy-kcal_100g': 400 } });
  assert.equal(powder.basis, 'g');
});

test('search uses Open Food Facts and keeps preparation-specific matches', async () => {
  const originalFetch = globalThis.fetch;
  const requests = [];
  const product = (code, name) => ({ code, product_name: name, nutriments: { 'energy-kcal_100g': 130 } });
  globalThis.fetch = async (url) => { requests.push(url); return { ok: true, json: async () => ({ hits: [
    product('5601111111114', 'Arroz branco cozido com cenoura'),
    product('5601111111111', 'Arroz branco cozido'),
    product('5601111111112', 'Arroz branco cru'),
    product('5601111111113', 'Farinha de trigo'),
  ] }) }; };
  try {
    const foods = await foodProvider.search('arroz branco cozido');
    assert.deepEqual(foods.map(food => food.name), ['Arroz branco cozido', 'Arroz branco cozido com cenoura']);
    assert.deepEqual(foods.map(food => food.source), ['portfir', 'openfoodfacts']);
    assert.ok(requests.some(url => new URL(url).searchParams.get('q') === 'arroz branco cozido'));
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test('a temporary connection failure is retried, but a rate limit is not', async () => {
  const originalFetch = globalThis.fetch;
  let calls = 0;
  try {
    globalThis.fetch = async () => {
      calls++;
      if (calls <= 2) throw new Error('network failure');
      return { ok: true, json: async () => ({ hits: [{ code: '5601111111111', product_name: 'Arroz branco', nutriments: { 'energy-kcal_100g': 130 } }] }) };
    };
    const foods = await searchOpenFoodFacts('arroz branco');
    assert.equal(calls, 3);
    assert.equal(foods[0].name, 'Arroz branco');
    calls = 0;
    globalThis.fetch = async () => { calls++; return { ok: false, status: 429 }; };
    await assert.rejects(searchOpenFoodFacts('arroz branco'), /pediu uma pausa/);
    assert.equal(calls, 2);
  } finally {
    globalThis.fetch = originalFetch;
  }
});

