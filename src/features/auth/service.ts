import * as WebBrowser from 'expo-web-browser';
import { authClient } from './client';
import { callbackCode } from './callback';
import { signInWithAppleNative } from './apple';
import { GOOGLE_NATIVE, signInWithGoogleNative } from './google';
import { language } from '@/i18n';

/** Where the browser and the links in the emails come back to. */
const REDIRECT = 'within://auth/callback';

export async function signUp(email: string, password: string) {
  const { data, error } = await authClient().signUp({ email: email.trim(), password, options: { emailRedirectTo: REDIRECT, data: { language } } });
  if (error) throw error;
  return data;
}
/** The account emails (`server/emails`) are written in the language saved here. */
export async function saveAccountLanguage() {
  const { error } = await authClient().updateUser({ data: { language } });
  if (error) throw error;
}
export async function signIn(email: string, password: string) {
  const { error } = await authClient().signInWithPassword({ email: email.trim(), password });
  if (error) throw error;
}
export async function recover(email: string) {
  const { error } = await authClient().resetPasswordForEmail(email.trim(), { redirectTo: `${REDIRECT}?flow=recovery` });
  if (error) throw error;
}
export async function resendConfirmation(email: string) {
  const { error } = await authClient().resend({ type: 'signup', email: email.trim(), options: { emailRedirectTo: REDIRECT } });
  if (error) throw error;
}
export async function changePassword(password: string) {
  const { error } = await authClient().updateUser({ password });
  if (error) throw error;
  // Whoever knew the old password may still be signed in on another phone. The new password is already saved, so a
  // failure here does not count as a failed change.
  await authClient().signOut({ scope: 'others' }).catch(() => undefined);
}
export async function signOut() {
  const { pauseForAccountChange } = await import('../activity/tracking');
  await pauseForAccountChange(null);
  const { error } = await authClient().signOut({ scope: 'local' });
  if (error) throw error;
  const { cancelDailyReminders } = await import('../reminders/daily');
  await cancelDailyReminders().catch(() => undefined);
}

// Callback screen and browser result may arrive together. Exchange only once.
let exchange: { code: string; result: Promise<{ recovery: boolean }> } | undefined;
export async function finishCode(code: string, flowId?: string) {
  if (!exchange || exchange.code !== code) {
    exchange = { code, result: authClient().exchangeCodeForSession(code, flowId ? { flowId } : undefined).then(result => {
      if (result.error) throw result.error;
      // Runtime field emitted by auth-js; its public AuthTokenResponse omits it.
      const data = result.data as typeof result.data & { redirectType?: string | null };
      return { recovery: data.redirectType === 'recovery' };
    }) };
  }
  return exchange.result;
}

export async function signInWithProvider(provider: 'google' | 'apple') {
  if (provider === 'apple') return signInWithAppleNative();
  if (provider === 'google' && GOOGLE_NATIVE) return signInWithGoogleNative();
  const { data, error } = await authClient().signInWithOAuth({ provider, options: { redirectTo: REDIRECT, skipBrowserRedirect: true } });
  if (error) throw error;
  if (!data.url) throw new Error('invalid_callback');
  const result = await WebBrowser.openAuthSessionAsync(data.url, REDIRECT);
  if (result.type !== 'success') return; // Cancellation is not a failed login.
  await finishCode(callbackCode(result.url, REDIRECT), new URL(result.url).searchParams.get('sb_flow_id') ?? undefined);
}
