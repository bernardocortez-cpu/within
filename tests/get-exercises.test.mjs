import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { copyFileSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

test('a catalog cut half way is downloaded again, and does not stop every install after it', t => {
  const root = mkdtempSync(join(tmpdir(), 'within-exercises-')), strength = join(root, 'src/features/strength');
  t.after(() => rmSync(root, { recursive: true, force: true }));
  for (const folder of [join(root, 'scripts'), strength, join(root, 'assets/strength/repdb/images')]) mkdirSync(folder, { recursive: true });
  copyFileSync(new URL('../scripts/get-exercises.mjs', import.meta.url), join(root, 'scripts/get-exercises.mjs'));
  writeFileSync(join(strength, 'repdb-assets.ts'), ''); writeFileSync(join(strength, 'repdb-catalog.json'), '{"version":"ab');
  // Without a network, so that nothing is really downloaded.
  const offline = 'data:text/javascript,globalThis.fetch=async()=>{throw new Error("no network")}';
  const { stderr } = spawnSync(process.execPath, ['--import', offline, join(root, 'scripts/get-exercises.mjs')], { encoding: 'utf8' });
  assert.match(stderr, /could not be downloaded: no network/);
});
