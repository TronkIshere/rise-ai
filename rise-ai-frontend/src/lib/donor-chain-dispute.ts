const hex32 = /^0x[\da-f]{64}$/i;
const uuid = /^[\da-f]{8}-(?:[\da-f]{4}-){3}[\da-f]{12}$/i;

export function disputeMilestoneIds(milestones: readonly { id?: string }[]): string[] | null {
  const ids = milestones.map(milestone => milestone.id?.toLowerCase() ?? '');
  return ids.length >= 1 && ids.length <= 64 && ids.every(id => uuid.test(id)) && new Set(ids).size === ids.length ? ids : null;
}

const asHex = (bytes: Uint8Array) => '0x' + Array.from(bytes, value => value.toString(16).padStart(2, '0')).join('');
const hexToBytes = (hex: string) => Uint8Array.from(hex.match(/../g) ?? [], value => parseInt(value, 16));

async function hash(...parts: Uint8Array[]) {
  const input = new Uint8Array(parts.reduce((size, part) => size + part.length, 0));
  let offset = 0;
  for (const part of parts) {
    input.set(part, offset);
    offset += part.length;
  }
  return new Uint8Array(await crypto.subtle.digest('SHA-256', input));
}

async function leavesFor(code: string, milestoneIds: readonly string[]) {
  const rootSecret = hexToBytes(code.slice(2));
  return Promise.all(milestoneIds.map(async id => {
    const milestone = hexToBytes('0'.repeat(32) + id.replaceAll('-', ''));
    const secret = await hash(rootSecret, milestone);
    return { id, secret, leaf: await hash(milestone, await hash(secret)) };
  }));
}

const commitment = async (leaves: readonly { leaf: Uint8Array }[]) => asHex(await hash(...leaves.map(entry => entry.leaf)));

export async function newDisputeCode(milestoneIds: readonly string[]) {
  const code = asHex(crypto.getRandomValues(new Uint8Array(32)));
  return { code, root: await commitment(await leavesFor(code, milestoneIds)) };
}

export async function disputeProof(code: string, root: string, milestoneIds: readonly string[], milestoneId: string) {
  if (!hex32.test(code) || !hex32.test(root)) return null;
  const leaves = await leavesFor(code, milestoneIds);
  const selected = leaves.find(entry => entry.id === milestoneId);
  if (!selected || (await commitment(leaves)) !== root.toLowerCase()) return null;
  return { milestoneId, milestoneSecret: asHex(selected.secret), leaves: leaves.map(entry => asHex(entry.leaf)) };
}

export function supportsDonorDisputes(config?: { onChain: boolean; available: boolean; contractVersion?: string | null }) {
  return Boolean(config?.onChain && config.available && (config.contractVersion === '3' || config.contractVersion === '4'));
}
