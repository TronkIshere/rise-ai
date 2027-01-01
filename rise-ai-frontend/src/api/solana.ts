import {
  address, appendTransactionMessageInstruction, compileTransaction, createSolanaRpc, createTransactionMessage, getBase58Decoder,
  getBase64Decoder, getBase64Encoder, getTransactionDecoder, getTransactionEncoder, getSignatureFromTransaction, isSolanaError, pipe,
  setTransactionMessageFeePayer, setTransactionMessageLifetimeUsingBlockhash, SOLANA_ERROR__INSTRUCTION_ERROR__CUSTOM, unwrapSimulationError,
  type Address, type Base58EncodedBytes, type Base64EncodedWireTransaction, type Decoder, type Instruction, type Signature,
} from '@solana/kit';
import type { ChainConfig } from './transparency';
import { campaignAddress, campaignDecoder, configAddress, configDecoder, ESCROW_ERRORS, RECORDS } from '@/lib/escrow-program';
import { signWithPhantom, type WalletAccount } from '@/lib/phantom';

/** The independent roles read and sign against a Solana node directly, never through the platform's backend. */
export interface Cluster { rpc: ReturnType<typeof createSolanaRpc>; program: Address; chain: string }

export function clusterOf(config?: ChainConfig): Cluster | null {
  const chain = config?.network === 'DEVNET' ? 'solana:devnet' : config?.network === 'LOCAL_VALIDATOR' ? 'solana:localnet' : null;
  return config?.onChain && config.available && config.rpcUrl && config.programAddress && chain
    ? { rpc: createSolanaRpc(config.rpcUrl), program: address(config.programAddress), chain } : null;
}

async function account<T>({ rpc }: Cluster, at: Address, decoder: Decoder<T>) {
  const { value } = await rpc.getAccountInfo(at, { encoding: 'base64', commitment: 'confirmed' }).send();
  return value && decoder.decode(getBase64Encoder().encode(value.data[0]));
}

export async function readEscrowConfig(cluster: Cluster) {
  const config = await account(cluster, await configAddress(cluster.program), configDecoder);
  if (!config) throw new Error('The program is not initialized on this cluster');
  return config;
}

async function records<T>({ rpc, program }: Cluster, campaign: Address, type: { discriminator: Uint8Array; decoder: Decoder<T> }) {
  const found = await rpc.getProgramAccounts(program, {
    encoding: 'base64', commitment: 'confirmed',
    filters: [
      { memcmp: { offset: 0n, encoding: 'base58', bytes: getBase58Decoder().decode(type.discriminator) as Base58EncodedBytes } },
      { memcmp: { offset: 8n, encoding: 'base58', bytes: campaign as string as Base58EncodedBytes } },
    ],
  }).send();
  return found.map(({ pubkey, account: { data } }) => ({ address: pubkey, ...type.decoder.decode(getBase64Encoder().encode(data[0])) }));
}

/** Everything an independent signer decides about in one campaign, or null while the campaign is not on-chain. */
export async function readCampaign(cluster: Cluster, campaignId: string) {
  const at = await campaignAddress(cluster.program, campaignId);
  const campaign = await account(cluster, at, campaignDecoder);
  if (!campaign) return null;
  const [reservations, holds, disputes] = await Promise.all([
    records(cluster, at, RECORDS.reservation), records(cluster, at, RECORDS.guardianHold), records(cluster, at, RECORDS.donorDispute)]);
  return { address: at, beneficiary: campaign.beneficiary, reservations, holds, disputes };
}

/** The program's error name when the program refused the transaction. */
export function refusal(error: unknown): string | null {
  for (let cause = unwrapSimulationError(error); cause instanceof Error; cause = cause.cause) {
    if (isSolanaError(cause, SOLANA_ERROR__INSTRUCTION_ERROR__CUSTOM)) return ESCROW_ERRORS[cause.context.code - 6000] ?? null;
  }
  return null;
}

export class UnconfirmedTransaction extends Error {
  constructor(public readonly signature: string) { super('The transaction was sent but not confirmed in time'); }
}

/** Signs with the wallet, which also pays the fee, and resolves once the cluster confirmed the transaction. */
export async function signAndSend({ rpc, chain }: Cluster, wallet: WalletAccount, instruction: Instruction): Promise<Signature> {
  const { value: blockhash } = await rpc.getLatestBlockhash({ commitment: 'confirmed' }).send();
  const transaction = pipe(
    createTransactionMessage({ version: 0 }),
    message => setTransactionMessageFeePayer(address(wallet.address), message),
    message => setTransactionMessageLifetimeUsingBlockhash(blockhash, message),
    message => appendTransactionMessageInstruction(instruction, message),
    compileTransaction,
  );
  const signed = await signWithPhantom(wallet, new Uint8Array(getTransactionEncoder().encode(transaction)), chain);
  const signature = getSignatureFromTransaction(getTransactionDecoder().decode(signed));
  await rpc.sendTransaction(getBase64Decoder().decode(signed) as Base64EncodedWireTransaction, { encoding: 'base64', preflightCommitment: 'confirmed' }).send();
  for (let height = 0n; height <= blockhash.lastValidBlockHeight; height = await rpc.getBlockHeight({ commitment: 'confirmed' }).send()) {
    const { value: [status] } = await rpc.getSignatureStatuses([signature]).send();
    if (status?.err) throw new Error('The transaction failed on-chain');
    if (status && status.confirmationStatus !== 'processed') return signature;
    await new Promise(resolve => setTimeout(resolve, 1500));
  }
  throw new UnconfirmedTransaction(signature);
}
