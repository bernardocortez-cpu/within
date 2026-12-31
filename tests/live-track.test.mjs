// The live route on the recording screen: the real store on an in-memory SQLite, fed with GPS fixes.
import test from 'node:test';
import assert from 'node:assert/strict';
import { registerHooks } from 'node:module';
import { DatabaseSync } from 'node:sqlite';

let rowsRead = 0;
const sqlite = new DatabaseSync(':memory:');
const connection = {
  execAsync: async sql => sqlite.exec(sql),
  getAllAsync: async (sql, ...args) => { const rows = sqlite.prepare(sql).all(...args); rowsRead += rows.length; return rows; },
  getFirstAsync: async (sql, ...args) => sqlite.prepare(sql).get(...args) ?? null,
  runAsync: async (sql, ...args) => sqlite.prepare(sql).run(...args),
  withExclusiveTransactionAsync: async work => { sqlite.exec('BEGIN'); try { await work(connection); sqlite.exec('COMMIT'); } catch (error) { sqlite.exec('ROLLBACK'); throw error; } },
};
globalThis.__liveTrackDb = connection;

const stub = code => ({ url: `data:text/javascript,${encodeURIComponent(code)}`, shortCircuit: true });
const stubs = {
  'react-native': `export const Platform = { OS: 'ios' };`,
  expo: `export const requireNativeModule=()=>({excludeAsync:async()=>0});`,
  'expo-sqlite': `export const openDatabaseAsync = async () => globalThis.__liveTrackDb;`,
  './backup': `export const excludeFromBackup = async () => {};`,
};
registerHooks({ resolve: (specifier, context, next) => stubs[specifier] ? stub(stubs[specifier]) : next(specifier, context) });

const { extendTrack, ingestLocations, insertActivity, pointsFor } = await import('../src/features/activity/store.ts');
const { newActivity } = await import('../src/features/activity/model.ts');
const { currentSpeed } = await import('../src/features/activity/laps.ts');

const start = Date.now() - 60000;
// About 8 m every 3 s, a gentle run.
const fix = i => ({ latitude: 38.7 + i * 0.000072, longitude: -9.14, altitude: null, accuracy: 5, altitudeAccuracy: null, speed: 2.7, timestamp: start + i * 3000 });

test('the live track grows with each GPS fix and reads only the new points', async () => {
  await insertActivity(newActivity('run-1', 'me', 'run', start));
  await ingestLocations([fix(0)]);
  let track = await extendTrack('run-1', 'me', []);
  assert.equal(track.length, 1);

  for (let i = 1; i <= 10; i++) {
    await ingestLocations([fix(i)]);
    rowsRead = 0;
    track = await extendTrack('run-1', 'me', track);
    assert.equal(rowsRead, 1);
    assert.equal(track.length, i + 1);
    assert.equal(track.at(-1).timestamp, fix(i).timestamp);
  }
  assert.ok(currentSpeed(track, fix(10).timestamp + 1000) > 8, 'current pace is available while moving');

  // A batch delivered at once, as after a spell in the background.
  await ingestLocations([fix(11), fix(12), fix(13)]);
  rowsRead = 0;
  track = await extendTrack('run-1', 'me', track);
  assert.equal(rowsRead, 3);
  assert.deepEqual(track, await pointsFor('run-1', 'me'));
});

test('nothing new keeps the same array, and another account reads nothing', async () => {
  const track = await extendTrack('run-1', 'me', []);
  assert.equal(await extendTrack('run-1', 'me', track), track);
  assert.deepEqual(await extendTrack('run-1', 'someone-else', []), []);
});
