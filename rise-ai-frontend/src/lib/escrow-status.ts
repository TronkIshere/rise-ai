import { publicSigner } from './co-signer.ts';

type EscrowFlags = {
  onChain: boolean;
  available: boolean;
  chainId?: number | null;
  paused?: boolean | null;
};

export function escrowMode(status: 'pending' | 'error' | 'success', config?: EscrowFlags) {
  if (status === 'error') return 'error';
  if (status === 'pending') return 'loading';
  if (config?.onChain === false) return 'offchain';
  if (config?.onChain !== true || config.available !== true) return 'unavailable';
  if (config.chainId !== 43113)
    return Number.isSafeInteger(config.chainId) && Number(config.chainId) > 0
      ? 'wrongNetwork'
      : 'unavailable';
  if (config.paused === true) return 'paused';
  if (config.paused === false) return 'active';
  return 'unknown';
}

export function isAddress(address: unknown): address is string {
  return typeof address === 'string' && publicSigner(address) !== null;
}

export function compareAddress(input: string, published: string) {
  const value = input.trim().toLowerCase();
  if (!isAddress(published)) return { kind: 'unavailable' } as const;
  if (!value) return { kind: 'empty' } as const;
  if (!isAddress(value)) return { kind: 'invalid' } as const;
  const target = published.toLowerCase();
  if (value === target) return { kind: 'match' } as const;
  const position = Array.from(value.slice(2)).findIndex((char, i) => char !== target[i + 2]) + 1;
  return { kind: 'different', position } as const;
}
