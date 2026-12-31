import Constants from 'expo-constants';
import { supabase } from '../auth/client';
import { db, transaction } from '../activity/store';
import { backend } from '../backend';
import type { Changed, Table } from '../backend/types';

type Tx = Parameters<Parameters<typeof transaction>[0]>[0];
/** 'waiting' = a newer version arrived while this phone has an edit to send: it must be read again after sending. */
type Applied = 'changed' | 'same' | 'waiting';
type State = { at: string; version: string; fullAt: number };
export type PulledRow = Changed;

/** Rows are dated when their write starts, so one can appear a moment after a later one. */
const OVERLAP_MS = 60_000;
/** Everything is read again once a week and after an app update, which may understand records the one before did not. */
const FULL_EVERY_MS = 7 * 24 * 60 * 60_000;
const VERSION = String(Constants.expoConfig?.version ?? '');

/** Whether two copies of a document say the same. The database keeps the fields in an order of its own. */
export function sameDocument(a: unknown, b: unknown): boolean {
  if (typeof a !== 'object' || typeof b !== 'object' || !a || !b) return a === b;
  const one = Object.entries(a).filter(([, value]) => value !== undefined), two = Object.entries(b).filter(([, value]) => value !== undefined);
  return Array.isArray(a) === Array.isArray(b) && one.length === two.length && one.every(([key, value]) => key in b && sameDocument(value, (b as Record<string, unknown>)[key]));
}

/** The download failed. `code` is empty when there was no connection. */
export class PullError extends Error {
  code: string;
  constructor(code: string) { super(code); this.code = code; }
}

/**
 * Downloads what changed on the account since the last time, oldest change first, and remembers how far it got.
 * `apply` stores one row. Returns whether anything on the phone changed, or null if the account changed meanwhile.
 */
export async function pullChanges<Row extends PulledRow>(owner: string, table: Table, apply: (tx: Tx, row: Row) => Promise<Applied>, now = Date.now()): Promise<boolean | null> {
  if (!supabase) return false;
  const saved = await (await db()).getFirstAsync<{ value: string }>('SELECT value FROM sync_state WHERE owner=? AND name=?', owner, table);
  const last = saved ? JSON.parse(saved.value) as State : null;
  const full = !last || last.version !== VERSION || now - last.fullAt > FULL_EVERY_MS || last.fullAt > now;
  const since = full ? null : new Date(new Date(last.at).getTime() - OVERLAP_MS).toISOString();
  const fullAt = full ? now : last.fullAt;
  let after: PulledRow | null = null;
  const progress: { waitingFrom?: string; changed: boolean } = { changed: false };
  for (;;) {
    const { data, error, status } = await backend.changes(owner, table, { since, after });
    if (error) throw new PullError(status ? error.code || String(status) : '');
    if ((await supabase.auth.getSession()).data.session?.user.id !== owner) return null;
    const rows = (data?.rows ?? []) as Row[];
    if (!rows.length) return progress.changed;
    await transaction(async tx => {
      for (const row of rows) {
        const result = await apply(tx, row);
        if (result === 'changed') progress.changed = true;
        if (result === 'waiting') progress.waitingFrom ??= row.updated_at;
      }
      const at = progress.waitingFrom ?? rows[rows.length - 1].updated_at;
      // The rows of the overlap were already counted: only move forward, or back to one that is waiting.
      if (last && !full && !progress.waitingFrom && at <= last.at) return;
      const value = JSON.stringify({ at, version: VERSION, fullAt } satisfies State);
      await tx.runAsync('INSERT INTO sync_state VALUES (?,?,?) ON CONFLICT(owner,name) DO UPDATE SET value=excluded.value', owner, table, value);
    }, owner);
    if (!data?.more) return progress.changed;
    after = rows[rows.length - 1];
  }
}

/** While the app stays open: at once when something is waiting to be sent, otherwise every five minutes. */
const IDLE_MS = 5 * 60_000;
export async function syncIsDue(owner: string, what: 'activities' | 'wellness', lastSync: number) {
  if (Date.now() - lastSync >= IDLE_MS || Date.now() < lastSync) return true;
  const connection = await db();
  if (what === 'wellness') return Boolean(await connection.getFirstAsync('SELECT 1 FROM wellness_documents WHERE owner=? AND dirty=1 LIMIT 1', owner));
  return Boolean(await connection.getFirstAsync("SELECT 1 FROM activities WHERE owner=? AND dirty=1 AND status='completed' UNION ALL SELECT 1 FROM activity_settings WHERE owner=? AND dirty=1 LIMIT 1", owner, owner));
}
