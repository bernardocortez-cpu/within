import { getLocales } from 'expo-localization';
import * as SecureStore from 'expo-secure-store';

export type Language = 'pt' | 'en' | 'es' | 'fr' | 'de' | 'it';

/** For dates and numbers (`toLocaleDateString(locale)`, `Intl.NumberFormat(locale)`). */
const LOCALES = { pt: 'pt-PT', en: 'en-GB', es: 'es-ES', fr: 'fr-FR', de: 'de-DE', it: 'it-IT' } as const;

const supported = (code: string | null): code is Language => code != null && Object.hasOwn(LOCALES, code);

export const LANGUAGE_KEY = 'app.language';

// Read synchronously: every screen builds its texts when it is first imported.
function chosen(): Language | null {
  try {
    const saved = SecureStore.getItem(LANGUAGE_KEY);
    return supported(saved) ? saved : null;
  } catch {
    return null;
  }
}

/** The language picked in Preferences, or `null` to follow the phone. */
export const languageChoice = chosen();
// Without a choice: the first language of the phone that the app speaks; English for everyone else.
export const language: Language = languageChoice ?? getLocales().map(item => item.languageCode).find(supported) ?? 'en';
export const locale = LOCALES[language];
/** A number for a text field: all its digits, with the decimal mark people type in their language. */
export const typedNumber = (value: number) => language === 'en' ? String(value) : String(value).replace('.', ',');
/** The phone's country (`FR`, `DE`…), used to search the food sold there. */
export const region = getLocales()[0]?.regionCode ?? 'PT';

/**
 * The texts of one screen or module, in every language. Portuguese defines the shape, so the type check fails when a
 * language misses a text. Use functions for texts with values or plurals: `days: (n: number) => n === 1 ? '1 dia' : `${n} dias``.
 */
export function strings<T>(all: { pt: T } & Record<Exclude<Language, 'pt'>, NoInfer<T>>): T {
  const chosen = all[language] as T;
  remember(chosen);
  return chosen;
}

const own = new Set<string>();
function remember(texts: unknown) {
  if (typeof texts === 'string') own.add(texts);
  else if (texts && typeof texts === 'object') Object.values(texts).forEach(remember);
}
/** Whether this is, word for word, one of the app's own texts. Texts built with values are not kept. */
export const isOwnText = (text: string) => own.has(text);
