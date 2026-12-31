import test from 'node:test';
import assert from 'node:assert/strict';
import { DatabaseSync } from 'node:sqlite';

const { applySchema, SCHEMA_VERSION } = await import('../src/features/activity/schema.ts');

const open = () => {
  const sqlite = new DatabaseSync(':memory:');
  return { sqlite, execAsync: async sql => sqlite.exec(sql), getFirstAsync: async sql => sqlite.prepare(sql).get() ?? null };
};
const version = db => db.sqlite.prepare('PRAGMA user_version').get().user_version;
const rows = (db, table) => db.sqlite.prepare(`SELECT * FROM ${table}`).all().map(row => ({ ...row }));

// The database as the first build with activities left it: no later tables or indexes, and no version written.
const FIRST = `
  CREATE TABLE activities(id TEXT PRIMARY KEY, owner TEXT NOT NULL, status TEXT NOT NULL, updated_at INTEGER NOT NULL, dirty INTEGER NOT NULL DEFAULT 1, body TEXT NOT NULL);
  CREATE TABLE activity_points(activity_id TEXT NOT NULL REFERENCES activities(id) ON DELETE CASCADE, timestamp INTEGER NOT NULL, body TEXT NOT NULL, PRIMARY KEY(activity_id,timestamp));
  CREATE TABLE wellness_documents(id TEXT PRIMARY KEY, owner TEXT NOT NULL, kind TEXT NOT NULL, updated_at INTEGER NOT NULL, dirty INTEGER NOT NULL DEFAULT 1, body TEXT NOT NULL);
  CREATE TABLE activity_settings(owner TEXT PRIMARY KEY, goal REAL, weight REAL, updated_at INTEGER NOT NULL, dirty INTEGER NOT NULL DEFAULT 1);
  INSERT INTO activities VALUES ('a','ana','completed',1,1,'{"id":"a"}');
  INSERT INTO activity_points VALUES ('a',1,'{}');
  INSERT INTO wellness_documents VALUES ('w','ana','water',1,1,'{"id":"w"}');
  INSERT INTO activity_settings VALUES ('ana',20,60,1,1);
`;

test('a database from before versions keeps every row and gains what is new', async () => {
  const db = open();
  db.sqlite.exec(FIRST);
  const tables = ['activities', 'activity_points', 'wellness_documents', 'activity_settings'];
  const before = tables.map(table => rows(db, table));
  await applySchema(db);
  await applySchema(db);
  assert.deepEqual(tables.map(table => rows(db, table)), before);
  assert.deepEqual(rows(db, 'activity_goals'), []);
  assert.deepEqual(rows(db, 'sync_state'), []);
  assert.equal(version(db), SCHEMA_VERSION);
});

test('a new database starts at the current version', async () => {
  const db = open();
  await applySchema(db);
  assert.equal(version(db), SCHEMA_VERSION);
});

test('the version of a newer build is not lowered', async () => {
  const db = open();
  db.sqlite.exec('PRAGMA user_version = 7');
  await applySchema(db);
  assert.equal(version(db), 7);
});
