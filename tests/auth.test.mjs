import { test } from 'node:test';
import assert from 'node:assert/strict';
import { callbackCode } from '../src/features/auth/callback.ts';
import { authErrorMessage } from '../src/features/auth/errors.ts';
const expected = 'within://auth/callback';
test('PKCE callback accepts only one code at the expected destination', () => {
  assert.equal(callbackCode(`${expected}?code=one-time-code`, expected), 'one-time-code');
  for (const url of [
    'https://attacker.example/auth/callback?code=x',
    'within://other/callback?code=x',
    'within://auth/other?code=x',
    `${expected}?code=`, `${expected}?code=a&code=b`,
    `${expected}?code=a#access_token=secret`,
    `${expected}?code=a&error=access_denied`,
  ]) assert.throws(() => callbackCode(url, expected));
});
test('errors never echo server messages or credential material', () => {
  assert.equal(authErrorMessage({ code: 'invalid_credentials', message: 'secret' }), 'O email ou a palavra-passe não estão corretos.');
  assert.ok(!authErrorMessage({ message: 'access_token=secret' }).includes('secret'));
  assert.ok(authErrorMessage({ status: 429 }).includes('Aguarda'));
});
