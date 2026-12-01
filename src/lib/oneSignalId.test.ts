import assert from 'node:assert/strict';
import test from 'node:test';
import { resolveOneSignalAppId } from './oneSignalId.ts';

test('a missing App ID stays off', () => {
  assert.equal(resolveOneSignalAppId(undefined, undefined), null);
  assert.equal(resolveOneSignalAppId('', '  '), null);
  assert.equal(resolveOneSignalAppId(null, null), null);
});

test('PENDING is a placeholder, not an App ID', () => {
  assert.equal(resolveOneSignalAppId('PENDING', 'real-id'), null);
  assert.equal(resolveOneSignalAppId(' pending ', null), null);
  assert.equal(resolveOneSignalAppId(undefined, 'PENDING'), null);
});

test('the env App ID wins over config extra', () => {
  assert.equal(resolveOneSignalAppId('env-id', 'extra-id'), 'env-id');
  assert.equal(resolveOneSignalAppId(undefined, ' extra-id '), 'extra-id');
  assert.equal(resolveOneSignalAppId('', 'extra-id'), 'extra-id');
});
