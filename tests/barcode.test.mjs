import assert from 'node:assert/strict';
import test from 'node:test';

import { foodProvider } from '../src/features/nutrition/foods.ts';

function answer(status, body) {
  const calls = [];
  globalThis.fetch = async (url) => {
    calls.push(String(url));
    return new Response(JSON.stringify(body), { status });
  };
  return calls;
}

test('a known barcode becomes a food with its calories', async () => {
  const calls = answer(200, {
    status: 1,
    product: { product_name: 'Nutella', brands: 'Ferrero', nutriments: { 'energy-kcal_100g': 539, proteins_100g: 6.3 } },
  });
  const food = await foodProvider.barcode('3017620422003');
  assert.match(calls[0], /\/api\/v2\/product\/3017620422003\.json$/);
  assert.equal(food.name, 'Nutella');
  assert.equal(food.nutrients.kcal, 539);
  assert.equal(food.nutrients.protein, 6.3);
});

test('an unknown barcode is "no product", not an error', async () => {
  answer(404, { status: 0, status_verbose: 'product not found' });
  assert.equal(await foodProvider.barcode('5601227015080'), null);
});

test('what is not a barcode never leaves the phone', async () => {
  const calls = answer(200, {});
  for (const code of ['123', '5601227015080/../x', '']) await assert.rejects(foodProvider.barcode(code));
  assert.equal(calls.length, 0);
});
