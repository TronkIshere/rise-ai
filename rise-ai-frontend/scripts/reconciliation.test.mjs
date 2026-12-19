import test from 'node:test';
import assert from 'node:assert/strict';
import { reconcile } from '../src/lib/reconciliation.ts';
const released = {
  chainStatus: 'RELEASED_ON_CHAIN',
  releaseTxHash: '0x' + 'a'.repeat(64),
  payoutTxHash: '0x' + 'b'.repeat(64),
};
const receiptConfirmedAt = '2026-12-18T07:35:00Z';
for (const [name, change, state] of [
  ['payout alone', {}, 'waiting'],
  ['recipient confirmation', { receiptConfirmedAt }, 'confirmed'],
  ['missing payout', { payoutTxHash: null }, 'missingPayout'],
  ['confirmation independent of payout', { payoutTxHash: null, receiptConfirmedAt }, 'confirmed'],
  ['missing release', { releaseTxHash: null }, 'missingRelease'],
  ['zero hash', { releaseTxHash: '0x' + '0'.repeat(64) }, 'missingRelease'],
  ['invalid payout', { payoutTxHash: 'abc' }, 'invalidPayout'],
  ['invalid date', { receiptConfirmedAt: '2026-02-29T00:00:00Z' }, 'invalid'],
  ['missing timezone', { receiptConfirmedAt: '2026-12-19T00:00:00' }, 'invalid'],
  ['held and confirmed', { chainStatus: 'HELD_BY_GUARDIAN', receiptConfirmedAt }, 'conflict'],
  ['active hold after release', { openGuardianHolds: 1, receiptConfirmedAt }, 'conflict'],
  ['unreleased payout', { chainStatus: 'QUEUING' }, 'conflict'],
]) {
  test('U11 ' + name, () => {
    const result = reconcile({ ...released, ...change });
    assert.equal(result.state, state);
    if (state === 'conflict') assert.equal(result.time, null);
  });
}
for (const chainStatus of [
  'AWAITING_CO_SIGN',
  'HELD_BY_GUARDIAN',
  'BLOCKED_BY_DISPUTE',
  'FAILED',
  'CANCELLED_ON_CHAIN',
  'OTHER',
]) {
  test('U11 no receipt inferred for ' + chainStatus, () =>
    assert.equal(reconcile({ chainStatus }).state, 'before'),
  );
}
test('U11 timestamps use Vietnam time', () =>
  assert.match(reconcile({ ...released, receiptConfirmedAt }).time, /14:35/));
