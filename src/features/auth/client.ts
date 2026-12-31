import 'react-native-url-polyfill/auto';
import './crypto';
import { createClient } from '@supabase/supabase-js';
import { authFetch, SESSION_KEY } from './session';
import { authStorage } from './storage';

const url = process.env.EXPO_PUBLIC_SUPABASE_URL;
const key = process.env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
const authConfigured = Boolean(url && key?.startsWith('sb_publishable_'));
export const supabase = authConfigured ? createClient(url!, key!, {
  auth: {
    storage: authStorage,
    storageKey: SESSION_KEY,
    persistSession: true,
    autoRefreshToken: true,
    detectSessionInUrl: false,
    flowType: 'pkce',
  },
  global: { fetch: authFetch((input, init) => fetch(input, init)) },
}) : null;

export function authClient() {
  if (!supabase) throw new Error('auth_not_configured');
  return supabase.auth;
}
