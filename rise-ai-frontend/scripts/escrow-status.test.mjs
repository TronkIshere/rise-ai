import test from 'node:test';
import assert from 'node:assert/strict';
import { escrowMode, compareAddress, isAddress } from '../src/lib/escrow-status.ts';

const devnet = { onChain: true, available: true, network: 'DEVNET', paused: false };
const published = 'Fa9njiz2Bu2GqVHd4DYCoTrh1dLF9mHQ1V9Ri1QWy4fV';
for (const [status, patch, expected] of [
  ['pending', {}, 'loading'],
  ['error', {}, 'error'],
  ['success', { onChain: false }, 'offchain'],
  ['success', { available: false }, 'unavailable'],
  ['success', { available: 'true' }, 'unavailable'],
  ['success', { network: null }, 'unavailable'],
  ['success', { network: 'LOCAL_VALIDATOR' }, 'wrongNetwork'],
  ['success', { paused: null }, 'unknown'],
  ['success', { paused: 'false' }, 'unknown'],
  ['success', { paused: true }, 'paused'],
  ['success', {}, 'active'],
]) {
  test('U15 ' + status + ' ' + JSON.stringify(patch) + ' → ' + expected, () => {
    assert.equal(escrowMode(status, { ...devnet, ...patch }), expected);
  });
}
test('U15 no config yields no addresses', () => assert.equal(escrowMode('success'), 'unavailable'));
test('U15 refuses absent, overlong, default and non-base58 addresses', () => {
  for (const value of [
    null,
    undefined,
    123,
    {},
    '1'.repeat(32),
    published.slice(0, 31),
    published + 'a',
    published.slice(0, -1) + 'O',
  ]) {
    assert.equal(isAddress(value), false);
    assert.equal(compareAddress(published, value).kind, 'unavailable');
  }
});
test('U15 blank input differs from malformed input', () => {
  assert.equal(compareAddress('  ', published).kind, 'empty');
  for (const value of ['1'.repeat(32), 'bad', published + 'a', '0x' + published.slice(4)])
    assert.equal(compareAddress(value, published).kind, 'invalid');
});
test('U15 ignores outer whitespace but not case', () => {
  assert.equal(compareAddress(' ' + published + ' ', published).kind, 'match');
  assert.equal(compareAddress('f' + published.slice(1), published).kind, 'different');
});
test('U15 compares every character, including the middle hidden by abbreviation', () => {
  for (let i = 0; i < published.length; i++) {
    const changed = published.slice(0, i) + (published[i] === 'z' ? 'y' : 'z') + published.slice(i + 1);
    assert.deepEqual(compareAddress(changed, published), { kind: 'different', position: i + 1 });
  }
  assert.deepEqual(compareAddress(published.slice(0, -1), published), { kind: 'different', position: published.length });
});
