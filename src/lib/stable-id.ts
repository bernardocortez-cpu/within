import { CryptoDigestAlgorithm, digestStringAsync } from 'expo-crypto';

/**
 * A UUID that is the same every time for the same key, so saving a record again updates it, on every phone, instead of
 * adding another. Never change how it is derived: existing records are found by it.
 */
export async function stableId(key: string) {
  const hex = await digestStringAsync(CryptoDigestAlgorithm.SHA256, key);
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20, 32)}`;
}
