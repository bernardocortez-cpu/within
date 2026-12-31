import { registerHooks } from 'node:module';
import { existsSync, mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { after, test } from 'node:test';
import assert from 'node:assert/strict';

const directory = mkdtempSync(join(tmpdir(), 'within-')), file = globalThis.eraseFile = join(directory, 'h.db');
after(() => rmSync(directory, { recursive: true, force: true }));
const stubs = {
  'react-native': `export const Platform={OS:'ios'};`,
  expo: `export const requireNativeModule=()=>({excludeAsync:async()=>0});`,
  'expo-crypto': `export {randomUUID} from 'node:crypto';`,
  'expo-sqlite': `import {DatabaseSync} from 'node:sqlite'; const c=new DatabaseSync(globalThis.eraseFile); const tx={async execAsync(s){c.exec(s)},async runAsync(s,...p){return c.prepare(s).run(...p)},async getFirstAsync(s,...p){return c.prepare(s).get(...p)??null},async getAllAsync(s,...p){return c.prepare(s).all(...p)},async withExclusiveTransactionAsync(w){c.exec('BEGIN IMMEDIATE');try{await w(tx);c.exec('COMMIT')}catch(e){c.exec('ROLLBACK');throw e}}};export async function openDatabaseAsync(){return tx;}`,
};
registerHooks({
  resolve: (specifier, context, next) => specifier in stubs ? { url: `test-stub:${specifier}`, shortCircuit: true } : next(specifier, context),
  load(url, context, next) {
    if (url.endsWith('/src/features/auth/client.ts')) return { format: 'module', source: 'export const supabase=null;', shortCircuit: true };
    if (url.startsWith('test-stub:')) return { format: 'module', source: stubs[url.slice(10)], shortCircuit: true };
    return next(url, context);
  },
});
const { saveDocument, listDocuments } = await import('../src/features/wellness/store.ts');
const { clearActivityAccountData } = await import('../src/features/activity/store.ts');
const readable = text => ['', '-wal'].some(end => existsSync(file + end) && readFileSync(file + end).includes(text));

test('after the account is deleted, nothing of it can be read in the files of the phone', async () => {
  const day = { date: '2026-12-30', flow: 'heavy', symptoms: [], note: 'palavra-secreta', source: 'manual' };
  await saveDocument('gone', 'cycle-day', day);
  await saveDocument('stays', 'cycle-day', { ...day, note: 'palavra-que-fica' });
  assert.ok(readable('palavra-secreta'));
  await clearActivityAccountData('gone');
  assert.equal(readable('palavra-secreta'), false);
  assert.ok(readable('palavra-que-fica'));
  assert.equal((await listDocuments('stays')).length, 1);
});

test('a reading that ends after the account was deleted does not write it on the phone again', async () => {
  await assert.rejects(saveDocument('gone', 'water', { date: '2026-12-30', amountMl: 200 }), /account_deleted/);
  assert.equal((await listDocuments('gone')).length, 0);
  await saveDocument('stays', 'water', { date: '2026-12-30', amountMl: 200 });
});
