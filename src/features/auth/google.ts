import { GoogleSignin, statusCodes } from '@react-native-google-signin/google-signin';
import { authClient } from './client';

// Client IDs from Google Cloud (not secrets). Without them, signing in with Google uses the browser.
const WEB_CLIENT_ID = process.env.EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID;
const IOS_CLIENT_ID = process.env.EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID;

export const GOOGLE_NATIVE = !!WEB_CLIENT_ID && !!IOS_CLIENT_ID;

/** Signs in with the native Google sheet and hands the token to Supabase. Resolves quietly when the person cancels. */
export async function signInWithGoogleNative() {
  GoogleSignin.configure({ webClientId: WEB_CLIENT_ID, iosClientId: IOS_CLIENT_ID });
  try {
    const response = await GoogleSignin.signIn();
    if (response.type !== 'success') return; // cancelling is not an error
    const token = response.data.idToken;
    if (!token) throw new Error('invalid_google_response');
    const { error } = await authClient().signInWithIdToken({ provider: 'google', token });
    if (error) throw error;
  } catch (error) {
    if ((error as { code?: string })?.code === statusCodes.SIGN_IN_CANCELLED) return;
    throw error;
  }
}
