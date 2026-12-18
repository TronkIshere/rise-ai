import assert from 'node:assert/strict';
import test from 'node:test';
import { reserveAttestationView } from '../src/lib/reserve-attestation.ts';

// Explicit server flags, including contradictory dates, prove no client age calculation.
const ready = { onChain: true, available: true, attested: true, stale: false,
  attestedAt: '2026-12-16T09:00:00+07:00', gap: 0 };
const view = data => reserveAttestationView('success', data);
const expected = (freshness, positiveGap=false, attestedAt=ready.attestedAt) =>
  ({kind:'attested',freshness,attestedAt,positiveGap});
test('U9 fresh: no freshness warning', () => assert.deepEqual(view(ready), expected('fresh')));
test('U9 stale: use server flag and retain attestation date', () =>
  assert.deepEqual(view({...ready,stale:true}),expected('stale')));
test('U9 fresh positive gap is independent', () =>
  assert.deepEqual(view({...ready,gap:5000000}),expected('fresh',true)));
test('U9 stale and positive gap remain independent', () =>
  assert.deepEqual(view({...ready,stale:true,gap:5000000}),expected('stale',true)));
test('U9 missing attestation does not render warning or historical amounts', () =>
  assert.deepEqual(view({...ready,attested:false,stale:true}),{kind:'absent'}));
test('U9 unavailable takes precedence over contradictory attested data', () =>
  assert.deepEqual(view({...ready,available:false,stale:true}),{kind:'unavailable'}));
test('U9 off-chain takes precedence over contradictory fields', () =>
  assert.deepEqual(view({...ready,onChain:false,stale:true}),{kind:'offchain'}));
test('U9 loading with cached data stays loading', () =>
  assert.deepEqual(reserveAttestationView('pending',ready),{kind:'loading'}));
test('U9 failed refetch with cached data does not present it as available', () =>
  assert.deepEqual(reserveAttestationView('error',ready),{kind:'error'}));
test('U9 missing/null stale does not mean fresh', () => {
  assert.deepEqual(view({...ready,stale:undefined}),expected('unknown'));
  assert.deepEqual(view({...ready,stale:null}),expected('unknown'));
});
test('U9 stale without a valid date does not assert exact age', () => {
  assert.deepEqual(view({...ready,stale:true,attestedAt:null}),expected('missing-date',false,null));
  assert.deepEqual(view({...ready,stale:true,attestedAt:'invalid'}),expected('missing-date',false,null));
});
test('U9 fresh flag with missing date is unverifiable', () =>
  assert.deepEqual(view({...ready,attestedAt:null}),expected('unknown',false,null)));
test('U9 missing availability or attested flag fails closed', () => {
  assert.deepEqual(view(undefined),{kind:'unavailable'});
  assert.deepEqual(view({...ready,available:null}),{kind:'unavailable'});
  assert.deepEqual(view({...ready,attested:undefined}),{kind:'unavailable'});
});
test('U9 negative, zero, missing and non-finite gaps never signal shortage', () => {
  for (const gap of [-1,0,null,undefined,NaN,Infinity]) assert.deepEqual(view({...ready,gap}),expected('fresh'));
});
