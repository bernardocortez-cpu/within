import { isOwnText, language, strings } from '@/i18n';

/**
 * Turns any thrown value into a sentence that is safe to show to a person.
 * The app's own texts pass through, and so do messages in the app's language (texts with values in them); anything that looks technical
 * (provider/native errors, stack traces, codes, URLs) is replaced by the caller's friendly fallback.
 */
const s = strings({
  pt: {
    offline: 'Sem ligação à internet. Verifica a ligação e tenta novamente.',
  },
  en: {
    offline: 'No internet connection. Check your connection and try again.',
  },
  es: {
    offline: 'Sin conexión a internet. Comprueba la conexión y vuelve a intentarlo.',
  },
  fr: {
    offline: 'Pas de connexion internet. Vérifie ta connexion et réessaie.',
  },
  de: {
    offline: 'Keine Internetverbindung. Prüfe deine Verbindung und versuche es erneut.',
  },
  it: {
    offline: 'Nessuna connessione a internet. Controlla la connessione e riprova.',
  },
});

const NETWORK = /network request failed|failed to fetch|network error|networkerror|timed? ?out|timeout|\beconn|enotfound|offline|socket|unable to resolve host|load failed/i;
const TECHNICAL = /\b(typeerror|referenceerror|syntaxerror|rangeerror|exception|stack|undefined|null|nan|sqlite|errno|jwt|postgrest|supabase|http \d{3}|status \d{3}|json|parse|0x[0-9a-f]+)\b|call to function|has been rejected|https?:\/\/|\bat [\w.<>]+ \(|error:/i;
const PORTUGUESE = /[áàâãéêíóôõúç]|\b(não|tenta|inicia|ativa|escolhe|aguarda|espera|abre|liga|podes|precisa|ficheiro|conta|sessão|ligação|nenhum|nenhuma|foi|está|estão|sem|demasiado|obrigatório|inválid[oa]|permiss)/i;

// Provider and native errors are in English. In the other languages a message must also use words of that language.
// English can only be told apart by shape: the app writes full sentences, providers mostly do not.
const SENTENCE = /^[\p{Lu}\d“"«„¿¡].*[.!?…]["”“»]?$/su;
const HINTS = {
  es: /[áéíóúñ¿¡]|\b(el|la|los|las|un|una|de|del|para|con|tu|tus|que|se|en|este|esta|al|y)\b/i,
  fr: /[àâçéèêëîïôùûœ]|\b(le|la|les|une|des|du|de|pour|avec|ton|ta|tes|est|et|pas|ce|cette)\b/i,
  de: /[äöüß]|\b(der|das|den|ein|eine|und|nicht|du|dein|deine|mit|ist|bitte|gib|wurde|kann|erneut)\b/i,
  it: /[àèéìòù]|\b(il|lo|la|gli|le|un|una|di|del|della|per|con|tuo|tua|che|non|questo|questa|al|nel)\b/i,
};
const writtenByApp = (message: string) => language === 'pt'
  ? PORTUGUESE.test(message)
  : SENTENCE.test(message) && (language === 'en' || HINTS[language].test(message));

export const OFFLINE_MESSAGE = s.offline;

export function userMessage(error: unknown, fallback: string): string {
  const raw = error instanceof Error ? error.message : typeof error === 'string' ? error : '';
  const message = raw.trim();
  if (!message) return fallback;
  if (isOwnText(message)) return message;
  if (NETWORK.test(message)) return OFFLINE_MESSAGE;
  // The other languages run longer than Portuguese.
  if (message.length > (language === 'pt' ? 220 : 300) || TECHNICAL.test(message)) return fallback;
  return writtenByApp(message) ? message : fallback;
}
