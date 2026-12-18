import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import test from 'node:test';
import { donorDisputeReference, disputeMilestoneIds, disputeProof, newDisputeCode, supportsDonorDisputes }
  from '../src/lib/donor-chain-dispute.ts';

const ids = ['103b2ec4-2940-49cb-9464-5016683a8b53', '498e4119-6b22-439e-8a16-5302a5673afc'];
const bytes32 = id => Buffer.from('0'.repeat(32) + id.replaceAll('-', ''), 'hex');
const hash = (...parts) => createHash('sha256').update(Buffer.concat(parts)).digest();
const hex = bytes => '0x' + bytes.toString('hex');

test('U7/U8 matches CampaignEscrow byte packing, leaf order and selected proof', () => {
  const code = Buffer.from('17'.repeat(32), 'hex');
  const secrets = ids.map(id => hash(code, bytes32(id)));
  const leaves = ids.map((id, index) => hash(bytes32(id), hash(secrets[index])));
  const root = hex(hash(...leaves));
  assert.deepEqual(disputeProof(hex(code), root, ids, ids[1]), {
    milestoneId: ids[1], milestoneSecret: hex(secrets[1]), leaves: leaves.map(hex),
  });
  assert.equal(disputeProof(hex(code), root, [...ids].reverse(), ids[1]), null);
  assert.equal(disputeProof(hex(Buffer.alloc(32)), root, ids, ids[1]), null);
  assert.equal(disputeProof(hex(code), root, ids, 'missing'), null);
  const fresh = newDisputeCode(ids);
  assert.match(fresh.code, /^0x[a-f\d]{64}$/);
  assert.ok(disputeProof(fresh.code, fresh.root, ids, ids[0]));
});

test('U8 reference matches Java UUID.nameUUIDFromBytes for the exact pair', () => {
  assert.equal(donorDisputeReference(ids[0], ids[1]), 'f7967465-05a6-3d18-a51b-83dc9ad59c05');
  assert.notEqual(donorDisputeReference(ids[0], ids[0]), donorDisputeReference(ids[0], ids[1]));
  assert.notEqual(donorDisputeReference(ids[1], ids[1]), donorDisputeReference(ids[0], ids[1]));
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
