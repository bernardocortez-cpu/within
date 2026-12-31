import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { registerHooks } from 'node:module';

const crypto = `data:text/javascript,import { createHash } from 'node:crypto';
export const CryptoDigestAlgorithm = { SHA256: 'sha256' };
export const digestStringAsync = async (algorithm, value) => createHash(algorithm).update(value).digest('hex');`;
registerHooks({ resolve: (specifier, context, next) => specifier === 'expo-crypto' ? { url: crypto, shortCircuit: true } : next(specifier, context) });

const { stableId } = await import('../src/lib/stable-id.ts');

test('the id of a record stays the one already stored on phones and on the account', async () => {
  const hex = createHash('sha256').update('cycle-settings:ana').digest('hex');
  const expected = [hex.slice(0, 8), hex.slice(8, 12), hex.slice(12, 16), hex.slice(16, 20), hex.slice(20, 32)].join('-');
  assert.equal(await stableId('cycle-settings:ana'), expected);
  assert.equal(await stableId('cycle-settings:ana'), expected);
  assert.notEqual(await stableId('cycle-settings:rui'), expected);
});
