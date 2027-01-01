const hex32 = /^0x[\da-f]{64}$/i;
const uuid = /^[\da-f]{8}-(?:[\da-f]{4}-){3}[\da-f]{12}$/i;

/** The escrow program accepts at most 32 milestones per campaign. */
export function disputeMilestoneIds(milestones: readonly { id?: string }[]): string[] | null {
  const ids = milestones.map(milestone => milestone.id?.toLowerCase() ?? '');
  return ids.length >= 1 && ids.length <= 32 && ids.every(id => uuid.test(id)) && new Set(ids).size === ids.length ? ids : null;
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

// Must match open_donor_dispute in rise-ai-solana/onchain: leaves and nodes carry different prefixes.
const LEAF = Uint8Array.of(0);
const NODE = Uint8Array.of(1);

async function leavesFor(code: string, milestoneIds: readonly string[]) {
  const rootSecret = hexToBytes(code.slice(2));
  return Promise.all(milestoneIds.map(async id => {
    const milestone = hexToBytes(id.replaceAll('-', ''));
    const secret = await hash(rootSecret, milestone);
    return { secret, leaf: await hash(LEAF, milestone, await hash(secret)) };
  }));
}

/** The Merkle root of the leaves and the sibling hashes that lead from the leaf at `index` to it. */
async function merkle(leaves: readonly Uint8Array[], index: number) {
  const proof: Uint8Array[] = [];
  let level = [...leaves];
  for (let position = index; level.length > 1; position >>= 1) {
    if (level.length % 2) level.push(level[level.length - 1]!);
    proof.push(level[position ^ 1]!);
    const below = level;
    level = await Promise.all(below.filter((_, i) => i % 2 === 0).map((left, i) => hash(NODE, left, below[i * 2 + 1]!)));
  }
  return { root: asHex(level[0]!), proof: proof.map(asHex) };
}

export async function newDisputeCode(milestoneIds: readonly string[]) {
  const code = asHex(crypto.getRandomValues(new Uint8Array(32)));
  const leaves = await leavesFor(code, milestoneIds);
  return { code, root: (await merkle(leaves.map(entry => entry.leaf), 0)).root };
}

export async function disputeProof(code: string, root: string, milestoneIds: readonly string[], milestoneId: string) {
  const leafIndex = milestoneIds.indexOf(milestoneId);
  if (!hex32.test(code) || !hex32.test(root) || leafIndex < 0) return null;
  const leaves = await leavesFor(code, milestoneIds);
  const tree = await merkle(leaves.map(entry => entry.leaf), leafIndex);
  return tree.root === root.toLowerCase()
    ? { milestoneId, milestoneSecret: asHex(leaves[leafIndex]!.secret), leafIndex, proof: tree.proof } : null;
}
