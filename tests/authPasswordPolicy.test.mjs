import assert from 'node:assert/strict';
import test from 'node:test';
import { isValidNewPassword } from '../src/features/auth/passwordPolicy.ts';

test('new passwords use Unicode characters and the bcrypt UTF-8 byte limit', () => {
  assert.equal(isValidNewPassword('😀'.repeat(14)), false);
  assert.equal(isValidNewPassword('😀'.repeat(15)), true);
  assert.equal(isValidNewPassword('界'.repeat(24)), true);
  assert.equal(isValidNewPassword('界'.repeat(25)), false);
  assert.equal(isValidNewPassword(' '.repeat(15)), false);
  assert.equal(isValidNewPassword(' a passphrase  '), true);
});
