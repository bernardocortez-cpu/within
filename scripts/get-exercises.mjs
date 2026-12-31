// Downloads the exercises and their pictures from RepDB (https://repdb.co). They are free to use inside the app, but not to
// publish again, so they are not in this repository. Runs with `npm install`, and does nothing when they are already here.
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { inflateRawSync } from 'node:zlib';

const URL = 'https://github.com/RepDB/exercise-dataset/releases/download/free-701-2026-11/repdb-free.zip';
const SHA256 = '7991e4f168d90f422a3d63a09558a3dd72b650d915d381ac9b7b2f7f558504f1';

const root = join(import.meta.dirname, '..');
const catalog = join(root, 'src/features/strength/repdb-catalog.json');
const assets = join(root, 'src/features/strength/repdb-assets.ts');
const images = join(root, 'assets/strength/repdb/images');
const websiteImages = join(root, 'website/src/img');
const names = join(root, 'src/features/strength/repdb-names-pt.json');

const portuguese = existsSync(names) ? JSON.parse(readFileSync(names, 'utf8')) : {};
const version = createHash('sha256').update(SHA256 + JSON.stringify(portuguese)).digest('hex');
if (existsSync(assets) && existsSync(images) && versionHere() === version) process.exit();

console.log('Downloading the exercises from RepDB (30 MB)');
const zip = await download().catch(error => {
  console.error(`The exercises could not be downloaded: ${error.message}\nTry again with: npm run exercises`);
  process.exit(1);
});
const files = unzip(zip);
const read = name => files.get(name)?.() ?? fail(name);

const exercises = JSON.parse(read('free.json')).exercises.map(e => ({
  id: e.id, name_en: e.name_en, name_es: e.name_es, body_part: e.body_part, equipment: e.equipment ?? null, category: e.category,
  force_type: e.force_type, is_bodyweight: e.is_bodyweight, synonyms: e.synonyms ?? [], primary_muscles: e.primary_muscles ?? [],
  // RepDB has no names in Portuguese.
  name_pt: portuguese[e.id] ?? e.name_en,
}));

rmSync(images, { recursive: true, force: true });
mkdirSync(images, { recursive: true });
const lines = exercises.map(({ id }) => {
  if (!/^[a-z0-9-]+$/.test(id)) fail(id);
  const picture = files.has(`images/flat/${id}-start.webp`) ? `${id}-start.webp` : `${id}-main.webp`;
  writeFileSync(join(images, picture), read(`images/flat/${picture}`));
  return `  "${id}": require("../../../assets/strength/repdb/images/${picture}"),`;
});
if (existsSync(dirname(websiteImages))) {
  for (const picture of ['deadlift-start.webp', 'deadlift-peak.webp']) writeFileSync(join(websiteImages, picture), read(`images/flat/${picture}`));
}
writeFileSync(assets, `import type { ImageSourcePropType } from "react-native";\n\n/** The picture of each RepDB exercise, by its id. Written by scripts/get-exercises.mjs. */\nexport const REPDB_IMAGES: Record<string, ImageSourcePropType> = {\n${lines.join('\n')}\n};\n`);
// Last: it says that everything else is here.
writeFileSync(catalog, JSON.stringify({
  version, name: 'RepDB Free Tier Exercise Dataset', license: 'RepDB Free Tier License v1.0',
  licenseUrl: 'https://github.com/RepDB/exercise-dataset/blob/main/LICENSE-DATA.md', attribution: 'Exercise data by RepDB (repdb.co)', exercises,
}));
console.log(`${exercises.length} exercises. Exercise data by RepDB (repdb.co)`);

/** Nothing, also when the last time stopped while it was being written. */
function versionHere() {
  try { return JSON.parse(readFileSync(catalog, 'utf8')).version; } catch { return null; }
}

async function download() {
  for (let tries = 1; ; tries++) {
    try {
      const answer = await fetch(URL, { signal: AbortSignal.timeout(180_000) });
      if (!answer.ok) throw new Error(`HTTP ${answer.status}`);
      const data = Buffer.from(await answer.arrayBuffer());
      if (createHash('sha256').update(data).digest('hex') !== SHA256) throw new Error('it is not the expected file');
      return data;
    } catch (error) { if (tries === 3) throw error; }
  }
}

/** The files of a ZIP, by name, each unpacked when asked for. The hash above already says that it is the right one. */
function unzip(data) {
  const end = data.lastIndexOf(Buffer.from('PK\x05\x06', 'latin1'));
  const found = new Map();
  for (let at = data.readUInt32LE(end + 16), left = data.readUInt16LE(end + 10); left > 0; left--) {
    const method = data.readUInt16LE(at + 10), size = data.readUInt32LE(at + 20), name = data.readUInt16LE(at + 28), start = data.readUInt32LE(at + 42);
    found.set(data.toString('utf8', at + 46, at + 46 + name), () => {
      const from = start + 30 + data.readUInt16LE(start + 26) + data.readUInt16LE(start + 28), packed = data.subarray(from, from + size);
      return method === 0 ? packed : inflateRawSync(packed);
    });
    at += 46 + name + data.readUInt16LE(at + 30) + data.readUInt16LE(at + 32);
  }
  return found;
}
function fail(what) { throw new Error(`Not in the files of RepDB: ${what}`); }
