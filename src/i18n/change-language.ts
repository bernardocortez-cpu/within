import { reloadAppAsync } from 'expo';
import * as SecureStore from 'expo-secure-store';

import { LANGUAGE_KEY, type Language } from '@/i18n';

/** Saves the language (`null` follows the phone) and restarts the app, so every text is built again. */
export async function changeLanguage(choice: Language | null) {
  if (choice) await SecureStore.setItemAsync(LANGUAGE_KEY, choice);
  else await SecureStore.deleteItemAsync(LANGUAGE_KEY);
  await reloadAppAsync();
}
