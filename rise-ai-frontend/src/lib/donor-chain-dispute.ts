import { md5 } from '@noble/hashes/legacy.js';
import { sha256 } from '@noble/hashes/sha2.js';
import { bytesToHex, concatBytes, hexToBytes } from '@noble/hashes/utils.js';

const hex32 = /^0x[\da-f]{64}$/i;
const uuid = /^[\da-f]{8}-(?:[\da-f]{4}-){3}[\da-f]{12}$/i;

export function disputeMilestoneIds(milestones: readonly { id?: string }[]): string[] | null {
  const ids = milestones.map(milestone => milestone.id?.toLowerCase() ?? '');
  return ids.length >= 1 && ids.length <= 64 && ids.every(id => uuid.test(id)) && new Set(ids).size === ids.length ? ids : null;
}

const asHex = (bytes: Uint8Array) => '0x' + bytesToHex(bytes);

function leavesFor(code: string, milestoneIds: readonly string[]) {
  const rootSecret = hexToBytes(code.slice(2));
  return milestoneIds.map(id => {
    const milestone = hexToBytes('0'.repeat(32) + id.replaceAll('-', ''));
    const secret = sha256(concatBytes(rootSecret, milestone));
    return { id, secret, leaf: sha256(concatBytes(milestone, sha256(secret))) };
  });
}

const commitment = (leaves: readonly { leaf: Uint8Array }[]) => asHex(sha256(concatBytes(...leaves.map(entry => entry.leaf))));

export function newDisputeCode(milestoneIds: readonly string[]) {
  const code = asHex(crypto.getRandomValues(new Uint8Array(32)));
  return { code, root: commitment(leavesFor(code, milestoneIds)) };
}

export function disputeProof(code: string, root: string, milestoneIds: readonly string[], milestoneId: string) {
  if (!hex32.test(code) || !hex32.test(root)) return null;
  const leaves = leavesFor(code, milestoneIds);
  const selected = leaves.find(entry => entry.id === milestoneId);
  if (!selected || commitment(leaves) !== root.toLowerCase()) return null;
  return { milestoneId, milestoneSecret: asHex(selected.secret), leaves: leaves.map(entry => asHex(entry.leaf)) };
}

/** Java UUID.nameUUIDFromBytes uses MD5 v3 for the public command lookup, not for dispute proofs. */
export function donorDisputeReference(donationId: string, milestoneId: string) {
  const bytes = md5(new TextEncoder().encode('donor-dispute|' + donationId.toLowerCase() + '|' + milestoneId.toLowerCase()));
  bytes[6] = (bytes[6]! & 0x0f) | 0x30;
  bytes[8] = (bytes[8]! & 0x3f) | 0x80;
  const hex = bytesToHex(bytes);
  return [hex.slice(0, 8), hex.slice(8, 12), hex.slice(12, 16), hex.slice(16, 20), hex.slice(20)].join('-');
}

export function supportsDonorDisputes(config?: { onChain: boolean; available: boolean; contractVersion?: string | null }) {
  return Boolean(config?.onChain && config.available && (config.contractVersion === '3' || config.contractVersion === '4'));
}
