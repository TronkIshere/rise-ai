import test from 'node:test';
import assert from 'node:assert/strict';
import { escrowMode, compareAddress, isAddress } from '../src/lib/escrow-status.ts';

const fuji = { onChain: true, available: true, chainId: 43113, paused: false };
const published = '0x' + 'a1'.repeat(20);
for (const [status, patch, expected] of [
  ['pending', {}, 'loading'],
  ['error', {}, 'error'],
  ['success', { onChain: false }, 'offchain'],
  ['success', { available: false }, 'unavailable'],
  ['success', { available: 'true' }, 'unavailable'],
  ['success', { chainId: null }, 'unavailable'],
  ['success', { chainId: 43114 }, 'wrongNetwork'],
  ['success', { paused: null }, 'unknown'],
  ['success', { paused: 'false' }, 'unknown'],
  ['success', { paused: true }, 'paused'],
  ['success', {}, 'active'],
]) {
  test('U15 ' + status + ' ' + JSON.stringify(patch) + ' → ' + expected, () => {
    assert.equal(escrowMode(status, { ...fuji, ...patch }), expected);
  });
}
test('U15 no config yields no addresses', () => assert.equal(escrowMode('success'), 'unavailable'));
test('U15 refuses absent, truncated, zero and non-hex addresses', () => {
  for (const value of [
    null,
    undefined,
    123,
    {},
    '0x' + '0'.repeat(40),
    published.slice(0, -1),
    published + 'a',
    published.slice(0, -1) + 'g',
  ]) {
    assert.equal(isAddress(value), false);
    assert.equal(compareAddress(published, value).kind, 'unavailable');
  }
});
test('U15 blank input differs from malformed input', () => {
  assert.equal(compareAddress('  ', published).kind, 'empty');
  for (const value of ['0x' + '0'.repeat(40), 'bad', published + 'a', published.slice(2)])
    assert.equal(compareAddress(value, published).kind, 'invalid');
});
test('U15 ignores outer whitespace and case', () => {
  assert.equal(compareAddress(' ' + published.toUpperCase() + ' ', published).kind, 'match');
});
test('U15 compares every hex digit, including the middle hidden by abbreviation', () => {
  for (let i = 2; i < 42; i++) {
    const changed = published.slice(0, i) + 'f' + published.slice(i + 1);
    assert.deepEqual(compareAddress(changed, published), { kind: 'different', position: i - 1 });
  }
});
