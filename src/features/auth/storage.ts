import * as SecureStore from 'expo-secure-store';

// A simulator build installed with a different signing identity can lose access
// to Keychain items created by the previous build. Keep development usable in
// that case without ever writing credentials to plaintext storage. Production
// still fails closed and uses only SecureStore.
const developmentFallback = new Map<string, string>();
let didWarnAboutSecureStore = false;

function shouldUseDevelopmentFallback(error: unknown) {
  if (!__DEV__) return false;
  if (!didWarnAboutSecureStore) {
    didWarnAboutSecureStore = true;
    console.warn('SecureStore is unavailable in this development build; auth data will stay in memory until the app restarts.', error);
  }
  return true;
}

// Credentials never fall back to plaintext storage.
export const authStorage = {
  async getItem(key: string) {
    try {
      return await SecureStore.getItemAsync(key);
    } catch (error) {
      if (shouldUseDevelopmentFallback(error)) return developmentFallback.get(key) ?? null;
      throw error;
    }
  },
  async setItem(key: string, value: string) {
    try {
      await SecureStore.setItemAsync(key, value, { keychainAccessible: SecureStore.AFTER_FIRST_UNLOCK_THIS_DEVICE_ONLY });
    } catch (error) {
      if (!shouldUseDevelopmentFallback(error)) throw error;
      developmentFallback.set(key, value);
    }
  },
  async removeItem(key: string) {
    try {
      await SecureStore.deleteItemAsync(key);
    } catch (error) {
      if (!shouldUseDevelopmentFallback(error)) throw error;
    }
    developmentFallback.delete(key);
  },
};
