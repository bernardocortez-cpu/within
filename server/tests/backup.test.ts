// The scripts of the backup, with stand-ins for the Supabase tools and Docker that write down what they were asked.
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { chmodSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { A, here } from './stack.ts';

const DATA = (photos: string[]) => `COPY "auth"."users" FROM stdin;\n${A}\n\\.\nCOPY "storage"."objects" FROM stdin;\n${photos.map(name => `x\thorus-profile-photos\t${name}\n`).join('')}\\.\nRESET ALL;\n`;

function computer(t: { after(work: () => void): void }) {
  const root = mkdtempSync(join(tmpdir(), 'within-backup-')), tools = join(root, 'tools'), file = (name: string) => join(root, name);
  t.after(() => rmSync(root, { recursive: true, force: true }));
  mkdirSync(tools); mkdirSync(join(root, 'supabase/.temp'), { recursive: true });
  const program = (name: string, text: string) => { writeFileSync(join(tools, name), `#!/bin/bash\n${text}`); chmodSync(join(tools, name), 0o755); };
  program('npx', `echo "$*" >> "${file('asked')}"
case "$*" in
  *"db dump"*) cat "${file('data')}" ;;
  *"ss:///horus-profile-photos "*) mkdir -p "\${@: -1}/${A}" && echo photo > "\${@: -1}/${A}/avatar-1.png" ;;
  *"storage cp"*) [ ! -e "${file('broken')}" ] ;;
esac`);
  program('docker', `text=$(cat); case "$text" in *COPY*) echo "$text" >> "${file('stored')}" ;; *auth.users*) [ -e "${file('stored')}" ] && echo 1 || echo 0 ;; *) echo 1 ;; esac`);
  const run = (script: string, folder: string, more: string[] = [], env: Record<string, string> = {}) => {
    writeFileSync(file('asked'), '');
    const { status, stderr } = spawnSync('bash', [here(`../scripts/${script}.sh`), join(root, folder), ...more], { cwd: root, encoding: 'utf8',
      env: { PATH: `${tools}:${process.env.PATH}`, BACKUP_PASSWORD: 'p', DATABASE_URL: 'postgres://postgres.newproject:x@pooler.test:5432/postgres', ...env } });
    return { ok: status === 0, stderr, asked: readFileSync(file('asked'), 'utf8') };
  };
  return { file, run, data: (photos: string[]) => writeFileSync(file('data'), DATA(photos)), link: (ref: string) => writeFileSync(file('supabase/.temp/project-ref'), ref) };
}

test('a copy of a project where nobody has a photo, and a later one that fails does not touch it', t => {
  const { run, data, file } = computer(t);
  data([]);
  assert.equal(run('backup', 'one copy').stderr, '');
  const before = readFileSync(file('one copy/SHA256SUMS'), 'utf8'), records = readFileSync(file('one copy/data.sql.enc'));
  writeFileSync(file('data'), 'half');
  assert.equal(run('backup', 'one copy').ok, false);
  assert.equal(readFileSync(file('one copy/SHA256SUMS'), 'utf8'), before);
  assert.deepEqual(readFileSync(file('one copy/data.sql.enc')), records);
  assert.equal(run('backup', 'another').ok, false);
  assert.equal(existsSync(file('another/SHA256SUMS')), false, 'one that is not whole cannot be restored');
});

test('photos only go to the project that gets the records, and can be sent again', t => {
  const { run, data, link, file } = computer(t);
  data([`${A}/avatar-1.png`]);
  assert.equal(run('backup', 'copy', ['--remote']).ok, true);
  link('oldproject');
  for (const more of [['--remote'], [], ['--remot']]) {
    const { ok, asked } = run('restore', 'copy', more);
    assert.deepEqual([ok, asked, existsSync(file('stored'))], [false, '', false], more.join());
  }
  link('newproject');
  assert.equal(run('restore', 'copy', ['--remote'], { BACKUP_PASSWORD: 'wrong' }).ok, false);
  assert.equal(existsSync(file('stored')) && readFileSync(file('stored'), 'utf8').includes('commit;'), false);
  rmSync(file('stored'), { force: true });
  writeFileSync(file('broken'), '');
  assert.match(run('restore', 'copy', ['--remote']).stderr, /ONLY_PHOTOS/);
  rmSync(file('broken'));
  assert.equal(run('restore', 'copy', ['--remote']).ok, false, 'the records are not stored twice');
  const again = run('restore', 'copy', ['--remote'], { ONLY_PHOTOS: '1' });
  assert.deepEqual([again.ok, again.asked.includes(A)], [true, true]);
  assert.equal(readFileSync(file('stored'), 'utf8').split('begin;').length, 2);
});
