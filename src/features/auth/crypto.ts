import * as ExpoCrypto from 'expo-crypto';

// Supabase uses the WebCrypto surface for PKCE. Never let native fall back
// to Math.random or a plain-text code challenge when WebCrypto is absent.
if (!globalThis.crypto) Object.defineProperty(globalThis, 'crypto', { value: {}, configurable: true });
if (!globalThis.crypto.getRandomValues) Object.defineProperty(globalThis.crypto, 'getRandomValues', { value: ExpoCrypto.getRandomValues });
if (!globalThis.crypto.subtle) Object.defineProperty(globalThis.crypto, 'subtle', {
  value: {
    digest(algorithm: string | { name: string }, data: BufferSource) {
      const name = typeof algorithm === 'string' ? algorithm : algorithm.name;
      if (name.toUpperCase() !== 'SHA-256') throw new Error('Unsupported digest algorithm');
      return ExpoCrypto.digest(ExpoCrypto.CryptoDigestAlgorithm.SHA256, data);
    },
  },
});
