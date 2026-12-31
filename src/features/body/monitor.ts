/**
 * "Normal" for one body number: the person's own range from their last days (mean ± 1.5 standard deviations, at least ±5 %),
 * or a general reference range while there are fewer than 3 days. Pure functions.
 */
import { nums } from './scores';
import { strings } from '@/i18n';

export type Range = { lo: number; hi: number; personal: boolean };
type Status = 'low' | 'normal' | 'high';

export function normalRange(history: (number | null | undefined)[], reference: { lo: number; hi: number } | null, preferReference = false): Range | null {
  if (preferReference && reference) return { ...reference, personal: false };
  const xs = nums(history);
  if (xs.length >= 3) {
    const mean = xs.reduce((a, v) => a + v, 0) / xs.length;
    const sd = Math.sqrt(xs.reduce((a, v) => a + (v - mean) ** 2, 0) / xs.length);
    const half = Math.max(1.5 * sd, Math.abs(mean) * 0.05);
    return { lo: mean - half, hi: mean + half, personal: true };
  }
  return reference ? { ...reference, personal: false } : null;
}

export const rangeStatus = (v: number, r: Range): Status => (v < r.lo ? 'low' : v > r.hi ? 'high' : 'normal');

export const STATUS_LABELS: Record<Status, string> = strings({
  pt: { low: 'Baixo', normal: 'Normal', high: 'Alto' },
  en: { low: 'Low', normal: 'Normal', high: 'High' },
  es: { low: 'Bajo', normal: 'Normal', high: 'Alto' },
  fr: { low: 'Bas', normal: 'Normal', high: 'Élevé' },
  de: { low: 'Niedrig', normal: 'Normal', high: 'Hoch' },
  it: { low: 'Basso', normal: 'Normale', high: 'Alto' },
});
