import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import ts from 'typescript';

const source = readFileSync(new URL('../src/lib/donor-display.ts', import.meta.url), 'utf8');
const { outputText } = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 } });
const { donationLabel, refundLabel, disputeLabel } = await import('data:text/javascript;base64,' + Buffer.from(outputText).toString('base64'));

test('donor status labels never render undefined', () => {
  for (const label of [donationLabel, refundLabel, disputeLabel]) {
    assert.equal(label('SOME_NEW_STATUS'), 'Trạng thái: SOME_NEW_STATUS');
    assert.equal(label(undefined), 'Chưa xác định');
  }
  assert.equal(donationLabel('PENDING'), 'Chờ quản trị viên xác nhận');
  assert.equal(refundLabel('RECORDED'), 'Đã ghi nhận vào sổ mô phỏng');
  assert.equal(disputeLabel('WITHDRAWN'), 'Đã rút');
});
