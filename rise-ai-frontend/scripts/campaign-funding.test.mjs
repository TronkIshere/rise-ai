import test from 'node:test';
import assert from 'node:assert/strict';
import { intake, fundingProgress } from '../src/lib/campaign-funding.ts';
for (const [status, flag, expected] of [
  ['ACTIVE', true, 'open'],
  ['ACTIVE', false, 'closed'],
  ['ACTIVE', undefined, 'unknown'],
  ['PAUSED', true, 'paused'],
  ['COMPLETED', true, 'completed'],
  ['OTHER', true, 'unknown'],
  [undefined, true, 'unknown'],
]) {
  test('intake ' + status + ' / ' + flag, () => assert.equal(intake(status, flag), expected));
}
test('incomplete amounts never imply zero progress', () => {
  for (const args of [
    [null, 10],
    [10, 0],
    [8, undefined],
    [-10, 3],
    [NaN, 3],
    [10, Infinity],
  ])
    assert.equal(fundingProgress(...args), null);
});
test('zero raised is known', () =>
  assert.deepEqual(fundingProgress(0, 40), { percent: 0, remaining: 40 }));
test('partial fundraising', () =>
  assert.deepEqual(fundingProgress(30, 40), { percent: 75, remaining: 10 }));
test('meeting the goal does not close intake', () => {
  assert.deepEqual(fundingProgress(40, 40), { percent: 100, remaining: 0 });
  assert.equal(intake('ACTIVE', true), 'open');
});
test('show overfunding above 100%', () =>
  assert.deepEqual(fundingProgress(46, 40), { percent: 115, remaining: -6 }));
