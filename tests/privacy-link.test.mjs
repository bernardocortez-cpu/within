import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { PRIVACY_POLICY_URL } from '../src/constants/legal.ts';

const source = name => readFileSync(new URL(`../src/components/${name}.tsx`, import.meta.url), 'utf8');

test('sign-in and sign-up link to the published privacy policy; the welcome screen does not', () => {
  assert.match(PRIVACY_POLICY_URL, /^https:\/\/bewithin\.eu\/((pt|es|fr|de|it)\/)?privacy\/$/);
  assert.doesNotMatch(source('login-screen'), /PrivacyLink/);
  assert.match(source('auth-screen'), /<PrivacyLink /);
  assert.match(source('privacy-link'), /PRIVACY_POLICY_URL/);
});
