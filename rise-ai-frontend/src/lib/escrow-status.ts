import { publicSigner } from './co-signer.ts';

type EscrowFlags = {
  onChain: boolean;
  available: boolean;
  network?: string | null;
  paused?: boolean | null;
};

export function escrowMode(status: 'pending' | 'error' | 'success', config?: EscrowFlags) {
  if (status === 'error') return 'error';
  if (status === 'pending') return 'loading';
  if (config?.onChain === false) return 'offchain';
  if (config?.onChain !== true || config.available !== true) return 'unavailable';
  if (config.network !== 'DEVNET') return config.network ? 'wrongNetwork' : 'unavailable';
  if (config.paused === true) return 'paused';
  if (config.paused === false) return 'active';
  return 'unknown';
}

export function isAddress(address: unknown): address is string {
  return typeof address === 'string' && publicSigner(address) !== null;
}

export function compareAddress(input: string, published: string) {
  const value = input.trim();
  if (!isAddress(published)) return { kind: 'unavailable' } as const;
  if (!value) return { kind: 'empty' } as const;
  if (!isAddress(value)) return { kind: 'invalid' } as const;
  if (value === published) return { kind: 'match' } as const;
  let position = 0;
  while (value[position] === published[position]) position++;
  return { kind: 'different', position: position + 1 } as const;
}
