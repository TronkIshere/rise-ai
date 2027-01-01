// Creates the rVND mint, hands its mint authority to the program and initializes the escrow, all in one transaction,
// then writes the deployment manifest the gateway starts from. Running it again only rewrites the manifest.
//
//   node scripts/initialize.mjs devnet|local
//
// KEY_DIR            admin.json, operator.json, approver.json, and guardian.json and co-signer.json unless given by address
//                    (default ~/.config/solana/rise-ai)
// GUARDIAN_ADDRESS, CO_SIGNER_ADDRESS   use these wallets, for example Phantom accounts, for the independent roles
// MIN_RELEASE_DELAY  shortest objection window in seconds (default 60)
// SOLANA_RPC_URL     default: the cluster's public endpoint
import { readFileSync, writeFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { join } from 'node:path';
import { getCreateAccountInstruction } from '@solana-program/system';
import {
  AuthorityType, extension, getInitializeMetadataPointerInstruction, getInitializeMintInstruction, getInitializeTokenMetadataInstruction, getMintSize,
  getSetAuthorityInstruction, TOKEN_2022_PROGRAM_ADDRESS,
} from '@solana-program/token-2022';
import {
  AccountRole, address, appendTransactionMessageInstructions, createKeyPairSignerFromBytes, createSolanaRpc, createTransactionMessage,
  generateKeyPairSigner, getAddressDecoder, getAddressEncoder, getBase64EncodedWireTransaction, getI64Encoder, getProgramDerivedAddress,
  getSignatureFromTransaction, pipe, setTransactionMessageFeePayerSigner, setTransactionMessageLifetimeUsingBlockhash, signTransactionMessageWithSigners,
} from '@solana/kit';

const DEVNET_GENESIS = 'EtWTRABZaYq6iMfeYKouRu166VU2xqa1wcaWoxPkrZBG';
const PUBLIC_GENESIS = [DEVNET_GENESIS, '5eykt4UsFv8P8NJdTREpY1vzqKqZKvdpKuc147dw2N9d', '4uhcVJyU9pJkvQyS88uRDiswHXSCkY3zQawwpjk2NsNY'];
const SYSTEM_PROGRAM = address('11111111111111111111111111111111');
const UPGRADEABLE_LOADER = address('BPFLoaderUpgradeab1e11111111111111111111111');
const CONFIG_MINT_OFFSET = 8 + 5 * 32;

const clusters = {
  devnet: { name: 'DEVNET', manifest: 'devnet.json', rpc: 'https://api.devnet.solana.com', accepts: genesis => genesis === DEVNET_GENESIS },
  local: { name: 'LOCAL_VALIDATOR', manifest: 'local-validator.json', rpc: 'http://127.0.0.1:8899', accepts: genesis => !PUBLIC_GENESIS.includes(genesis) },
};
const cluster = clusters[process.argv[2]];
if (!cluster) throw new Error('Usage: node scripts/initialize.mjs devnet|local');

const fromHere = path => new URL(path, import.meta.url);
const idl = JSON.parse(readFileSync(fromHere('../../idl/campaign_escrow.json'), 'utf8'));
const program = address(idl.address);
const rpc = createSolanaRpc(process.env.SOLANA_RPC_URL ?? cluster.rpc);
if (!cluster.accepts(await rpc.getGenesisHash().send())) throw new Error('This RPC endpoint does not serve ' + cluster.name);

const keyDirectory = process.env.KEY_DIR ?? join(homedir(), '.config/solana/rise-ai');
const wallet = role => createKeyPairSignerFromBytes(Uint8Array.from(JSON.parse(readFileSync(join(keyDirectory, role + '.json'), 'utf8'))));
const pda = async (owner, ...seeds) => (await getProgramDerivedAddress({ programAddress: owner, seeds }))[0];
const config = await pda(program, 'config');

async function initialize() {
  const admin = await wallet('admin');
  const independent = async (role, given) => given ? address(given) : (await wallet(role)).address;
  const roles = [
    (await wallet('operator')).address,
    (await wallet('approver')).address,
    await independent('guardian', process.env.GUARDIAN_ADDRESS),
    await independent('co-signer', process.env.CO_SIGNER_ADDRESS),
  ];
  const mint = await generateKeyPairSigner();
  const pointer = extension('MetadataPointer', { authority: admin.address, metadataAddress: mint.address });
  const metadata = { name: 'Rise AI simulated VND', symbol: 'rVND', uri: '' };
  const space = BigInt(getMintSize([pointer]));
  const fullSpace = BigInt(getMintSize([pointer, extension('TokenMetadata', {
    updateAuthority: admin.address, mint: mint.address, ...metadata, additionalMetadata: new Map() })]));
  const readonly = account => ({ address: account, role: AccountRole.READONLY });
  const writable = account => ({ address: account, role: AccountRole.WRITABLE });
  const initializeEscrow = {
    programAddress: program,
    accounts: [
      { address: admin.address, role: AccountRole.WRITABLE_SIGNER, signer: admin }, writable(config), readonly(mint.address),
      writable(await pda(program, 'vault')), readonly(program), readonly(await pda(UPGRADEABLE_LOADER, getAddressEncoder().encode(program))),
      readonly(TOKEN_2022_PROGRAM_ADDRESS), readonly(SYSTEM_PROGRAM),
    ],
    data: Uint8Array.from([
      ...idl.instructions.find(({ name }) => name === 'initialize').discriminator,
      ...roles.flatMap(role => [...getAddressEncoder().encode(role)]),
      ...getI64Encoder().encode(BigInt(process.env.MIN_RELEASE_DELAY ?? 60)),
    ]),
  };
  const rent = await rpc.getMinimumBalanceForRentExemption(fullSpace).send();
  const { value: blockhash } = await rpc.getLatestBlockhash().send();
  const transaction = await signTransactionMessageWithSigners(pipe(
    createTransactionMessage({ version: 0 }),
    message => setTransactionMessageFeePayerSigner(admin, message),
    message => setTransactionMessageLifetimeUsingBlockhash(blockhash, message),
    message => appendTransactionMessageInstructions([
      // The metadata grows the account after the mint exists, so the rent is paid up front for its final size.
      getCreateAccountInstruction({ payer: admin, newAccount: mint, space, programAddress: TOKEN_2022_PROGRAM_ADDRESS,
        lamports: rent }),
      getInitializeMetadataPointerInstruction({ mint: mint.address, authority: admin.address, metadataAddress: mint.address }),
      getInitializeMintInstruction({ mint: mint.address, decimals: 2, mintAuthority: admin.address }),
      getInitializeTokenMetadataInstruction({ metadata: mint.address, updateAuthority: admin.address, mint: mint.address, mintAuthority: admin, ...metadata }),
      getSetAuthorityInstruction({ owned: mint.address, owner: admin, authorityType: AuthorityType.MintTokens, newAuthority: config }),
      initializeEscrow,
    ], message),
  ));
  const signature = getSignatureFromTransaction(transaction);
  await rpc.sendTransaction(getBase64EncodedWireTransaction(transaction), { encoding: 'base64' }).send();
  for (let attempt = 0; attempt < 40; attempt++) {
    const { value: [status] } = await rpc.getSignatureStatuses([signature]).send();
    if (status?.err) throw new Error('Initialization failed: ' + JSON.stringify(status.err, (_, value) => typeof value === 'bigint' ? Number(value) : value));
    if (status?.confirmationStatus === 'finalized') return;
    await new Promise(resolve => setTimeout(resolve, 1000));
  }
  throw new Error('Not finalized yet; run this script again. Signature: ' + signature);
}

const readConfig = async () => (await rpc.getAccountInfo(config, { encoding: 'base64', commitment: 'finalized' }).send()).value;
if (!await readConfig()) await initialize();

// The oldest transaction of the config account is its initialization. One page holds the newest 1,000.
let first;
for (let page; !page || page.length === 1000; first = page.at(-1) ?? first) {
  page = await rpc.getSignaturesForAddress(config, { commitment: 'finalized', before: first?.signature }).send();
}
const manifest = {
  cluster: cluster.name,
  programId: program,
  mint: getAddressDecoder().decode(Buffer.from((await readConfig()).data[0], 'base64'), CONFIG_MINT_OFFSET),
  programVersion: idl.metadata.version,
  deployedAt: new Date(Number(first.blockTime) * 1000).toISOString(),
  initializeSignature: first.signature,
};
writeFileSync(fromHere('../../deployments/' + cluster.manifest), JSON.stringify(manifest, null, 2) + '\n');
console.log(manifest);
