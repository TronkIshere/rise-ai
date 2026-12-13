import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import ts from 'typescript';

const source = readFileSync(new URL('../src/api/transparency.ts', import.meta.url), 'utf8')
  .replace(/^import .*$/m, 'const apiRequest = () => { throw new Error("not used"); };');
const { outputText } = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 } });
const { remaining } = await import('data:text/javascript;base64,' + Buffer.from(outputText).toString('base64'));

const now = Date.parse('2026-12-01T00:00:00Z');
const at = seconds => new Date(now + seconds * 1000).toISOString();

test('release countdown rolls minutes over into hours and days', () => {
  assert.equal(remaining(at(3599), now), 'Còn 1 giờ 0 phút đến thời điểm có thể giải ngân');
  assert.equal(remaining(at(86399), now), 'Còn 1 ngày 0 phút đến thời điểm có thể giải ngân');
  assert.equal(remaining(at(61), now), 'Còn 2 phút đến thời điểm có thể giải ngân');
  assert.equal(remaining(at(90061), now), 'Còn 1 ngày 1 giờ 2 phút đến thời điểm có thể giải ngân');
});

test('release countdown keeps its edge cases', () => {
  assert.equal(remaining(at(0), now), 'Đã hết thời gian chờ; chờ Backend xác nhận thực thi');
  assert.equal(remaining(null, now), null);
  assert.equal(remaining('not a date', now), null);
});
