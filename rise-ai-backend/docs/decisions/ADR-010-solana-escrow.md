# ADR-010 — Solana escrow

## Status
Accepted by the project owner (2027-01-01), for Solana devnet and local validators only.

## Context
The escrow rules must hold even against the platform, so they run on chain. The business rules, the MySQL ledger and the backend's `EscrowEngine` boundary (ADR-003) stay as they are. Three properties of Solana shape the design: state lives in accounts that each transaction names up front, a transaction holds 1,232 bytes, and a signed transaction expires with its blockhash after about a minute.

## Decision
- **One Anchor program, `campaign_escrow`.** It holds the escrow, the token supply and the history anchors. rVND is a Token-2022 mint with 2 decimals whose only mint authority is a program address. Every recorded contribution mints into the vault; every refund burns from it. There is no treasury wallet.
- **Every record is a program-derived account** whose address comes from the backend's UUID. An address can be created once, so a command sent twice cannot count twice.
- **Milestones are stored inside the campaign account**, at most 32, so that one atomic transaction opens a whole campaign.
- **A separate gateway service** (`rise-ai-solana/`, Spring Boot) holds the platform keypairs. The backend reaches it over HTTP with an internal key and never sees a keypair or an RPC URL with a secret.
- **The gateway stores every signature before it sends the transaction.** It signs again only when a finalized block height is past the old transaction's last valid height and the node does not know the signature, checked twice. The backend acts on finalized results only.
- **Three platform wallets:** admin, operator and approver. They take over the duties of the earlier pauser, anchorer and relayer. The gateway holds only the operator and the approver.
- **The guardian, the co-signer and the beneficiary sign in the browser with Phantom**, on `/independent-signing`. The page builds the transaction, the wallet signs it, and it goes straight to Solana. The platform cannot sign for them, and the program refuses a guardian or co-signer that is also a platform wallet.
- **Keypair files on devnet.** They stay outside the repository. This is a testnet exception: anything beyond devnet needs KMS or HSM keys and a multisig approver.
- **Mainnet is refused** by genesis hash in the gateway and in the deployment scripts.

## Alternatives
- An EVM layer on Solana, such as Neon: rejected, it uses none of Solana's account model or token features.
- Squads multisig for approvals: postponed. The program accepts any wallet address, so the approver can become a multisig later without a program change.
- A dApp for donors: rejected. Donors need no wallet. They keep a secret code that lets them object on chain through the relayed request.

## Consequences
- **The public API changes in a non-additive way.** `/api/v1/transparency/*` returns `programAddress`, `mintAddress`, `slot` and signatures in place of contract addresses, `chainId` and `blockNumber`. The OpenAPI snapshot is regenerated and the frontend moves in the same change.
- **Chain history does not carry over.** A database that already holds chain commands from another network cannot be reused. Start with an empty one.
- **Whoever holds the upgrade authority can replace the program.** On devnet that is the admin keypair. Making the program final, or giving the authority to a multisig, removes this trust and is still open.
- Each record locks a small rent deposit in SOL, paid by the platform. The program never closes records, because they are the public evidence.
- The program has no external security review (`docs/decisions-pending.md`, P6).
