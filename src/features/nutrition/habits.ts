import type { Food, FoodEntry, Meal } from './model';

/**
 * The foods the person usually eats, best first: each time counts, three times as much when it was at this meal,
 * and half as much for every month that has passed.
 */
export function usualFoods(entries: FoodEntry[], meal: Meal, now = Date.now()): Food[] {
  const usual = new Map<string, { food: Food; score: number; last: string }>();
  for (const entry of entries) {
    const days = Math.max(0, (now - Date.parse(entry.date)) / 86_400_000);
    const score = (entry.meal === meal ? 3 : 1) * 0.5 ** ((Number.isFinite(days) ? days : 365) / 30);
    const known = usual.get(entry.food.id);
    usual.set(entry.food.id, {
      // The most recent copy has the values the person last confirmed.
      food: !known || entry.date >= known.last ? entry.food : known.food,
      score: score + (known?.score ?? 0),
      last: known && known.last > entry.date ? known.last : entry.date,
    });
  }
  return [...usual.values()].sort((a, b) => b.score - a.score).map(item => item.food);
}
