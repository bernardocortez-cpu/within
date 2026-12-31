import type { SQLiteDatabase } from 'expo-sqlite';

/**
 * The version of the local database, kept in `PRAGMA user_version`. Version 1 is everything below, which only ever added
 * tables and indexes, so a database from before versions were written (0) reaches it by running it again.
 * A change to an existing table goes in a step of its own, run when the stored version is lower, with a higher number.
 */
export const SCHEMA_VERSION = 1;

const SCHEMA = `PRAGMA journal_mode = WAL; PRAGMA foreign_keys = ON;
  CREATE TABLE IF NOT EXISTS activities(id TEXT PRIMARY KEY, owner TEXT NOT NULL, status TEXT NOT NULL, updated_at INTEGER NOT NULL, dirty INTEGER NOT NULL DEFAULT 1, body TEXT NOT NULL);
  CREATE INDEX IF NOT EXISTS activity_owner ON activities(owner, updated_at DESC);
  CREATE TABLE IF NOT EXISTS activity_points(activity_id TEXT NOT NULL REFERENCES activities(id) ON DELETE CASCADE, timestamp INTEGER NOT NULL, body TEXT NOT NULL, PRIMARY KEY(activity_id,timestamp));
  CREATE TABLE IF NOT EXISTS wellness_documents(id TEXT PRIMARY KEY, owner TEXT NOT NULL, kind TEXT NOT NULL, updated_at INTEGER NOT NULL, dirty INTEGER NOT NULL DEFAULT 1, body TEXT NOT NULL);
  CREATE INDEX IF NOT EXISTS wellness_owner ON wellness_documents(owner,kind,updated_at DESC);
  CREATE TABLE IF NOT EXISTS activity_settings(owner TEXT PRIMARY KEY, goal REAL, weight REAL, updated_at INTEGER NOT NULL, dirty INTEGER NOT NULL DEFAULT 1);
  CREATE TABLE IF NOT EXISTS activity_goals(owner TEXT PRIMARY KEY, time_h REAL, energy_kcal REAL);
  CREATE TABLE IF NOT EXISTS sync_state(owner TEXT NOT NULL, name TEXT NOT NULL, value TEXT NOT NULL, PRIMARY KEY(owner,name));
  CREATE INDEX IF NOT EXISTS activity_status ON activities(status, updated_at DESC);
  CREATE INDEX IF NOT EXISTS activity_pending ON activities(owner) WHERE dirty=1;
  CREATE INDEX IF NOT EXISTS wellness_pending ON wellness_documents(owner) WHERE dirty=1;
`;

export async function applySchema(connection: Pick<SQLiteDatabase, 'execAsync' | 'getFirstAsync'>) {
  const stored = (await connection.getFirstAsync<{ user_version: number }>('PRAGMA user_version'))?.user_version ?? 0;
  await connection.execAsync(SCHEMA);
  // Never lowered: a newer build may have been installed before this one.
  if (stored < SCHEMA_VERSION) await connection.execAsync(`PRAGMA user_version = ${SCHEMA_VERSION}`);
}
