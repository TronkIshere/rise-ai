/** Connects to Phantom through the Wallet Standard: https://github.com/wallet-standard/wallet-standard */
export interface WalletAccount { readonly address: string }
interface Wallet {
  name: string;
  accounts: readonly WalletAccount[];
  features: {
    'standard:connect'?: { connect(): Promise<{ accounts: readonly WalletAccount[] }> };
    'standard:events'?: { on(event: 'change', listener: (change: { accounts?: readonly WalletAccount[] }) => void): () => void };
    'solana:signTransaction'?: {
      signTransaction(input: { account: WalletAccount; transaction: Uint8Array; chain: string }): Promise<readonly { signedTransaction: Uint8Array }[]>;
    };
  };
}

function findPhantom(): Wallet | undefined {
  const wallets: Wallet[] = [];
  const api = { register: (...found: Wallet[]) => { wallets.push(...found); return () => undefined; } };
  // A wallet that loaded earlier answers this event synchronously.
  window.dispatchEvent(new CustomEvent('wallet-standard:app-ready', { detail: api }));
  return wallets.find(wallet => wallet.name === 'Phantom' && wallet.features['solana:signTransaction']);
}

/** Returns null when the extension is not installed. */
export async function connectPhantom(onAccountChange: (account: WalletAccount | undefined) => void) {
  const wallet = findPhantom();
  const connected = await wallet?.features['standard:connect']?.connect();
  const account = connected?.accounts[0];
  if (!wallet || !account) return null;
  const stop = wallet.features['standard:events']?.on('change', change => { if (change.accounts) onAccountChange(change.accounts[0]); });
  return { account, disconnect: () => stop?.() };
}

export async function signWithPhantom(account: WalletAccount, transaction: Uint8Array, chain: string): Promise<Uint8Array> {
  const signing = findPhantom()?.features['solana:signTransaction'];
  const signed = await signing?.signTransaction({ account, transaction, chain });
  if (!signed?.[0]) throw new Error('Phantom did not return a signed transaction');
  return signed[0].signedTransaction;
}
