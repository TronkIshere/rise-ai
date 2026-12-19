import test from 'node:test';
import assert from 'node:assert/strict';
import { category, summarize, activityTime, signerLabel, transferLabel } from '../src/lib/activity.ts';

const items = ['UNRECORDED', 'RECORDED', 'INDEPENDENT', 'REVERTED'].map((check) => ({
  check,
  success: check !== 'REVERTED',
}));
for (const item of items) {
  test('U12 recognizes ' + item.check, () => assert.equal(category(item), item.check));
  test('U12 refuses inconsistent ' + item.check, () =>
    assert.equal(category({ ...item, success: !item.success }), 'UNKNOWN'),
  );
}
test('U12 missing and future checks remain unknown', () => {
  for (const item of [
    {},
    { check: 'RECORDED' },
    { check: 'OTHER', success: true },
    { check: 'toString', success: true },
  ])
    assert.equal(category(item), 'UNKNOWN');
});
test('U12 page counts are independent of server total', () => {
  const report = summarize([...items, items[1], {}], 2);
  assert.deepEqual(report.counts, { UNRECORDED: 1, RECORDED: 2, INDEPENDENT: 1, REVERTED: 1, UNKNOWN: 1 });
  assert.ok(report.mismatch);
  assert.equal(summarize(items, 1).mismatch, false);
});
test('U12 unavailable counters are not zero', () => {
  for (const value of [-1, undefined, null, '1', NaN, 1.5, Infinity])
    assert.equal(summarize([], value).total, null);
  assert.equal(summarize([], 0).total, 0);
});
test('U12 shows Vietnam time across midnight', () =>
  assert.deepEqual(activityTime('2026-12-19T17:03:00Z'), { day: '20/12/2026', hour: '00:03' }));
test('U12 invalid dates cannot become timestamps', () =>
  assert.equal(activityTime('2026-02-29T00:00:00Z').day, '—'));
test('U12 unknown transfers differ from zero', () => {
  for (const x of [null, undefined, '0', -1, NaN, Infinity]) assert.equal(transferLabel(x), 'Chưa xác định');
  assert.equal(transferLabel(0), '0 rVND');
  assert.equal(transferLabel(200000), '200.000 rVND');
});
test('U12 signer labels reflect API roles', () =>
  assert.deepEqual(['PLATFORM', 'CO_SIGNER', 'GUARDIAN', 'BENEFICIARY', 'OTHER', null].map(signerLabel), [
    'Nền tảng',
    'Co-signer',
    'Guardian',
    'Người nhận',
    'Ví khác',
    'Chưa xác định',
  ]));
