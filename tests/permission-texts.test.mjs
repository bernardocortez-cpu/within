import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const read = path => JSON.parse(readFileSync(new URL(`../${path}`, import.meta.url), 'utf8'));
const { expo } = read('app.json');

test('every language of the app has its own permission texts, or the iPhone shows them in English', () => {
  const plugin = expo.plugins.find(item => item[0] === 'expo-localization');
  assert.deepEqual(Object.keys(expo.locales).sort(), [...plugin[1].supportedLocales].sort());
  const keys = Object.keys(read(expo.locales.en).ios).sort();
  for (const path of Object.values(expo.locales)) {
    const texts = read(path).ios;
    assert.deepEqual(Object.keys(texts).sort(), keys, path);
    assert.ok(Object.values(texts).every(text => text.trim()), path);
  }
});
