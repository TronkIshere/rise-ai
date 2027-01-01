# Phase 3 — Solana escrow (IMPLEMENTED, opt-in, devnet only)

The escrow rules run in an Anchor program on Solana. MySQL keeps the ledger and everything people read. Nothing here handles real money, and mainnet is refused. The decision and its trade-offs are in [ADR-010](decisions/ADR-010-solana-escrow.md); the program, the gateway and the deployment are in [`rise-ai-solana/README.md`](../../rise-ai-solana/README.md).

## Source of truth

| Data | Source of truth |
|---|---|
| rVND held, releases, refunds, disputes, holds, consents | The program's accounts on Solana |
| Campaign text, milestones, evidence metadata, reviews, users | MySQL |
| Ledger rows | MySQL, mirrored on chain by `chain_commands` |

## How the backend uses it

| Part | Where |
|---|---|
| Engine selection, `rise.escrow.engine=simulated\|solana` (default `simulated`) | `application.yml`, `SolanaEscrowProperties` |
| `SolanaEscrowEngine` keeps every rule of `SimulatedEscrowEngine` and queues the matching program call in the same database transaction | `service/impl/SolanaEscrowEngine` |
| Command outbox: strictly in order per campaign, sent outside business transactions | `chain_commands`, `ChainCommandRelay` |
| Gateway client, with an internal API key | `client/SolanaGatewayClient` |
| History anchoring: Merkle roots of the ledger, the audit log and the findings | `chain_anchors`, `ChainAnchorRelay` |
| Public view of the chain | `/api/v1/transparency/*` |
| Public read-only mode: no HTTP mutation, background job or chain dispatch | `rise.solana.read-only`, `PublicReadOnlyFilter` |

A release becomes RELEASED in MySQL only after `execute_release` is finalized, which needs accepted evidence, the co-signer's consent, the end of the objection window, and no open dispute or hold.

## Must not change

- Controllers and entities hold no blockchain logic.
- No RPC or gateway call runs inside a database transaction.
- AI and monitoring hold no key and no role in the program.

## Still open

- External security review of the program (`docs/decisions-pending.md`, P6).
- KMS or HSM keys and a multisig approver before any use beyond devnet.
