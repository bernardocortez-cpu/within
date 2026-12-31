import { test } from 'node:test';
import assert from 'node:assert/strict';
import { prefixMatches } from '../src/features/nutrition/search-ranking.ts';
import { usualFoods } from '../src/features/nutrition/habits.ts';

const names = ['Banana', 'Batido de banana', 'Arroz branco cozido', 'Maçã'];
const find = query => prefixMatches(query, names, name => [name]);

test('suggests while typing, names that start with the text first', () => {
  assert.deepEqual(find('ban'), ['Banana', 'Batido de banana']);
  assert.deepEqual(find('arr co'), ['Arroz branco cozido']);
  assert.deepEqual(find('maca'), ['Maçã']);
});

test('forgives one typing mistake only when nothing matches as typed', () => {
  assert.deepEqual(find('arox'), []);
  assert.deepEqual(find('arros'), ['Arroz branco cozido']);
  assert.deepEqual(find('bnana'), ['Banana', 'Batido de banana']);
  assert.deepEqual(find('xyz'), []);
});

test('the usual foods of this meal come first and old ones fade', () => {
  const now = Date.parse('2026-12-26');
  const entry = (id, meal, date) => ({ date, meal, amount: 100, food: { id } });
  const ids = usualFoods([
    entry('lunch', 'lunch', '2026-12-25'),
    entry('breakfast', 'breakfast', '2026-12-25'),
    entry('old', 'breakfast', '2026-06-01'),
  ], 'breakfast', now).map(food => food.id);
  assert.deepEqual(ids, ['breakfast', 'lunch', 'old']);
});
