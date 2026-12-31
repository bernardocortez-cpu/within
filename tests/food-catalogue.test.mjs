import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { CURATED_FOODS } from '../src/features/nutrition/curated-foods.ts';
import { suggestFoods } from '../src/features/nutrition/foods.ts';
import { PORTFIR_FOODS } from '../src/features/nutrition/portfir-foods.ts';

const lists = JSON.parse(readFileSync(new URL('../src/features/nutrition/country-foods.json', import.meta.url), 'utf8'));

test('every EU list has foods with calories and possible macros', () => {
  assert.equal(Object.keys(lists).length, 26);
  for (const [country, rows] of Object.entries(lists)) {
    assert.ok(rows.length >= 200, country);
    for (const [names, [kcal, protein, carbs, fat]] of rows) {
      assert.ok(Object.values(names).every(Boolean) && kcal !== null, country);
      // CoFID gives sugar as monosaccharide equivalents, up to 105 g per 100 g.
      assert.ok((protein ?? 0) + (carbs ?? 0) + (fat ?? 0) <= 106, `${country} ${Object.values(names)[0]}`);
    }
  }
});

test('the app never calls its own values estimates', () => {
  for (const food of CURATED_FOODS) assert.doesNotMatch(food.nutritionNote, /estimativ/i, food.name);
  for (const row of Object.values(lists).flat()) assert.doesNotMatch(row[2], /estimativ/i);
});

test('foods added later go at the end, so saved ids keep their food', () => {
  assert.equal(CURATED_FOODS[0].id, 'curated:horus:001');
  assert.equal(lists.DE[0][0].de, 'Banane');
  assert.equal(new Set(CURATED_FOODS.map(food => food.name)).size, CURATED_FOODS.length);
});

test('no name is repeated inside a country', () => {
  for (const [country, rows] of Object.entries(lists)) {
    const seen = new Set();
    for (const [names] of rows) {
      for (const [language, name] of Object.entries(names)) {
        const key = `${language}|${name.trim().toLocaleLowerCase()}`;
        assert.ok(!seen.has(key), `${country}: ${name}`);
        seen.add(key);
      }
    }
  }
});

// No table we use has these: left empty rather than made up.
const EMPTY_ON_PURPOSE = new Set(['FR|Duck foie gras, block|potassium', 'FR|Pork rillettes|potassium', 'IE|Trifle|fibre']);
const FIELDS = ['kcal', 'protein', 'carbs', 'fat', 'saturated', 'sugar', 'salt', 'fibre', 'potassium'];

test('no nutrient is left empty outside the short list of exceptions', () => {
  const found = new Set();
  for (const [country, rows] of Object.entries(lists)) {
    for (const [names, values] of rows) {
      values.forEach((value, i) => {
        if (value === null) found.add(`${country}|${names.en}|${FIELDS[i]}`);
      });
    }
  }
  assert.deepEqual([...found].sort(), [...EMPTY_ON_PURPOSE].sort());
  for (const food of [...CURATED_FOODS, ...PORTFIR_FOODS]) {
    const values = [...Object.values(food.nutrients), food.nutritionDetails.saturatedFat, food.nutritionDetails.potassiumMg];
    assert.ok(values.every(value => typeof value === 'number'), food.name);
  }
});

test('a food that is in the INSA table shows the INSA values, once', () => {
  for (const name of ['Banana', 'Ovo cozido', 'Grão-de-bico cozido', 'Azeite']) {
    const found = suggestFoods(name).filter(food => food.name.toLowerCase() === name.toLowerCase());
    assert.deepEqual(found.map(food => food.source), ['portfir'], name);
  }
});
