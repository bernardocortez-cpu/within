import { test } from 'node:test';
import assert from 'node:assert/strict';
import { strings } from '../src/i18n/index.ts';
import { userMessage, OFFLINE_MESSAGE } from '../src/lib/user-message.ts';

const fallback = 'Não foi possível concluir. Tenta novamente.';

test('messages written for the person pass through', () => {
  const texts = Object.fromEntries(['pt', 'en', 'es', 'fr', 'de', 'it'].map(name => [name, { range: 'A idade tem de estar entre 14 e 100 anos.' }]));
  strings(texts);
  assert.equal(userMessage(new Error('A idade tem de estar entre 14 e 100 anos.'), fallback), 'A idade tem de estar entre 14 e 100 anos.');
  assert.equal(userMessage(new Error('Escolhe um ficheiro mais pequeno.'), fallback), 'Escolhe um ficheiro mais pequeno.');
});

test('technical or English errors never reach the screen', () => {
  for (const raw of [
    'TypeError: undefined is not an object (evaluating x.y)',
    'JWT expired',
    'Invalid login credentials',
    'SQLITE_CONSTRAINT: UNIQUE constraint failed',
    "Call to function 'WithinBackup.excludeAsync' has been rejected.",
    'Request failed with status 500',
    'https://example.com/x failed',
    'x'.repeat(300),
  ]) assert.equal(userMessage(new Error(raw), fallback), fallback, raw);
});

test('connectivity problems get the offline message', () => {
  for (const raw of ['Network request failed', 'Failed to fetch', 'The request timed out', 'Unable to resolve host "x"'])
    assert.equal(userMessage(new Error(raw), fallback), OFFLINE_MESSAGE, raw);
});

test('non-errors and empty messages use the fallback', () => {
  for (const value of [undefined, null, 42, {}, new Error('')]) assert.equal(userMessage(value, fallback), fallback);
});
