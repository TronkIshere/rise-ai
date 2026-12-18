import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import test from 'node:test';
import { disputeMilestoneIds, disputeProof, newDisputeCode, supportsDonorDisputes }
  from '../src/lib/donor-chain-dispute.ts';

const ids = ['103b2ec4-2940-49cb-9464-5016683a8b53', '498e4119-6b22-439e-8a16-5302a5673afc'];
const bytes32 = id => Buffer.from('0'.repeat(32) + id.replaceAll('-', ''), 'hex');
const hash = (...parts) => createHash('sha256').update(Buffer.concat(parts)).digest();
const hex = bytes => '0x' + bytes.toString('hex');

test('U7/U8 matches CampaignEscrow byte packing, leaf order and selected proof', async () => {
  const code = Buffer.from('17'.repeat(32), 'hex');
  const secrets = ids.map(id => hash(code, bytes32(id)));
  const leaves = ids.map((id, index) => hash(bytes32(id), hash(secrets[index])));
  const root = hex(hash(...leaves));
  assert.deepEqual(await disputeProof(hex(code), root, ids, ids[1]), {
    milestoneId: ids[1], milestoneSecret: hex(secrets[1]), leaves: leaves.map(hex),
  });
  assert.equal(await disputeProof(hex(code), root, [...ids].reverse(), ids[1]), null);
  assert.equal(await disputeProof(hex(Buffer.alloc(32)), root, ids, ids[1]), null);
  assert.equal(await disputeProof(hex(code), root, ids, 'missing'), null);
  const fresh = await newDisputeCode(ids);
  assert.match(fresh.code, /^0x[a-f\d]{64}$/);
  assert.ok(await disputeProof(fresh.code, fresh.root, ids, ids[0]));
});

test('U7 only enables compatible on-chain configs and complete milestone lists', () => {
  assert.equal(supportsDonorDisputes({ onChain: false, available: true, contractVersion: '4' }), false);
  assert.equal(supportsDonorDisputes({ onChain: true, available: true, contractVersion: '2' }), false);
  assert.equal(supportsDonorDisputes({ onChain: true, available: true, contractVersion: '3' }), true);
  assert.equal(supportsDonorDisputes({ onChain: true, available: true, contractVersion: '4' }), true);
  assert.deepEqual(disputeMilestoneIds(ids.map(id => ({ id }))), ids);
  assert.equal(disputeMilestoneIds([]), null);
  assert.equal(disputeMilestoneIds([{}, { id: ids[1] }]), null);
  assert.equal(disputeMilestoneIds([{ id: ids[0] }, { id: ids[0] }]), null);
});
