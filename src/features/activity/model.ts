import type { LapMark } from './laps';
import { locale, strings } from '@/i18n';

const txt = strings({
  pt: {
    run: 'Corrida', ride: 'Ciclismo', walk: 'Caminhada',
    title: { run: ['Corrida da manhã', 'Corrida da tarde', 'Corrida da noite'], ride: ['Ciclismo da manhã', 'Ciclismo da tarde', 'Ciclismo da noite'], walk: ['Caminhada da manhã', 'Caminhada da tarde', 'Caminhada da noite'] },
    finished: 'Esta atividade já terminou.', nameIt: 'Dá um nome à atividade.', badDuration: 'Indica uma duração entre 1 segundo e 24 horas.', badDistance: 'Indica uma distância entre 0 e 500 km.', badAscent: 'Indica um desnível entre 0 e 15 000 metros.', badDate: 'A data e a hora devem corresponder a uma atividade já terminada.', tooFast: 'A distância e a duração não correspondem a esta modalidade.', notIndoor: 'Esta sessão não é um treino interior.', badIndoor: 'Indica uma distância entre 0 e 500 km ou deixa em branco.', indoorTooFast: 'A distância não corresponde à duração e à modalidade.',
  },
  en: {
    run: 'Running', ride: 'Cycling', walk: 'Walking',
    title: { run: ['Morning run', 'Afternoon run', 'Evening run'], ride: ['Morning ride', 'Afternoon ride', 'Evening ride'], walk: ['Morning walk', 'Afternoon walk', 'Evening walk'] },
    finished: 'This activity has already ended.', nameIt: 'Give your activity a name.', badDuration: 'Enter a duration between 1 second and 24 hours.', badDistance: 'Enter a distance between 0 and 500 km.', badAscent: 'Enter an elevation gain between 0 and 15,000 metres.', badDate: 'The date and time must belong to an activity that has already ended.', tooFast: 'The distance and duration do not match this sport.', notIndoor: 'This session is not an indoor workout.', badIndoor: 'Enter a distance between 0 and 500 km or leave it blank.', indoorTooFast: 'The distance does not match the duration and the sport.',
  },
  es: {
    run: 'Carrera', ride: 'Ciclismo', walk: 'Caminata',
    title: { run: ['Carrera de la mañana', 'Carrera de la tarde', 'Carrera de la noche'], ride: ['Ciclismo de la mañana', 'Ciclismo de la tarde', 'Ciclismo de la noche'], walk: ['Caminata de la mañana', 'Caminata de la tarde', 'Caminata de la noche'] },
    finished: 'Esta actividad ya ha terminado.', nameIt: 'Ponle un nombre a tu actividad.', badDuration: 'Indica una duración entre 1 segundo y 24 horas.', badDistance: 'Indica una distancia entre 0 y 500 km.', badAscent: 'Indica un desnivel entre 0 y 15 000 metros.', badDate: 'La fecha y la hora deben corresponder a una actividad ya terminada.', tooFast: 'La distancia y la duración no encajan con este deporte.', notIndoor: 'Esta sesión no es un entrenamiento de interior.', badIndoor: 'Indica una distancia entre 0 y 500 km o déjalo en blanco.', indoorTooFast: 'La distancia no encaja con la duración y el deporte.',
  },
  fr: {
    run: 'Course', ride: 'Vélo', walk: 'Marche',
    title: { run: ['Course du matin', 'Course de l’après-midi', 'Course du soir'], ride: ['Sortie vélo du matin', 'Sortie vélo de l’après-midi', 'Sortie vélo du soir'], walk: ['Marche du matin', 'Marche de l’après-midi', 'Marche du soir'] },
    finished: 'Cette activité est déjà terminée.', nameIt: 'Donne un nom à ton activité.', badDuration: 'Indique une durée entre 1 seconde et 24 heures.', badDistance: 'Indique une distance entre 0 et 500 km.', badAscent: 'Indique un dénivelé entre 0 et 15 000 mètres.', badDate: 'La date et l’heure doivent correspondre à une activité déjà terminée.', tooFast: 'La distance et la durée ne correspondent pas à ce sport.', notIndoor: 'Cette séance n’est pas un entraînement en intérieur.', badIndoor: 'Indique une distance entre 0 et 500 km ou laisse vide.', indoorTooFast: 'La distance ne correspond pas à la durée et au sport.',
  },
  de: {
    run: 'Laufen', ride: 'Radfahren', walk: 'Gehen',
    title: { run: ['Lauf am Morgen', 'Lauf am Nachmittag', 'Lauf am Abend'], ride: ['Radtour am Morgen', 'Radtour am Nachmittag', 'Radtour am Abend'], walk: ['Spaziergang am Morgen', 'Spaziergang am Nachmittag', 'Spaziergang am Abend'] },
    finished: 'Diese Aktivität ist bereits beendet.', nameIt: 'Gib deiner Aktivität einen Namen.', badDuration: 'Gib eine Dauer zwischen 1 Sekunde und 24 Stunden an.', badDistance: 'Gib eine Distanz zwischen 0 und 500 km an.', badAscent: 'Gib einen Anstieg zwischen 0 und 15.000 Metern an.', badDate: 'Datum und Uhrzeit müssen zu einer bereits beendeten Aktivität gehören.', tooFast: 'Distanz und Dauer passen nicht zu dieser Sportart.', notIndoor: 'Diese Einheit ist kein Indoor-Training.', badIndoor: 'Gib eine Distanz zwischen 0 und 500 km an oder lass das Feld leer.', indoorTooFast: 'Die Distanz passt nicht zu Dauer und Sportart.',
  },
  it: {
    run: 'Corsa', ride: 'Ciclismo', walk: 'Camminata',
    title: { run: ['Corsa del mattino', 'Corsa del pomeriggio', 'Corsa della sera'], ride: ['Giro in bici del mattino', 'Giro in bici del pomeriggio', 'Giro in bici della sera'], walk: ['Camminata del mattino', 'Camminata del pomeriggio', 'Camminata della sera'] },
    finished: 'Questa attività è già terminata.', nameIt: 'Dai un nome alla tua attività.', badDuration: 'Indica una durata tra 1 secondo e 24 ore.', badDistance: 'Indica una distanza tra 0 e 500 km.', badAscent: 'Indica un dislivello tra 0 e 15.000 metri.', badDate: 'Data e ora devono corrispondere a un’attività già terminata.', tooFast: 'Distanza e durata non corrispondono a questo sport.', notIndoor: 'Questa sessione non è un allenamento indoor.', badIndoor: 'Indica una distanza tra 0 e 500 km o lascia vuoto.', indoorTooFast: 'La distanza non corrisponde alla durata e allo sport.',
  },
});
export type Sport = 'run' | 'ride' | 'walk';
type ActivityStatus = 'recording' | 'paused' | 'completed';
export type Fix = { latitude: number; longitude: number; altitude: number | null; accuracy: number; altitudeAccuracy: number | null; timestamp: number; speed: number | null };
export type TrackPoint = Fix & { segment: number; distanceM: number; elapsedMs: number };
export type Activity = {
  id: string; owner: string; sport: Sport; title: string; notes: string;
  startedAt: number; endedAt: number | null; status: ActivityStatus;
  activeMs: number; resumedAt: number | null; segment: number;
  distanceM: number; ascentM: number; altitudeAnchor: number | null;
  lastPoint: TrackPoint | null; pointCount: number; updatedAt: number;
  source?: 'gps' | 'manual' | 'timer';
  environment?: 'outdoor' | 'indoor'; distanceKnown?: boolean;
  laps?: LapMark[];
  weightKg: number | null; effort: number | null; deletedAt: number | null;
  /** When it last came back from the deleted ones. Without it, the account keeps a deleted workout deleted. */
  restoredAt?: number;
};
export const SPORTS = {
  run: { label: txt.run, icon: 'fitness-outline', maxSpeed: 12, met: 9.8 },
  ride: { label: txt.ride, icon: 'bicycle-outline', maxSpeed: 40, met: 8 },
  walk: { label: txt.walk, icon: 'footsteps-outline', maxSpeed: 5, met: 3.5 },
} as const;
/** Fallback body mass used only to provide a clearly approximate activity-energy estimate. */
const ENERGY_REFERENCE_WEIGHT_KG = 70;
export function elapsedMs(a: Activity, now = Date.now()) {
  return a.activeMs + (a.status === 'recording' && a.resumedAt !== null ? Math.max(0, now - a.resumedAt) : 0);
}
export function newActivity(id: string, owner: string, sport: Sport, now = Date.now(), weightKg: number | null = null): Activity {
  return { id, owner, sport, title: txt.title[sport][new Date(now).getHours() < 12 ? 0 : new Date(now).getHours() < 19 ? 1 : 2], notes: '', startedAt: now, endedAt: null, status: 'recording', activeMs: 0, resumedAt: now, segment: 0, distanceM: 0, ascentM: 0, altitudeAnchor: null, lastPoint: null, pointCount: 0, updatedAt: now, weightKg, effort: null, deletedAt: null };
}
export function transition(a: Activity, action: 'pause' | 'resume' | 'finish', now = Date.now()): Activity {
  if (a.status === 'completed') throw new Error(txt.finished);
  if (action === 'pause' && a.status !== 'recording') return a;
  if (action === 'resume' && a.status !== 'paused') return a;
  return { ...a, activeMs: elapsedMs(a, now), resumedAt: action === 'resume' ? now : null, status: action === 'finish' ? 'completed' : action === 'pause' ? 'paused' : 'recording', endedAt: action === 'finish' ? now : null, segment: action === 'resume' ? a.segment + 1 : a.segment, updatedAt: now };
}
export function distanceBetween(a: Pick<Fix, 'latitude' | 'longitude'>, b: Pick<Fix, 'latitude' | 'longitude'>) {
  const rad = Math.PI / 180;
  const x = Math.sin((b.latitude - a.latitude) * rad / 2) ** 2 + Math.cos(a.latitude * rad) * Math.cos(b.latitude * rad) * Math.sin((b.longitude - a.longitude) * rad / 2) ** 2;
  return 6371008.8 * 2 * Math.atan2(Math.sqrt(x), Math.sqrt(Math.max(0, 1 - x)));
}
/** Reject low precision, duplicates, stale fixes and impossible speeds. Gaps never become straight-line distance. */
export function appendFix(a: Activity, fix: Fix, now = Date.now()): { activity: Activity; point: TrackPoint } | null {
  if (a.environment === 'indoor' || a.status !== 'recording' || a.resumedAt === null || a.deletedAt || !Number.isFinite(fix.latitude) || Math.abs(fix.latitude) > 90 || !Number.isFinite(fix.longitude) || Math.abs(fix.longitude) > 180 || !Number.isFinite(fix.accuracy) || fix.accuracy < 0 || fix.accuracy > 35 || !Number.isFinite(fix.timestamp) || fix.timestamp < a.resumedAt || fix.timestamp > now + 5000 || now - fix.timestamp > 120000) return null;
  const last = a.lastPoint;
  if (last && fix.timestamp <= last.timestamp) return null;
  const gap = last ? (fix.timestamp - last.timestamp) / 1000 : 0;
  const sameSegment = last && last.segment === a.segment && gap <= 45;
  const distance = sameSegment ? distanceBetween(last, fix) : 0;
  if (sameSegment && distance / Math.max(gap, 0.001) > SPORTS[a.sport].maxSpeed) return null;
  if (sameSegment && distance < Math.max(3, Math.min(last.accuracy, fix.accuracy) * 0.25) && gap < 20) return null;
  const segment = last && gap > 45 && last.segment === a.segment ? a.segment + 1 : a.segment;
  const validAltitude = fix.altitude !== null && Number.isFinite(fix.altitude) && fix.altitudeAccuracy !== null && fix.altitudeAccuracy >= 0 && fix.altitudeAccuracy <= 15;
  let ascentM = a.ascentM;
  let altitudeAnchor = a.altitudeAnchor;
  if (validAltitude) {
    if (!sameSegment || altitudeAnchor === null) altitudeAnchor = fix.altitude;
    else if (Math.abs(fix.altitude! - altitudeAnchor) >= 3) {
      // Vertical GPS spikes do not become climbing metres.
      const rise = fix.altitude! - altitudeAnchor;
      if (rise > 0 && rise <= Math.max(5, distance * 0.5)) ascentM += rise;
      altitudeAnchor = fix.altitude;
    }
  }
  const point: TrackPoint = { ...fix, segment, distanceM: a.distanceM + distance, elapsedMs: elapsedMs(a, fix.timestamp) };
  return { point, activity: { ...a, segment, distanceM: point.distanceM, ascentM, altitudeAnchor, lastPoint: point, pointCount: a.pointCount + 1, updatedAt: now } };
}
export function calories(a: Activity) {
  const weightKg = a.weightKg ?? ENERGY_REFERENCE_WEIGHT_KG;
  return Math.round(SPORTS[a.sport].met * 3.5 * weightKg / 200 * (elapsedMs(a) / 60000));
}
export function pace(ms: number, metres: number) {
  if (ms <= 0 || metres < 10) return '—';
  const sec = Math.round(ms / metres);
  return `${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, '0')}`;
}
export function duration(ms: number) {
  const s = Math.floor(ms / 1000);
  return `${Math.floor(s / 3600) ? `${Math.floor(s / 3600)}:` : ''}${String(Math.floor(s / 60) % 60).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
}
export function kilometres(m: number) { return (m / 1000).toLocaleString(locale, { minimumFractionDigits: 1, maximumFractionDigits: 2 }); }
export function averageSpeed(a: Activity, now = Date.now()) { const ms = elapsedMs(a, now); return ms > 0 ? a.distanceM / ms * 3600 : 0; }
export type Split = { km: number; distanceM: number; timeMs: number; partial: boolean };
export function splits(points: TrackPoint[], activeMs?: number): Split[] {
  const result: Split[] = [];
  let mark = 1000, previousTime = 0;
  for (let i = 1; i < points.length; i++) {
    const a = points[i - 1], b = points[i];
    while (b.distanceM >= mark && b.distanceM > a.distanceM) {
      const at = a.elapsedMs + (b.elapsedMs - a.elapsedMs) * ((mark - a.distanceM) / (b.distanceM - a.distanceM));
      result.push({ km: mark / 1000, distanceM: 1000, timeMs: at - previousTime, partial: false });
      previousTime = at; mark += 1000;
    }
  }
  const last = points.at(-1);
  if (last && last.distanceM - (mark - 1000) >= 10) result.push({ km: mark / 1000, distanceM: last.distanceM - (mark - 1000), timeMs: Math.max(last.elapsedMs, activeMs ?? 0) - previousTime, partial: true });
  return result;
}
export function periodBounds(period: 'week' | 'month' | 'year', date: Date) {
  const start = new Date(date.getFullYear(), period === 'year' ? 0 : date.getMonth(), period === 'month' || period === 'year' ? 1 : date.getDate());
  if (period === 'week') start.setDate(start.getDate() - (start.getDay() + 6) % 7);
  const end = new Date(start);
  if (period === 'year') end.setFullYear(end.getFullYear() + 1);
  else if (period === 'month') end.setMonth(end.getMonth() + 1);
  else end.setDate(end.getDate() + 7);
  return { start: start.getTime(), end: end.getTime() };
}
export function summarize(activities: Activity[]) {
  const saved = activities.filter(a => a.status === 'completed' && !a.deletedAt);
  return { count: saved.length, knownDistanceCount: saved.filter(a=>a.distanceKnown!==false).length, knownDistanceTimeMs: saved.filter(a=>a.distanceKnown!==false).reduce((n,a)=>n+elapsedMs(a),0), distanceM: saved.reduce((n, a) => n + a.distanceM, 0), timeMs: saved.reduce((n, a) => n + elapsedMs(a), 0), ascentM: saved.reduce((n, a) => n + a.ascentM, 0), calories: saved.length ? saved.reduce((n, a) => n + calories(a), 0) : null };
}
export function gpx(a: Activity, points: TrackPoint[]) {
  const escape = (s: string) => s.replace(/[<>&"']/g, c => ({ '<': '&lt;', '>': '&gt;', '&': '&amp;', '"': '&quot;', "'": '&apos;' }[c]!));
  let previous = -1, segments = '';
  for (const p of points) {
    if (p.segment !== previous) { if (previous !== -1) segments += '</trkseg>'; segments += '<trkseg>'; previous = p.segment; }
    segments += `<trkpt lat="${p.latitude}" lon="${p.longitude}">${p.altitude !== null ? `<ele>${p.altitude}</ele>` : ''}<time>${new Date(p.timestamp).toISOString()}</time></trkpt>`;
  }
  if (previous !== -1) segments += '</trkseg>';
  return `<?xml version="1.0" encoding="UTF-8"?><gpx version="1.1" creator="Within" xmlns="http://www.topografix.com/GPX/1/1"><trk><name>${escape(a.title)}</name>${segments}</trk></gpx>`;
}

export function manualActivity(input: { id: string; owner: string; sport: Sport; title: string; startedAt: number; durationMin: number; distanceKm: number; ascentM: number; weightKg: number | null; notes: string; environment?: 'outdoor'|'indoor'; distanceKnown?: boolean }, now = Date.now()): Activity {
  if (!input.title.trim()) throw new Error(txt.nameIt);
  if (!Number.isFinite(input.durationMin) || input.durationMin < 1 / 60 || input.durationMin > 1440) throw new Error(txt.badDuration);
  if (!Number.isFinite(input.distanceKm) || input.distanceKm < 0 || input.distanceKm > 500) throw new Error(txt.badDistance);
  if (!Number.isFinite(input.ascentM) || input.ascentM < 0 || input.ascentM > 15000) throw new Error(txt.badAscent);
  const activeMs = Math.round(input.durationMin * 60000), endedAt = input.startedAt + activeMs;
  if (!Number.isFinite(input.startedAt) || input.startedAt < Date.UTC(2000, 0, 1) || endedAt > now + 60000) throw new Error(txt.badDate);
  if (input.distanceKm / activeMs * 1000000 > SPORTS[input.sport].maxSpeed) throw new Error(txt.tooFast);
  return { ...newActivity(input.id, input.owner, input.sport, input.startedAt, input.weightKg), source: 'manual', environment: input.environment ?? 'outdoor', distanceKnown: input.distanceKnown ?? true, status: 'completed', resumedAt: null, activeMs, endedAt, distanceM: input.distanceKm * 1000, ascentM: input.ascentM, title: input.title.trim().slice(0,100), notes: input.notes.trim().slice(0,2000), updatedAt: now };
}

export function withIndoorDistance(a: Activity, kilometres: number | null): Activity {
  if (a.environment !== 'indoor') throw new Error(txt.notIndoor);
  if (kilometres !== null && (!Number.isFinite(kilometres) || kilometres < 0 || kilometres > 500)) throw new Error(txt.badIndoor);
  const distanceM = (kilometres ?? 0) * 1000;
  if (distanceM > 0 && (elapsedMs(a) <= 0 || distanceM / elapsedMs(a) * 1000 > SPORTS[a.sport].maxSpeed)) throw new Error(txt.indoorTooFast);
  return { ...a, distanceM, distanceKnown: kilometres !== null, updatedAt: Date.now() };
}
