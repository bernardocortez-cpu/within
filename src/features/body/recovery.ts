import { clampPercent, weekdayInitial } from '../sleep/summary';
import { strings } from '@/i18n';

const txt = strings({
  pt: { high: 'Recuperação alta', highAdvice: 'O corpo está pronto para um treino intenso.', medium: 'Recuperação média', mediumAdvice: 'Treino moderado. Ouve o corpo e não forces.', low: 'Recuperação baixa', lowAdvice: 'Dia para descansar e recuperar.', onAverage: 'Na tua média', fromAverage: (v: string) => `${v} face à tua média` },
  en: { high: 'High recovery', highAdvice: 'Your body is ready for a hard workout.', medium: 'Medium recovery', mediumAdvice: 'Moderate workout. Listen to your body and don’t push it.', low: 'Low recovery', lowAdvice: 'A day to rest and recover.', onAverage: 'On your average', fromAverage: (v: string) => `${v} vs your average` },
  es: { high: 'Recuperación alta', highAdvice: 'Tu cuerpo está listo para un entrenamiento intenso.', medium: 'Recuperación media', mediumAdvice: 'Entrenamiento moderado. Escucha a tu cuerpo y no fuerces.', low: 'Recuperación baja', lowAdvice: 'Día para descansar y recuperar.', onAverage: 'En tu media', fromAverage: (v: string) => `${v} respecto a tu media` },
  fr: { high: 'Récupération élevée', highAdvice: 'Ton corps est prêt pour un entraînement intense.', medium: 'Récupération moyenne', mediumAdvice: 'Entraînement modéré. Écoute ton corps et ne force pas.', low: 'Récupération faible', lowAdvice: 'Une journée pour te reposer et récupérer.', onAverage: 'Dans ta moyenne', fromAverage: (v: string) => `${v} par rapport à ta moyenne` },
  de: { high: 'Hohe Erholung', highAdvice: 'Dein Körper ist bereit für ein intensives Training.', medium: 'Mittlere Erholung', mediumAdvice: 'Moderates Training. Hör auf deinen Körper und übertreib es nicht.', low: 'Niedrige Erholung', lowAdvice: 'Ein Tag zum Ausruhen und Erholen.', onAverage: 'In deinem Schnitt', fromAverage: (v: string) => `${v} zu deinem Schnitt` },
  it: { high: 'Recupero alto', highAdvice: 'Il corpo è pronto per un allenamento intenso.', medium: 'Recupero medio', mediumAdvice: 'Allenamento moderato. Ascolta il corpo e non forzare.', low: 'Recupero basso', lowAdvice: 'Giornata per riposare e recuperare.', onAverage: 'Nella tua media', fromAverage: (v: string) => `${v} rispetto alla tua media` },
});

type RecoveryZone = { key: 'high' | 'medium' | 'low'; label: string; color: string; advice: string };

/** Three zones as most recovery trackers use: 67+ high, 34–66 medium, below that low. */
export function recoveryZone(score: number | null | undefined): RecoveryZone | null {
  const s = clampPercent(score);
  if (s == null) return null;
  if (s >= 67) return { key: 'high', label: txt.high, color: '#2FB872', advice: txt.highAdvice };
  if (s >= 34) return { key: 'medium', label: txt.medium, color: '#F2A516', advice: txt.mediumAdvice };
  return { key: 'low', label: txt.low, color: '#E5484D', advice: txt.lowAdvice };
}

/** Average of the usual values (needs at least 3) and how far today's is from it. */
export function baselineDelta(value: number | null | undefined, history: (number | null | undefined)[]): { baseline: number; diff: number } | null {
  if (value == null || !Number.isFinite(value)) return null;
  const valid = history.filter((v): v is number => v != null && Number.isFinite(v));
  if (valid.length < 3) return null;
  const baseline = valid.reduce((a, b) => a + b, 0) / valid.length;
  return { baseline, diff: value - baseline };
}

/** "+6 ms against your average". `good` is null when the change is too small to matter (under 3 % of the average). */
export function deltaText(d: { baseline: number; diff: number } | null, unit: string, lowerIsBetter = false): { text: string; good: boolean | null } | null {
  if (!d) return null;
  const rounded = Math.round(d.diff);
  const small = Math.abs(d.diff) < Math.abs(d.baseline) * 0.03 || rounded === 0;
  if (small) return { text: txt.onAverage, good: null };
  const sign = rounded > 0 ? '+' : '−';
  return { text: txt.fromAverage(`${sign}${Math.abs(rounded)} ${unit}`), good: lowerIsBetter ? rounded < 0 : rounded > 0 };
}

export type DayScore = { date: Date; score: number | null };

/** Last seven days of scores for the bar chart, with the average of those that exist. */
export function weekTrend(days: DayScore[]) {
  const last = days.slice(-7);
  const valid = last.map(d => clampPercent(d.score));
  const present = valid.filter((v): v is number => v != null);
  const average = present.length ? Math.round(present.reduce((a, b) => a + b, 0) / present.length) : null;
  return {
    average,
    bars: last.map((d, i) => ({ initial: weekdayInitial(d.date), ratio: valid[i] == null ? null : (valid[i] as number) / 100, color: recoveryZone(valid[i])?.color ?? null })),
  };
}
