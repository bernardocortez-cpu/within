import type { SQLiteDatabase } from 'expo-sqlite';
import { excludeFromBackup } from './backup';
import { applySchema } from './schema';
import { appendFix, type Activity, type Fix, type TrackPoint } from './model';
import { strings } from '@/i18n';

const txt = strings({
  pt: { busy: 'Já existe uma atividade em curso.', notFound: 'Atividade não encontrada.', invalid: 'Atividade inválida.', badGoal: 'Escolhe um objetivo entre 1 e 10 000 km.', badWeight: 'Indica um peso entre 20 e 400 kg.', badTime: 'Escolhe um objetivo de tempo entre 0,5 e 744 horas por mês.', badEnergy: 'Escolhe um objetivo de energia entre 50 e 500 000 kcal por mês.' },
  en: { busy: 'There is already an activity in progress.', notFound: 'Activity not found.', invalid: 'Invalid activity.', badGoal: 'Choose a goal between 1 and 10,000 km.', badWeight: 'Enter a weight between 20 and 400 kg.', badTime: 'Choose a time goal between 0.5 and 744 hours per month.', badEnergy: 'Choose an energy goal between 50 and 500,000 kcal per month.' },
  es: { busy: 'Ya hay una actividad en curso.', notFound: 'No se ha encontrado la actividad.', invalid: 'Actividad no válida.', badGoal: 'Elige un objetivo entre 1 y 10 000 km.', badWeight: 'Indica un peso entre 20 y 400 kg.', badTime: 'Elige un objetivo de tiempo entre 0,5 y 744 horas al mes.', badEnergy: 'Elige un objetivo de energía entre 50 y 500 000 kcal al mes.' },
  fr: { busy: 'Une activité est déjà en cours.', notFound: 'Activité introuvable.', invalid: 'Activité non valide.', badGoal: 'Choisis un objectif entre 1 et 10 000 km.', badWeight: 'Indique un poids entre 20 et 400 kg.', badTime: 'Choisis un objectif de temps entre 0,5 et 744 heures par mois.', badEnergy: 'Choisis un objectif d’énergie entre 50 et 500 000 kcal par mois.' },
  de: { busy: 'Es läuft bereits eine Aktivität.', notFound: 'Aktivität nicht gefunden.', invalid: 'Ungültige Aktivität.', badGoal: 'Wähle ein Ziel zwischen 1 und 10.000 km.', badWeight: 'Gib ein Gewicht zwischen 20 und 400 kg an.', badTime: 'Wähle ein Zeitziel zwischen 0,5 und 744 Stunden pro Monat.', badEnergy: 'Wähle ein Energieziel zwischen 50 und 500.000 kcal pro Monat.' },
  it: { busy: 'C’è già un’attività in corso.', notFound: 'Attività non trovata.', invalid: 'Attività non valida.', badGoal: 'Scegli un obiettivo tra 1 e 10.000 km.', badWeight: 'Indica un peso tra 20 e 400 kg.', badTime: 'Scegli un obiettivo di tempo tra 0,5 e 744 ore al mese.', badEnergy: 'Scegli un obiettivo di energia tra 50 e 500.000 kcal al mese.' },
});

let database: Promise<SQLiteDatabase> | null = null;
/** What changed: the list of activities (or their settings), the wellness records, or only the activity being recorded. */
type Change = 'activities' | 'wellness' | 'recording';
type Listener = (recording?: Activity) => void;
const listeners: Record<Change, Set<Listener>> = { activities: new Set(), wellness: new Set(), recording: new Set() };
export function subscribe(change: Change, listener: Listener) { listeners[change].add(listener); return () => { listeners[change].delete(listener); }; }
export function notify(change: Change, recording?: Activity) { for (const listener of listeners[change]) listener(recording); }
export async function db() {
  if (!database) database = import('expo-sqlite').then(async sqlite => {
    const connection = await sqlite.openDatabaseAsync('horus-activity-v1.db');
    await applySchema(connection);
    // After the schema, so the -wal and -shm files already exist.
    await excludeFromBackup(connection.databasePath);
    return connection;
  }).catch(error => { database = null; throw error; });
  return database;
}
// A single writer queue prevents a background GPS batch racing an outbox/settings write.
let writer: Promise<unknown> = Promise.resolve();
type SQLiteTransaction = Parameters<Parameters<SQLiteDatabase['withExclusiveTransactionAsync']>[0]>[0];
/** Accounts deleted while the app is open: a sync or a reading of Apple Health still on its way must not write them again. */
const erased = new Set<string>();
/** `owner` when what is written may arrive after that account was deleted. */
export function transaction(work: (tx: SQLiteTransaction) => Promise<void>, owner?: string) {
  const result = writer.then(async () => {
    if (owner && erased.has(owner)) throw new Error('account_deleted');
    await (await db()).withExclusiveTransactionAsync(work);
  });
  writer = result.catch(() => undefined);
  return result;
}
export async function listActivities(owner: string): Promise<Activity[]> {
  const rows = await (await db()).getAllAsync<{ body: string }>('SELECT body FROM activities WHERE owner = ? ORDER BY updated_at DESC', owner);
  return rows.map(row => JSON.parse(row.body) as Activity).filter(a => !a.deletedAt).sort((a, b) => b.startedAt - a.startedAt);
}
export async function getActivity(id: string, owner: string): Promise<Activity | null> {
  const row = await (await db()).getFirstAsync<{ body: string }>('SELECT body FROM activities WHERE id = ? AND owner = ?', id, owner);
  return row ? JSON.parse(row.body) as Activity : null;
}
export async function pointsFor(id: string, owner: string, after = -1): Promise<TrackPoint[]> {
  const rows = await (await db()).getAllAsync<{ body: string }>('SELECT p.body FROM activity_points p JOIN activities a ON a.id=p.activity_id WHERE p.activity_id = ? AND a.owner = ? AND p.timestamp > ? ORDER BY p.timestamp', id, owner, after);
  return rows.map(r => JSON.parse(r.body) as TrackPoint);
}
/** The track plus what was recorded since its last point; the same array when there is nothing new. Points are only ever added in time order. */
export async function extendTrack(id: string, owner: string, track: TrackPoint[]) {
  const added = await pointsFor(id, owner, track.at(-1)?.timestamp);
  return added.length ? [...track, ...added] : track;
}
export async function activeActivity(owner?: string): Promise<Activity | null> {
  const row = await (await db()).getFirstAsync<{ body: string }>("SELECT body FROM activities WHERE status IN ('recording','paused')" + (owner ? " AND owner=?" : "") + " ORDER BY CASE WHEN status='recording' THEN 0 ELSE 1 END,updated_at DESC LIMIT 1", ...(owner ? [owner] : []));
  return row ? JSON.parse(row.body) as Activity : null;
}
export async function insertActivity(a: Activity, points: TrackPoint[] = []) {
  await transaction(async tx => {
    const active = await tx.getFirstAsync("SELECT id FROM activities WHERE status='recording' OR (status='paused' AND owner=?) LIMIT 1", a.owner);
    if (active && a.status !== 'completed') throw new Error(txt.busy);
    await tx.runAsync('INSERT INTO activities(id, owner, status, updated_at, body) VALUES (?,?,?,?,?)', a.id, a.owner, a.status, a.updatedAt, JSON.stringify(a));
    for (const p of points) await tx.runAsync('INSERT OR IGNORE INTO activity_points VALUES (?,?,?)', a.id, p.timestamp, JSON.stringify(p));
  });
  notify('activities');
}
export async function updateActivity(id: string, owner: string, change: (a: Activity) => Activity) {
  let updated: Activity | null = null;
  await transaction(async tx => {
    const row = await tx.getFirstAsync<{ body: string }>('SELECT body FROM activities WHERE id=? AND owner=?', id, owner);
    if (!row) throw new Error(txt.notFound);
    const before = JSON.parse(row.body) as Activity;
    let next = change(before);
    if (next.id !== id || next.owner !== owner) throw new Error(txt.invalid);
    // An edit is always newer than the version it was made on, even if another phone with a fast clock wrote that one.
    if (next.updatedAt <= before.updatedAt) next = { ...next, updatedAt: before.updatedAt + 1 };
    await tx.runAsync('UPDATE activities SET body=?, status=?, updated_at=?, dirty=1 WHERE id=? AND owner=?', JSON.stringify(next), next.status, next.updatedAt, id, owner);
    updated = next;
  });
  notify('activities');
  return updated!;
}
export async function ingestLocations(fixes: Fix[]) {
  const recorded: { activity?: Activity } = {};
  await transaction(async tx => {
    const row = await tx.getFirstAsync<{ body: string }>("SELECT body FROM activities WHERE status='recording' ORDER BY updated_at DESC LIMIT 1");
    if (!row) return;
    let a = JSON.parse(row.body) as Activity;
    for (const fix of [...fixes].sort((x, y) => x.timestamp - y.timestamp)) {
      const next = appendFix(a, fix);
      if (!next) continue;
      await tx.runAsync('INSERT OR IGNORE INTO activity_points VALUES (?,?,?)', a.id, next.point.timestamp, JSON.stringify(next.point));
      a = next.activity; recorded.activity = a;
    }
    if (recorded.activity) await tx.runAsync('UPDATE activities SET body=?, status=?, updated_at=?, dirty=1 WHERE id=?', JSON.stringify(a), a.status, a.updatedAt, a.id);
  });
  if (recorded.activity) notify('recording', recorded.activity);
}
export type Settings = { goal: number | null; weight: number | null; goalTimeH: number | null; goalEnergyKcal: number | null; updated_at: number; dirty: number };
export async function getSettings(owner: string): Promise<Settings> {
  const connection = await db();
  const base = await connection.getFirstAsync<{ goal: number | null; weight: number | null; updated_at: number; dirty: number }>('SELECT goal, weight, updated_at, dirty FROM activity_settings WHERE owner=?', owner) ?? { goal: null, weight: null, updated_at: 0, dirty: 0 };
  const extra = await connection.getFirstAsync<{ time_h: number | null; energy_kcal: number | null }>('SELECT time_h, energy_kcal FROM activity_goals WHERE owner=?', owner);
  return { ...base, goalTimeH: extra?.time_h ?? null, goalEnergyKcal: extra?.energy_kcal ?? null };
}
export async function saveSettings(owner: string, goal: number | null, weight: number | null, goalTimeH: number | null = null, goalEnergyKcal: number | null = null) {
  if (goal !== null && (!Number.isFinite(goal) || goal < 1 || goal > 10000)) throw new Error(txt.badGoal);
  if (weight !== null && (!Number.isFinite(weight) || weight < 20 || weight > 400)) throw new Error(txt.badWeight);
  if (goalTimeH !== null && (!Number.isFinite(goalTimeH) || goalTimeH < 0.5 || goalTimeH > 744)) throw new Error(txt.badTime);
  if (goalEnergyKcal !== null && (!Number.isFinite(goalEnergyKcal) || goalEnergyKcal < 50 || goalEnergyKcal > 500000)) throw new Error(txt.badEnergy);
  await transaction(async tx => { await tx.runAsync('INSERT INTO activity_settings VALUES (?,?,?,?,1) ON CONFLICT(owner) DO UPDATE SET goal=excluded.goal, weight=excluded.weight, updated_at=excluded.updated_at, dirty=1', owner, goal, weight, Date.now()); await tx.runAsync('INSERT INTO activity_goals VALUES (?,?,?) ON CONFLICT(owner) DO UPDATE SET time_h=excluded.time_h, energy_kcal=excluded.energy_kcal', owner, goalTimeH, goalEnergyKcal); });
  notify('activities');
}

/** SQLite only marks what is deleted as free space, still readable in the file: this writes the file again without it. */
export async function eraseDeleted() {
  try { await (await db()).execAsync('VACUUM; PRAGMA wal_checkpoint(TRUNCATE);'); } catch { /* Already gone for the app, and the space is written over with time. */ }
}

export async function clearActivityAccountData(owner: string) {
  await transaction(async tx => {
    erased.add(owner);
    await tx.runAsync('DELETE FROM activity_points WHERE activity_id IN (SELECT id FROM activities WHERE owner=?)', owner);
    await tx.runAsync('DELETE FROM activities WHERE owner=?', owner);
    await tx.runAsync('DELETE FROM wellness_documents WHERE owner=?', owner);
    await tx.runAsync('DELETE FROM activity_settings WHERE owner=?', owner);
    await tx.runAsync('DELETE FROM activity_goals WHERE owner=?', owner);
    await tx.runAsync('DELETE FROM sync_state WHERE owner=?', owner);
  });
  await eraseDeleted();
  notify('activities');
  notify('wellness');
}
