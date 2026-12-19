import { test } from 'node:test';
import assert from 'node:assert/strict';
import { budget, total } from '../src/lib/milestone-budget.ts';
for (const [name, plannedAmount, releasedAmount] of [
  ['missing plan', undefined, 0],
  ['unknown release', 12, null],
  ['no budget', 0, 0],
  ['invalid number', NaN, 2],
  ['negative release', 20, -1],
])
  test(name, () => assert.equal(budget({ plannedAmount, releasedAmount }), null));
test('zero release is known', () =>
  assert.deepEqual(budget({ plannedAmount: 20, releasedAmount: 0 }), {
    percent: 0,
    difference: 20,
    over: false,
  }));
test('partial release remains separate from completion', () =>
  assert.deepEqual(
    budget({ plannedAmount: 20, releasedAmount: 12, milestoneStatus: 'COMPLETED' }),
    { percent: 60, difference: 8, over: false },
  ));
test('uncapped overrun', () =>
  assert.deepEqual(budget({ plannedAmount: 200, releasedAmount: 215 }), {
    percent: 107.5,
    difference: 15,
    over: true,
  }));
test('missing values suppress only the affected total', () => {
  const rows = [
    { plannedAmount: 10, releasedAmount: 0 },
    { plannedAmount: 15, milestoneStatus: 'CANCELLED' },
  ];
  assert.equal(total(rows, 'plannedAmount'), 25);
  assert.equal(total(rows, 'releasedAmount'), undefined);
  assert.equal(total([], 'plannedAmount'), undefined);
});
