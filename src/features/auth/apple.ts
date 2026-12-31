import * as AppleAuthentication from 'expo-apple-authentication';
import * as Crypto from 'expo-crypto';
import { authClient } from './client';

// The Apple provider must be on in Supabase, with the app's bundle identifier as client ID.

export async function isAppleNativeAvailable(): Promise<boolean> {
  try {
    return await AppleAuthentication.isAvailableAsync();
  } catch {
    return false;
  }
}

export async function signInWithAppleNative() {
  if (!await AppleAuthentication.isAvailableAsync()) throw new Error('apple_unavailable');
  const nonce = Crypto.randomUUID();
  const state = Crypto.randomUUID();
  const hashedNonce = await Crypto.digestStringAsync(Crypto.CryptoDigestAlgorithm.SHA256, nonce);
  try {
    const credential = await AppleAuthentication.signInAsync({
      requestedScopes: [AppleAuthentication.AppleAuthenticationScope.EMAIL],
      nonce: hashedNonce,
      state,
    });
    if (credential.state !== state || !credential.identityToken) throw new Error('invalid_apple_response');
    const { error } = await authClient().signInWithIdToken({
      provider: 'apple',
      token: credential.identityToken,
      nonce,
    });
    if (error) throw error;
  } catch (error) {
    if ((error as { code?: string })?.code === 'ERR_REQUEST_CANCELED') return;
    throw error;
  }
}
