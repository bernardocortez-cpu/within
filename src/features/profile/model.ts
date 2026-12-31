import { locale, strings } from '@/i18n';
export const profileErrors = strings({
  pt: {
    oneLine: 'Usa apenas uma linha para o teu nome.',
    nameLength: 'Indica um nome com 1 a 80 caracteres.',
    sessionChanged: 'A sessão mudou. Volta a abrir a tua conta.',
    photoType: 'Escolhe uma fotografia JPEG, PNG ou WebP.',
    photoSize: 'A fotografia tem de ter menos de 5 MB. Escolhe uma imagem mais pequena.',
  },
  en: {
    oneLine: 'Use a single line for your name.',
    nameLength: 'Enter a name with 1 to 80 characters.',
    sessionChanged: 'Your session changed. Open your account again.',
    photoType: 'Choose a JPEG, PNG or WebP photo.',
    photoSize: 'The photo must be under 5 MB. Choose a smaller image.',
  },
  es: {
    oneLine: 'Usa una sola línea para tu nombre.',
    nameLength: 'Indica un nombre de 1 a 80 caracteres.',
    sessionChanged: 'La sesión ha cambiado. Vuelve a abrir tu cuenta.',
    photoType: 'Elige una foto JPEG, PNG o WebP.',
    photoSize: 'La foto debe pesar menos de 5 MB. Elige una imagen más pequeña.',
  },
  fr: {
    oneLine: 'Utilise une seule ligne pour ton nom.',
    nameLength: 'Indique un nom de 1 à 80 caractères.',
    sessionChanged: 'La session a changé. Rouvre ton compte.',
    photoType: 'Choisis une photo JPEG, PNG ou WebP.',
    photoSize: 'La photo doit faire moins de 5 Mo. Choisis une image plus petite.',
  },
  de: {
    oneLine: 'Verwende für deinen Namen nur eine Zeile.',
    nameLength: 'Gib einen Namen mit 1 bis 80 Zeichen ein.',
    sessionChanged: 'Die Sitzung hat sich geändert. Öffne dein Konto erneut.',
    photoType: 'Wähle ein Foto im Format JPEG, PNG oder WebP.',
    photoSize: 'Das Foto muss kleiner als 5 MB sein. Wähle ein kleineres Bild.',
  },
  it: {
    oneLine: 'Usa una sola riga per il tuo nome.',
    nameLength: 'Inserisci un nome da 1 a 80 caratteri.',
    sessionChanged: 'La sessione è cambiata. Riapri il tuo account.',
    photoType: 'Scegli una foto JPEG, PNG o WebP.',
    photoSize: 'La foto deve essere inferiore a 5 MB. Scegli un’immagine più piccola.',
  },
});

export function profileName(metadata?: Record<string, unknown>): string {
  for (const key of ['full_name', 'name']) {
    const value = metadata?.[key];
    if (typeof value === 'string' && value.trim()) return value.trim().slice(0, 80);
  }
  return '';
}
export function normalizeProfileName(value: string): string {
  if (/[\u0000-\u001f\u007f]/u.test(value)) throw new Error(profileErrors.oneLine);
  const name = value.trim().replace(/\s+/gu, ' ');
  if (!name || Array.from(name).length > 80) throw new Error(profileErrors.nameLength);
  return name;
}
export function profileInitials(name: string): string {
  return name.trim().split(/\s+/u).filter(Boolean).slice(0, 2).map(part => Array.from(part)[0]).join('').toLocaleUpperCase(locale);
}
