import { registerHooks } from 'node:module';
import { test } from 'node:test';
import assert from 'node:assert/strict';

globalThis.backupTest = { module: null, calls: [] };
const stubs = {
  expo: `export const requireNativeModule=()=>globalThis.backupTest.module;`,
};
registerHooks({
  resolve(specifier, context, next) {
    if (specifier in stubs) return { url: `test-stub:${specifier}`, shortCircuit: true };
    return next(specifier, context);
  },
  load(url, context, next) {
    if (url.startsWith('test-stub:')) return { format: 'module', source: stubs[url.slice(10)], shortCircuit: true };
    return next(url, context);
  },
});
const { excludeFromBackup } = await import('../src/features/activity/backup.ts');
const state = globalThis.backupTest;
const working = () => ({ excludeAsync: async (paths) => { state.calls.push(paths); return paths.length; } });

test('flags the database and its WAL files', async () => {
  Object.assign(state, { module: working(), calls: [] });
  await excludeFromBackup('/var/x/Documents/SQLite/h.db');
  assert.deepEqual(state.calls, [['/var/x/Documents/SQLite/h.db', '/var/x/Documents/SQLite/h.db-wal', '/var/x/Documents/SQLite/h.db-shm']]);
});

test('does nothing without a path', async () => {
  Object.assign(state, { module: working(), calls: [] });
  await excludeFromBackup(undefined);
  assert.deepEqual(state.calls, []);
});

test('a native failure never breaks opening the database', async (t) => {
  const warn = t.mock.method(console, 'warn', () => {});
  Object.assign(state, { module: { excludeAsync: async () => { throw new Error('denied'); } } });
  await excludeFromBackup('/var/h.db');
  assert.equal(warn.mock.callCount(), 1);
});
