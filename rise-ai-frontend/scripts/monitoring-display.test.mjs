import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import ts from 'typescript';

const source=readFileSync(new URL('../src/lib/monitoring-display.ts',import.meta.url),'utf8');
const code=ts.transpileModule(source,{compilerOptions:{target:ts.ScriptTarget.ES2022,module:ts.ModuleKind.ES2022}}).outputText;
const {factText,recommendedActionText}=await import('data:text/javascript;base64,'+Buffer.from(code).toString('base64'));
const schema=JSON.parse(readFileSync(new URL('../../contracts/findings/finding.v1.schema.json',import.meta.url),'utf8'));

test('Every recommended action of the finding contract has Vietnamese text',()=>{
  const actions=schema.properties.recommendedAction.enum;
  assert.ok(actions.length);
  for(const action of actions)assert.notEqual(recommendedActionText(action),action);
});

test('Unknown codes and numbers stay visible',()=>{
  assert.equal(recommendedActionText('NEW_ACTION'),'NEW_ACTION');
  assert.equal(factText(3),'3');
  assert.equal(factText('INVOICE'),'Hóa đơn');
});
