import { router } from 'expo-router';

/** A screen opened by a link, or left open across an app restart, has nothing behind it: go Home instead of doing nothing. */
export function goBack() {
  if (router.canGoBack()) router.back();
  else router.replace('/');
}
