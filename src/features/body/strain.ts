import { clampPercent } from '../sleep/summary';
import { recoveryZone, weekTrend, type DayScore } from './recovery';
import { strings } from '@/i18n';

const txt = strings({
  pt: { light: 'Esforço leve', moderate: 'Esforço moderado', hard: 'Esforço intenso', veryHard: 'Esforço muito intenso', below: 'Ainda tens margem para treinar mais hoje.', above: 'Já passaste o ideal para hoje. Descansa.', within: 'Estás dentro do esforço ideal para hoje.', zone: (n: number) => `Zona ${n}` },
  en: { light: 'Light strain', moderate: 'Moderate strain', hard: 'High strain', veryHard: 'Very high strain', below: 'You still have room to train more today.', above: 'You’ve gone past today’s ideal. Rest.', within: 'You’re within today’s ideal strain.', zone: (n: number) => `Zone ${n}` },
  es: { light: 'Esfuerzo ligero', moderate: 'Esfuerzo moderado', hard: 'Esfuerzo intenso', veryHard: 'Esfuerzo muy intenso', below: 'Todavía tienes margen para entrenar más hoy.', above: 'Ya has superado el ideal de hoy. Descansa.', within: 'Estás dentro del esfuerzo ideal para hoy.', zone: (n: number) => `Zona ${n}` },
  fr: { light: 'Effort léger', moderate: 'Effort modéré', hard: 'Effort intense', veryHard: 'Effort très intense', below: 'Tu as encore de la marge pour t’entraîner aujourd’hui.', above: 'Tu as dépassé l’idéal d’aujourd’hui. Repose-toi.', within: 'Tu es dans l’effort idéal pour aujourd’hui.', zone: (n: number) => `Zone ${n}` },
  de: { light: 'Leichte Belastung', moderate: 'Moderate Belastung', hard: 'Hohe Belastung', veryHard: 'Sehr hohe Belastung', below: 'Heute ist noch Luft für mehr Training.', above: 'Du hast das Ideal für heute überschritten. Ruh dich aus.', within: 'Du liegst in der idealen Belastung für heute.', zone: (n: number) => `Zone ${n}` },
  it: { light: 'Sforzo leggero', moderate: 'Sforzo moderato', hard: 'Sforzo intenso', veryHard: 'Sforzo molto intenso', below: 'Hai ancora margine per allenarti di più oggi.', above: 'Hai superato l’ideale di oggi. Riposa.', within: 'Sei nello sforzo ideale per oggi.', zone: (n: number) => `Zona ${n}` },
});

type StrainLevel = { label: string; color: string };

export function strainLevel(score: number | null | undefined): StrainLevel | null {
  const s = clampPercent(score);
  if (s == null) return null;
  if (s < 25) return { label: txt.light, color: '#3AA7E8' };
  if (s < 50) return { label: txt.moderate, color: '#2FB872' };
  if (s < 75) return { label: txt.hard, color: '#F2A516' };
  return { label: txt.veryHard, color: '#E5484D' };
}

type TargetBand = { min: number; max: number };

/** The effort worth aiming for today, from how recovered the body is. Null without a recovery score. */
export function targetBand(recoveryScore: number | null | undefined): TargetBand | null {
  const zone = recoveryZone(recoveryScore);
  if (!zone) return null;
  return zone.key === 'high' ? { min: 55, max: 90 } : zone.key === 'medium' ? { min: 30, max: 60 } : { min: 5, max: 35 };
}

export function targetStatus(strain: number | null | undefined, band: TargetBand | null): { key: 'below' | 'within' | 'above'; text: string } | null {
  const s = clampPercent(strain);
  if (s == null || !band) return null;
  if (s < band.min) return { key: 'below', text: txt.below };
  if (s > band.max) return { key: 'above', text: txt.above };
  return { key: 'within', text: txt.within };
}

export const ZONE_LABELS = [1, 2, 3, 4, 5].map(n => txt.zone(n));

/** Minutes per heart-rate zone → total, share of each and the zone with most time (null when nothing was recorded). */
export function zoneShares(minutes: (number | null | undefined)[]) {
  const m = ZONE_LABELS.map((_, i) => { const v = minutes[i]; return v != null && Number.isFinite(v) && v > 0 ? v : 0; });
  const total = m.reduce((a, b) => a + b, 0);
  if (total <= 0) return { total: 0, minutes: m, shares: m.map(() => 0), dominant: null as number | null };
  let dominant = 0;
  m.forEach((v, i) => { if (v > m[dominant]) dominant = i; });
  return { total, minutes: m, shares: m.map(v => v / total), dominant };
}

/** The same week as the recovery one, without its zone colours. */
export function weekStrain(days: DayScore[]) {
  const { average, bars } = weekTrend(days);
  return { average, bars: bars.map(bar => ({ ...bar, color: null })) };
}
