/**
 * The day the diary shows. `picked` is a day the person chose on purpose; `null` follows today, so a diary left open
 * overnight moves on to the new day instead of logging into yesterday.
 */
export function pickedDay(day: string | undefined, today: string): string | null {
  return day && /^\d{4}-\d{2}-\d{2}$/.test(day) && day !== today ? day : null;
}
