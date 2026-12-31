import type { Meal } from "./model";

const collapsedMeals = new Set<string>();

function key(date: string, meal: Meal) {
  return `${date}:${meal}`;
}

export function isMealCollapsed(date: string, meal: Meal) {
  return collapsedMeals.has(key(date, meal));
}

export function setMealCollapsed(date: string, meal: Meal, collapsed: boolean) {
  const id = key(date, meal);
  if (collapsed) collapsedMeals.add(id);
  else collapsedMeals.delete(id);
}
