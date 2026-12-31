import { test } from 'node:test';
import assert from 'node:assert/strict';
import { normalizeProfileName, profileInitials, profileName } from '../src/features/profile/model.ts';
test('profile names accept Portuguese names and normalize spacing without using the email as identity', () => {
  assert.equal(normalizeProfileName('  João   Gonçalves  '), 'João Gonçalves');
  assert.equal(profileInitials('João Gonçalves'), 'JG');
  assert.equal(profileName({ full_name: '  Joana  ', name: 'OAuth name' }), 'Joana');
  assert.equal(profileName({ full_name: { unexpected: true }, name: 'Ana' }), 'Ana');
  assert.equal(profileName({ email: 'private@example.com' }), '');
  assert.equal(profileInitials(''), '');
});
test('profile input rejects blank, control characters and excessively long names', () => {
  for (const value of ['', '  ', 'Ana\nMaria', 'Ana\tMaria', 'a'.repeat(81)]) assert.throws(() => normalizeProfileName(value));
  assert.equal(normalizeProfileName('á'.repeat(80)).length, 80);
});
