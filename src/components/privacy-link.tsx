import { Linking, Pressable, Text, type StyleProp, type TextStyle } from 'react-native';
import * as WebBrowser from 'expo-web-browser';
import { PRIVACY_POLICY_URL } from '@/constants/legal';
import { strings } from '@/i18n';

const s = strings({
  pt: {
    policy: 'Política de Privacidade',
  },
  en: {
    policy: 'Privacy Policy',
  },
  es: {
    policy: 'Política de Privacidad',
  },
  fr: {
    policy: 'Politique de confidentialité',
  },
  de: {
    policy: 'Datenschutzerklärung',
  },
  it: {
    policy: 'Informativa sulla privacy',
  },
});

/** Discreet link to the published privacy policy, for the screens shown before there is a session (the App Store asks for it). */
export function PrivacyLink({ style }: { style: StyleProp<TextStyle> }) {
  // The in-app browser keeps the person on the sign-up flow; the system browser is the fallback.
  const open = () => { void WebBrowser.openBrowserAsync(PRIVACY_POLICY_URL).catch(() => Linking.openURL(PRIVACY_POLICY_URL)).catch(() => undefined); };
  return <Pressable accessibilityRole="link" onPress={open} hitSlop={8}
    style={({ pressed }) => ({ alignSelf: 'center', minHeight: 32, justifyContent: 'center', opacity: pressed ? 0.6 : 1 })}>
    <Text style={style}>{s.policy}</Text>
  </Pressable>;
}
