import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import test from 'node:test';
import { disputeMilestoneIds, disputeProof, newDisputeCode } from '../src/lib/donor-chain-dispute.ts';

const uuid = byte => byte.repeat(16).replace(/^(.{8})(.{4})(.{4})(.{4})/, '$1-$2-$3-$4-');
const ids = [uuid('02'), uuid('03')];
const hash = (...parts) => createHash('sha256').update(Buffer.concat(parts)).digest();
const hex = bytes => '0x' + Buffer.from(bytes).toString('hex');

function verifies({ milestoneId, milestoneSecret, leafIndex, proof }, root) {
  const bytes = value => Buffer.from(value.replace('0x', ''), 'hex');
  let node = hash(Buffer.of(0), bytes(milestoneId.replaceAll('-', '')), hash(bytes(milestoneSecret)));
  let index = leafIndex;
  for (const sibling of proof.map(bytes)) {
    node = index % 2 ? hash(Buffer.of(1), sibling, node) : hash(Buffer.of(1), node, sibling);
    index >>= 1;
  }
  return index === 0 && hex(node) === root;
}

test('U7/U8 matches the vector the escrow program and the backend are tested with', async () => {
  const code = '0x' + '2a'.repeat(32);
  const root = '0xaf520c9e17196c9503e24ebbabad2e1e72a90a7356086821f53be04056db6b07';
  const proof = await disputeProof(code, root, ids, ids[1]);
  assert.equal(proof.leafIndex, 1);
  assert.ok(verifies(proof, root));
  assert.equal(await disputeProof(code, root, [...ids].reverse(), ids[1]), null);
  assert.equal(await disputeProof('0x' + '00'.repeat(32), root, ids, ids[1]), null);
  assert.equal(await disputeProof(code, root, ids, 'missing'), null);
});

test('U7 proves every milestone of campaigns of any allowed size', async () => {
  for (const size of [1, 3, 5, 32]) {
    const milestones = Array.from({ length: size }, (_, i) => uuid((i + 16).toString(16)));
    const { code, root } = await newDisputeCode(milestones);
    for (const id of milestones) {
      const proof = await disputeProof(code, root, milestones, id);
      assert.ok(proof.proof.length <= 5 && verifies(proof, root), size + ' milestones');
    }
  }
});

test('U7 only accepts complete milestone lists', () => {
  assert.deepEqual(disputeMilestoneIds(ids.map(id => ({ id }))), ids);
  assert.equal(disputeMilestoneIds([]), null);
  assert.equal(disputeMilestoneIds([{}, { id: ids[1] }]), null);
  assert.equal(disputeMilestoneIds([{ id: ids[0] }, { id: ids[0] }]), null);
});
