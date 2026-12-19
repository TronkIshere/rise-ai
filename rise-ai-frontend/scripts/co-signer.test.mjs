import assert from 'node:assert/strict';
import test from 'node:test';
import { signatureState, publicSigner, needsReview, validInstant } from '../src/lib/co-signer.ts';

const signed = '2026-12-18T09:40:00+07:00';
for (const [chainStatus, coSignedAt, expected] of [
  ['AWAITING_CO_SIGN', null, 'waiting'],
  ['AWAITING_CO_SIGN', signed, 'conflict'],
  ['AWAITING_CO_SIGN', '', 'conflict'],
  ['RESERVED_ON_CHAIN', undefined, null],
  ['RESERVED_ON_CHAIN', signed, 'signed'],
  ['QUEUING', signed, 'signed'],
  ['QUEUING', null, 'unknown'],
  ['IN_OBJECTION_WINDOW', signed, 'signed'],
  ['HELD_BY_GUARDIAN', signed, 'signed'],
  ['BLOCKED_BY_DISPUTE', signed, 'signed'],
  ['RELEASED_ON_CHAIN', signed, 'signed'],
  ['RELEASED_ON_CHAIN', '2026-02-29T00:00:00Z', 'unknown'],
  ['FAILED', signed, null],
  ['CANCELLED_ON_CHAIN', signed, null],
  ['UNRECOGNIZED', signed, null],
]) {
  test(`U10 ${chainStatus} with ${JSON.stringify(coSignedAt)} yields ${expected}`, () => {
    assert.equal(signatureState({ chainStatus, coSignedAt }), expected);
  });
}

test('U10 requires a valid calendar date and timezone', () => {
  for (const value of [
    null,
    'invalid',
    '2026-04-31T09:00:00Z',
    '2026-12-18T12:00:00',
    '2026-13-01T00:00:00Z',
  ]) {
    assert.equal(validInstant(value), false);
  }
  assert.ok(validInstant('2024-02-29T10:15:30.123456Z'));
});

test('U10 shows only shortened non-zero public addresses', () => {
  for (const value of [undefined, null, '0x' + '0'.repeat(40), '0x123', '0x' + 'z'.repeat(40)]) {
    assert.equal(publicSigner(value), null);
  }
  assert.equal(publicSigner('0x' + 'A'.repeat(34) + '123456'), '0xAAAAAAAA…123456');
});

test('U10 separates pending consent from admin review', () => {
  const statuses = ['AWAITING_CO_SIGN', 'HELD_BY_GUARDIAN', 'BLOCKED_BY_DISPUTE', 'FAILED', 'QUEUING'];
  assert.deepEqual(statuses.filter(needsReview), statuses.slice(1, 4));
});
