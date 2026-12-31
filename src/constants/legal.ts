import { language } from '@/i18n';

/** Published policy, in the language of the app (site: `website/`). App Store Connect gets the English one. */
export const PRIVACY_POLICY_URL = `https://bewithin.eu/${language === 'en' ? '' : `${language}/`}privacy/`;
export const SUPPORT_EMAIL = 'support@bewithin.eu';
