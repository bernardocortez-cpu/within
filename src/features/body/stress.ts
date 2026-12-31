import { clamp, nums } from './scores';
import type { HealthDay, IntradayBlock } from '../health/types';
import { strings } from '@/i18n';

/**
 * Stress through the day, worked out from the half-hour blocks of a day against the person's own baseline of the last days.
 * Pure functions. A block with no usable signal has no value: gaps are never invented.
 */
const mean = (xs: number[]) => (xs.length ? xs.reduce((a, v) => a + v, 0) / xs.length : null);

export const STRESS_BLOCK_MIN = 30;
const STRESS_LOW = 33;
const STRESS_HIGH = 66;

type StressBase = { hrv: number | null; restingHr: number | null };
type StressPoint = { m: number; value: number | null; asleep: boolean };
export type StressDay = {
  points: StressPoint[];
  max: number; min: number; avg: number;
  /** Minute of the day of the last block with a value. */
  lastMinute: number;
  /** Minutes in each band, counting 30 per block with a value. */
  minutes: { low: number; mid: number; high: number };
  hrvAvg: number | null;
  hrAvg: number | null;
  /** The night, as minutes of this day (start may be negative when it began the day before), for the blue band of the chart. */
  asleep: { from: number; to: number } | null;
};

/** Baseline from the earlier days. Needs 3 days with a value; variability only counts when measured the same way (SDNN with SDNN, RMSSD with RMSSD). */
export function stressBase(history: HealthDay[], kind: HealthDay['hrvKind']): StressBase {
  const hrv = kind ? nums(history.filter(d => d.hrvKind === kind).map(d => d.hrv)) : [];
  const rhr = nums(history.map(d => d.restingHr));
  return { hrv: hrv.length >= 3 ? mean(hrv) : null, restingHr: rhr.length >= 3 ? mean(rhr) : null };
}

/** 35 at the usual variability, 0 well above it, 100 at 40 % under it. */
export const hrvStress = (hrv: number, base: number) => clamp(35 + (1 - hrv / base) * 162.5);
/** About 10 at resting heart rate, 100 at +45 bpm. Only used while still, so that exercise does not read as stress. */
export const hrStress = (hr: number, rest: number) => clamp(10 + (hr - rest) * 2);

export function blockStress(b: IntradayBlock, base: StressBase): number | null {
  const parts: [number, number][] = [];
  if (b.hrv != null && base.hrv != null) parts.push([hrvStress(b.hrv, base.hrv), 0.6]);
  if (b.hr != null && base.restingHr != null && b.still) parts.push([hrStress(b.hr, base.restingHr), 0.4]);
  if (!parts.length) return null;
  const w = parts.reduce((a, [, x]) => a + x, 0);
  return Math.round(parts.reduce((a, [v, x]) => a + v * x, 0) / w);
}

export const stressBand = (v: number) => (v < STRESS_LOW ? 'low' : v < STRESS_HIGH ? 'mid' : 'high') as 'low' | 'mid' | 'high';

/** The day's curve and summary, or null with no blocks, no baseline or no block with a value. */
export function stressDay(day: HealthDay | null | undefined, history: HealthDay[]): StressDay | null {
  const blocks = day?.intraday;
  if (!day || !blocks || !blocks.length) return null;
  const base = stressBase(history, day.hrvKind ?? history.find(h => h.hrvKind)?.hrvKind ?? null);
  const dayStartMs = new Date(`${day.date}T00:00:00`).getTime();
  const sleepEnd = day.sleep ? (day.sleep.endMs - dayStartMs) / 60000 : null;
  const sleepLen = day.sleep ? day.sleep.segments.reduce((a, s) => a + s.minutes, 0) : 0;
  const asleep = sleepEnd != null && sleepLen > 0 ? { from: Math.round(sleepEnd - sleepLen), to: Math.round(sleepEnd) } : null;
  const points: StressPoint[] = blocks.map(b => ({ m: b.m, value: blockStress(b, base), asleep: !!asleep && b.m + STRESS_BLOCK_MIN > asleep.from && b.m < asleep.to }));
  const values = nums(points.map(p => p.value));
  if (!values.length) return null;
  const minutes = { low: 0, mid: 0, high: 0 };
  values.forEach(v => { minutes[stressBand(v)] += STRESS_BLOCK_MIN; });
  const last = [...points].reverse().find(p => p.value != null)!;
  return {
    points, max: Math.max(...values), min: Math.min(...values), avg: Math.round(mean(values)!),
    lastMinute: last.m + STRESS_BLOCK_MIN, minutes,
    hrvAvg: (() => { const m = mean(nums(blocks.map(b => b.hrv))); return m == null ? null : Math.round(m); })(),
    hrAvg: (() => { const m = mean(nums(blocks.map(b => b.hr))); return m == null ? null : Math.round(m); })(),
    asleep,
  };
}

export const STRESS_COLORS = { low: '#34C77B', mid: '#F5C242', high: '#E5484D' } as const;
const s = strings({
  pt: {
    labels: { low: 'Baixo', mid: 'Moderado', high: 'Elevado' }, zones: { low: 'Stress baixo', mid: 'Stress moderado', high: 'Stress elevado' },
    advice: { low: 'O teu corpo esteve calmo hoje. Aproveita para treinar ou trabalhar com foco.', mid: 'Alguma tensão ao longo do dia. Uma pausa curta e respirar fundo ajudam.', high: 'O teu corpo esteve sob muita pressão. Reserva uns minutos para abrandar e dorme bem esta noite.' },
  },
  en: {
    labels: { low: 'Low', mid: 'Moderate', high: 'High' }, zones: { low: 'Low stress', mid: 'Moderate stress', high: 'High stress' },
    advice: { low: 'Your body was calm today. A good time to train or do focused work.', mid: 'Some tension through the day. A short break and a few deep breaths help.', high: 'Your body was under a lot of pressure. Take a few minutes to slow down and sleep well tonight.' },
  },
  es: {
    labels: { low: 'Bajo', mid: 'Moderado', high: 'Alto' }, zones: { low: 'Estrés bajo', mid: 'Estrés moderado', high: 'Estrés alto' },
    advice: { low: 'Tu cuerpo ha estado tranquilo hoy. Aprovecha para entrenar o trabajar con concentración.', mid: 'Algo de tensión a lo largo del día. Una pausa corta y respirar hondo ayudan.', high: 'Tu cuerpo ha estado bajo mucha presión. Reserva unos minutos para bajar el ritmo y duerme bien esta noche.' },
  },
  fr: {
    labels: { low: 'Faible', mid: 'Modéré', high: 'Élevé' }, zones: { low: 'Stress faible', mid: 'Stress modéré', high: 'Stress élevé' },
    advice: { low: 'Ton corps est resté calme aujourd’hui. Profites-en pour t’entraîner ou travailler concentré.', mid: 'Un peu de tension au fil de la journée. Une courte pause et respirer profondément aident.', high: 'Ton corps a été soumis à beaucoup de pression. Prends quelques minutes pour ralentir et dors bien ce soir.' },
  },
  de: {
    labels: { low: 'Niedrig', mid: 'Mittel', high: 'Hoch' }, zones: { low: 'Niedriger Stress', mid: 'Mittlerer Stress', high: 'Hoher Stress' },
    advice: { low: 'Dein Körper war heute ruhig. Nutze das zum Trainieren oder für konzentriertes Arbeiten.', mid: 'Etwas Anspannung im Laufe des Tages. Eine kurze Pause und tiefes Durchatmen helfen.', high: 'Dein Körper stand stark unter Druck. Nimm dir ein paar Minuten zum Runterkommen und schlaf heute Nacht gut.' },
  },
  it: {
    labels: { low: 'Basso', mid: 'Moderato', high: 'Alto' }, zones: { low: 'Stress basso', mid: 'Stress moderato', high: 'Stress alto' },
    advice: { low: 'Il tuo corpo oggi è stato calmo. Approfittane per allenarti o lavorare con concentrazione.', mid: 'Un po’ di tensione durante il giorno. Una breve pausa e un respiro profondo aiutano.', high: 'Il tuo corpo è stato molto sotto pressione. Prenditi qualche minuto per rallentare e dormi bene stanotte.' },
  },
});
export const STRESS_LABELS = s.labels;

/** Colour, label and a short line of advice for an average, in the same style as the other scores. */
export function stressZone(avg: number | null | undefined) {
  if (avg == null) return null;
  const band = stressBand(avg);
  return {
    band, color: STRESS_COLORS[band], label: s.zones[band],
    advice: s.advice[band],
  };
}

const TONE_GREEN = [52, 199, 123], TONE_YELLOW = [245, 194, 66], TONE_RED = [229, 72, 77];
/** Colour of a stress value on the continuous green → yellow → red scale (same as the dial's bars and the home tab bars). */
export const stressTone = (v: number) => {
  const f = Math.min(1, Math.max(0, v / 100));
  const [a, b, k] = f < 0.5 ? [TONE_GREEN, TONE_YELLOW, f * 2] : [TONE_YELLOW, TONE_RED, (f - 0.5) * 2];
  return `rgb(${[0, 1, 2].map(i => Math.round(a[i] + (b[i] - a[i]) * k)).join(',')})`;
};
