import test from 'node:test';
import assert from 'node:assert/strict';
import { overview, groupOf } from '../src/lib/transparency-overview.ts';
const ok = (data) => ({ status: 'success', data });
const address = 'Fa9njiz2Bu2GqVHd4DYCoTrh1dLF9mHQ1V9Ri1QWy4fV';
const config = {
  onChain: true,
  available: true,
  paused: false,
  network: 'DEVNET',
  programAddress: address,
  beneficiaryAddress: address,
  mintAddress: address,
  coSignerAddress: address,
  guardianAddress: address,
};
const reserve = {
  onChain: true,
  available: true,
  attested: true,
  attestedAt: '2026-12-10T01:10:00Z',
  stale: false,
  gap: 0,
  bankBalance: 120000000,
  heldAtAttestation: 120000000,
};
const root = '0x' + 'a'.repeat(64);
const anchors = ['LEDGER', 'AUDIT', 'FINDINGS'].map((kind) => ({
  kind,
  status: 'CONSISTENT',
  anchoredRoot: root,
  recomputedRoot: root,
  anchoredRecordCount: 1240,
  currentRecordCount: 1286,
}));
const journal = {
  onChain: true,
  available: true,
  items: [{ check: 'RECORDED', success: true }],
  unrecordedCount: 0,
};
function read(
  c = ok(config),
  r = ok(reserve),
  a = ok({ onChain: true, anchors }),
  j = ok(journal),
  page = 1,
) {
  return overview(c, r, a, j, page);
}
test('U16 keeps five sections in order and the guide out of alerts', () => {
  const rows = read();
  assert.deepEqual(
    rows.map((x) => x.tone),
    ['mint', 'mint', 'mint', 'blue', 'mint'],
  );
  assert.equal(rows[3].metrics[1][1], '15 ví dụ');
  assert.equal(rows[2].metrics[1][1], '46 bản ghi');
});
for (const [label, c] of Object.entries({
  loading: { status: 'pending' },
  error: { status: 'error', data: config },
  offchain: ok({ ...config, onChain: false }),
  wrongNetwork: ok({ ...config, network: 'LOCAL_VALIDATOR' }),
  unavailable: ok({ ...config, available: false }),
})) {
  test('U16 suppresses dependent data during ' + label, () => {
    const rows = read(c);
    assert.deepEqual(rows.map(groupOf), ['unknown', 'unknown', 'unknown', 'normal', 'unknown']);
    assert.doesNotMatch(JSON.stringify(rows), /120 triệu|1\.240/);
  });
}
test('U16 separates paused, missing contract state and missing addresses', () => {
  for (const [patch, group] of [
    [{ paused: true }, 'attention'],
    [{ paused: null }, 'unknown'],
    [{ guardianAddress: null }, 'unknown'],
  ]) {
    assert.equal(groupOf(read(ok({ ...config, ...patch }))[0]), group);
  }
});
test('U16 stale and gap remain distinct even if simultaneous', () => {
  const view = (patch) => read(undefined, ok({ ...reserve, ...patch }))[1];
  assert.equal(view({ stale: true }).badge, 'Quá hạn');
  const both = view({ stale: true, gap: 5000000, bankBalance: 115000000 });
  assert.equal(both.badge, 'Chênh lệch');
  assert.match(both.desc, /quá 7 ngày/);
  assert.match(both.title, /5 triệu/);
  assert.equal(groupOf(view({ stale: true, attestedAt: null })), 'unknown');
});
test('U16 missing reserve data is not zero or a proven mismatch', () => {
  for (const patch of [
    { bankBalance: null },
    { heldAtAttestation: NaN },
    { attested: false },
    { gap: null },
    { stale: null },
  ]) {
    assert.equal(groupOf(read(undefined, ok({ ...reserve, ...patch }))[1]), 'unknown');
  }
});
test('U16 distinguishes absent anchors from contradictory or mismatched records', () => {
  const check = (rows) => read(undefined, undefined, ok({ onChain: true, anchors: rows }))[2];
  assert.equal(groupOf(check(anchors.slice(0, 2))), 'unknown');
  assert.equal(
    check(anchors.map(({ kind }) => ({ kind, status: 'NOT_ANCHORED' }))).badge,
    'Chưa ghi dấu',
  );
  for (const status of ['MISMATCH', 'CONSISTENT'])
    assert.equal(
      groupOf(
        check([{ ...anchors[0], status, recomputedRoot: 'b'.repeat(64) }, ...anchors.slice(1)]),
      ),
      'attention',
    );
});
test('U16 shows only the current page and flags inconsistent totals', () => {
  const check = (patch) =>
    read(undefined, undefined, undefined, ok({ ...journal, ...patch }), 2)[4];
  assert.match(check({}).desc, /Trang 2/);
  assert.equal(groupOf(check({ items: [] })), 'unknown');
  assert.equal(groupOf(check({ unrecordedCount: 1 })), 'attention');
  assert.equal(groupOf(check({ items: [{ success: true, check: 'INDEPENDENT' }] })), 'normal');
  assert.equal(groupOf(check({ items: [{ success: false, check: 'UNRECORDED' }] })), 'unknown');
  assert.equal(
    groupOf(check({ items: [{ success: true, check: 'UNRECORDED' }], unrecordedCount: 1 })),
    'attention',
  );
});
test('U16 ignores cached records after each failed refetch', () => {
  const fail = (data) => ({ status: 'error', data });
  const rows = read(undefined, fail(reserve), fail({ onChain: true, anchors }), fail(journal));
  assert.deepEqual(rows.map(groupOf), ['normal', 'unknown', 'unknown', 'normal', 'unknown']);
});
