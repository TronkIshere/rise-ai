import test from 'node:test';
import assert from 'node:assert/strict';
import { anchorView, markTime } from '../src/lib/history-anchor.ts';

const root = '0x' + 'a'.repeat(64);
const other = '0x' + 'b'.repeat(64);
const base = {
  status: 'CONSISTENT',
  anchoredRoot: root,
  recomputedRoot: root,
  currentRecordCount: 20,
  anchoredRecordCount: 20,
};
for (const [name, change, kind, delta] of [
  ['same prefix', {}, 'match', 0],
  ['append-only additions', { currentRecordCount: 25 }, 'match', 5],
  ['case-insensitive', { recomputedRoot: root.toUpperCase() }, 'match', 0],
  ['missing root', { anchoredRoot: null }, 'partial', 0],
  ['bad root', { recomputedRoot: 'oops' }, 'partial', 0],
  ['status conflicts with roots', { recomputedRoot: other }, 'conflict', 0],
  ['conflicting mismatch', { status: 'MISMATCH' }, 'conflict', 0],
  [
    'mismatch with additions',
    { status: 'MISMATCH', recomputedRoot: other, currentRecordCount: 25 },
    'different',
    5,
  ],
  ['missing records', { status: 'MISMATCH', currentRecordCount: 12, recomputedRoot: null }, 'short', -8],
  ['too few for match', { currentRecordCount: 12 }, 'conflict', -8],
  ['unavailable hides previous mark', { status: 'UNAVAILABLE' }, 'unknown', null],
  ['unexpected status', { status: 'OTHER' }, 'unknown', null],
  ['unanchored with evidence', { status: 'NOT_ANCHORED' }, 'conflict', 0],
  ['zero is valid', { currentRecordCount: 0, anchoredRecordCount: 0 }, 'match', 0],
]) {
  test('U13 ' + name, () => {
    const result = anchorView({ ...base, ...change });
    assert.equal(result.kind, kind);
    assert.equal(result.delta, delta);
  });
}
test('U13 missing counts are never inferred as zero', () => {
  for (const value of [null, undefined, NaN, -1, 1.5, '20', Number.MAX_SAFE_INTEGER + 1]) {
    const result = anchorView({ ...base, currentRecordCount: value });
    assert.equal(result.current, null);
    assert.equal(result.delta, null);
    assert.equal(result.kind, 'partial');
  }
});
test('U13 no mark differs from unavailable', () => {
  assert.equal(anchorView({ status: 'NOT_ANCHORED', currentRecordCount: 2 }).kind, 'waiting');
  assert.equal(anchorView().kind, 'unknown');
});
test('U13 validates dates and uses Vietnam time', () => {
  assert.match(markTime('2026-12-19T17:30:00Z'), /00:30.*20\/12\/2026/);
  assert.equal(markTime('2026-02-29T17:30:00Z'), 'Chưa rõ');
});
