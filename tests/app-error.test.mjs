import test from 'node:test';
import assert from 'node:assert/strict';

const { appMessage } = await import('../src/lib/app-error.ts');
const { takeEvents } = await import('../src/features/diagnostics/note.ts');
const coded = (message, code) => Object.assign(new Error(message), { code });

test('the app’s own messages reach the screen as written', () => {
  takeEvents();
  assert.equal(appMessage(new Error('Este registo foi eliminado.'), 'Falhou.'), 'Este registo foi eliminado.');
  assert.deepEqual(takeEvents(), []);
});

test('technical errors show the fallback and note only a code', () => {
  takeEvents();
  const sqlite = coded("Call to function 'NativeStatement.runAsync' has been rejected. → Caused by: Error code 5: database is locked", 'ERR_INTERNAL_SQLITE_ERROR');
  assert.equal(appMessage(sqlite, 'Falhou.'), 'Falhou.');
  assert.equal(appMessage(new TypeError("Cannot read property 'data' of undefined"), 'Falhou.'), 'Falhou.');
  assert.equal(appMessage(coded('row for ana@example.com', 'ERR_X'), 'Falhou.'), 'Falhou.');
  assert.deepEqual(takeEvents().map(e => [e.event, e.detail]), [['screen_error', 'sqlite 5'], ['screen_error', 'TypeError'], ['screen_error', 'ERR_X']]);
});

test('anything that is not an error shows the fallback', () => {
  assert.equal(appMessage('boom', 'Falhou.'), 'Falhou.');
  assert.equal(appMessage(undefined, 'Falhou.'), 'Falhou.');
});
