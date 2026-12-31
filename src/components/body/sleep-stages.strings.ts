import { strings } from '@/i18n';

/** Short names for the legend, long ones for the touch read-out of the hypnogram. */
export const stageNames = strings({
  pt: { awake: 'Acordado', rem: 'REM', light: 'Leve', deep: 'Profundo', long: { awake: 'Acordado', rem: 'Sono REM', light: 'Sono leve', deep: 'Sono profundo' } },
  en: { awake: 'Awake', rem: 'REM', light: 'Light', deep: 'Deep', long: { awake: 'Awake', rem: 'REM sleep', light: 'Light sleep', deep: 'Deep sleep' } },
  es: { awake: 'Despierto', rem: 'REM', light: 'Ligero', deep: 'Profundo', long: { awake: 'Despierto', rem: 'Sueño REM', light: 'Sueño ligero', deep: 'Sueño profundo' } },
  fr: { awake: 'Éveillé', rem: 'REM', light: 'Léger', deep: 'Profond', long: { awake: 'Éveillé', rem: 'Sommeil REM', light: 'Sommeil léger', deep: 'Sommeil profond' } },
  de: { awake: 'Wach', rem: 'REM', light: 'Leicht', deep: 'Tief', long: { awake: 'Wach', rem: 'REM-Schlaf', light: 'Leichtschlaf', deep: 'Tiefschlaf' } },
  it: { awake: 'Sveglio', rem: 'REM', light: 'Leggero', deep: 'Profondo', long: { awake: 'Sveglio', rem: 'Sonno REM', light: 'Sonno leggero', deep: 'Sonno profondo' } },
});
