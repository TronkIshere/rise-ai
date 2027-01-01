# rise-ai-solana

The Solana module of Rise AI: an Anchor program that holds a charity campaign's funds under rules nobody can skip, and the gateway service that lets the backend use it.

The platform proposes a release. An **independent co-signer** has to consent. A public **objection window** lets donors and an **independent guardian** stop it. Only then do the funds move, and they can only reach the beneficiary that was fixed when the campaign opened. The platform's own keys cannot skip any of these steps.

> **Devnet and simulated money only.** rVND is a receipt for simulated Vietnamese đồng and has no value. Mainnet is refused by the cluster's genesis hash. The program has had no external security review.

[Deployment](#devnet-deployment) · [Trust model](#trust-model) · [The program](#the-program) · [The gateway](#the-gateway) · [Run on a local validator](#run-on-a-local-validator) · [Deploy your own](#deploy-your-own) · [Devnet run](../docs/solana-devnet-run.md) · [Design decision](../rise-ai-backend/docs/decisions/ADR-010-solana-escrow.md)

## Why Solana

| Solana feature | What Rise AI does with it |
|---|---|
| Program-derived addresses | Every donation, evidence file, request, refund and dispute has its own account, at an address derived from the backend's UUID. An address can be created once, so a command sent twice cannot count twice |
| Token-2022 | rVND carries its name and symbol in the mint itself, without a metadata program. A program address is the only mint authority, so supply changes only through a recorded contribution, refund or approved adjustment |
| Atomic transactions | One transaction opens a whole campaign with up to 32 milestones. One transaction creates the mint, hands over its authority and initializes the escrow |
| Low fee per signature | 5,000 lamports per signature, so each step of each request can be its own public record |
| Finality within seconds | The backend waits for `finalized` before it records a release. It never acts on a result that could still be rolled back |
| Wallet Standard | The guardian, the co-signer and the beneficiary sign from Phantom in the browser. Their keys never pass through the platform |
| Public RPC history | `GET /api/v1/transparency/activity` reads the program's transactions straight from Solana and flags any platform-signed transaction the backend has no record of |

## Devnet deployment

| Item | Value |
|---|---|
| Program `campaign_escrow` | [`Fa9njiz2Bu2GqVHd4DYCoTrh1dLF9mHQ1V9Ri1QWy4fV`](https://explorer.solana.com/address/Fa9njiz2Bu2GqVHd4DYCoTrh1dLF9mHQ1V9Ri1QWy4fV?cluster=devnet) |
| Mint rVND (Token-2022, 2 decimals) | [`2qUnRRbhGLKdiYQ6trfQtghUYoCPaoEjUnHNwwFhva9y`](https://explorer.solana.com/address/2qUnRRbhGLKdiYQ6trfQtghUYoCPaoEjUnHNwwFhva9y?cluster=devnet) |
| Deployed | Slot 539501895, 2027-01-01 |
| Initialization | [`yWbsdXbo…Jz5Kar`](https://explorer.solana.com/tx/yWbsdXboyqmVkhqsL4DLWaBNbFVZw9HY15KiKY232Hg76rJVrHgdQSdQNWBgQ49HZy9BzdBDuUw89V1gTJz5Kar?cluster=devnet): mint, metadata, authority hand-over and escrow in one transaction |
| Binary | SHA-256 `349abfcb4863d7a790ec6acc807c9d7c4271e8bde6cff28421e437ff50ee6581`. A dump from devnet matches the local build |
| Manifest and interface | [`deployments/devnet.json`](deployments/devnet.json) · [`idl/campaign_escrow.json`](idl/campaign_escrow.json) |

Every signature and measurement of the recorded run is in [`docs/solana-devnet-run.md`](../docs/solana-devnet-run.md). No keypair is stored in this repository.

## Trust model

**rVND is a receipt, not money.** Donations are payments into an escrow bank account, simulated in this project. Each confirmed donation mints rVND into the program's vault, one base unit per 0.01 VND. The chain is the ledger of record with rules that enforce themselves. Donors need no wallet.

### Six wallets, three independent parties

| Wallet | Party | Can | Cannot |
|---|---|---|---|
| Admin | Platform | Pause the escrow, rotate the platform's own keys, upgrade the program on devnet | Appoint or replace the guardian or the co-signer |
| Operator | Platform | Open and freeze campaigns, record contributions, evidence decisions, reservations and history anchors, reserve refunds | Queue a release or complete a refund |
| Approver | Platform | Queue a release, complete refunds, settlements and adjustments | Queue before the co-signer consents, or when the same wallet reserved the funds |
| Co-signer | Independent | Consent to one request after checking its evidence | Move funds |
| Guardian | Independent | Hold a milestone for up to 14 days, close a donor dispute early, attest the bank balance | Move funds |
| Beneficiary | Recipient | Confirm that the bank transfer arrived | Be changed after the campaign opens |

The program refuses a guardian or co-signer that is also a platform wallet, or one wallet for both roles. An independent role changes hands only when its current holder and the successor both sign.

### What the program enforces

| Rule | Instruction |
|---|---|
| A release needs accepted evidence, the co-signer's consent and the full objection window, and stops while a dispute or a hold is open | `queue_release`, `execute_release` |
| Released funds go only to the campaign's fixed beneficiary. Anyone may execute a due release; they only pay its fee | `execute_release` |
| A milestone never reserves more than its planned budget | `reserve_funds` |
| A donor can stop a milestone for 7 days with the secret code on the receipt. The platform cannot close that dispute | `open_donor_dispute`, `close_donor_dispute` |
| A hold or a donor dispute ends on time even if the guardian's key is lost: after expiry anyone may close it | `lift_guardian_hold`, `close_donor_dispute` |
| A refund never exceeds what the donation still has, and works during a pause or a freeze | `reserve_refund`, `record_refund` |
| The balance identity of the MySQL ledger holds after every movement | `check_identity` |
| Each anchored history names the root it follows and never shrinks | `anchor_history` |

### What it does not prove

- **That evidence is true.** A hash shows that a file did not change after it was anchored, not that its content is real.
- **That the bank balance is real** beyond the guardian's word and the statement it hashes.
- **That a donation was recorded at all.** The platform records contributions. A donor can compare the on-chain dispute root with the one on the receipt.
- **That the program stays the same.** Whoever holds the upgrade authority can replace it. On devnet that is the admin keypair. Making the program final, or moving the authority to a multisig, is still open.

Both independent roles mean something only if the platform team does not hold them. In the demo the project team created all the wallets, which proves the mechanism and not the independence. Suitable holders are an auditor, a law firm, a university department or a partner charity.

## The program

[`onchain/programs/campaign-escrow`](onchain/programs/campaign-escrow/src), written with Anchor 1.2.2. 30 instructions, by area:

| Area | Instructions | Who signs |
|---|---|---|
| Setup | `initialize`, `set_paused`, `set_platform_signers`, `hand_over_guardian`, `hand_over_co_signer` | Admin. The hand-overs need the role's holder and the successor |
| Campaign | `open_campaign`, `change_campaign_status` | Operator |
| Money in | `record_contribution` | Operator |
| Evidence | `anchor_evidence`, `decide_evidence` | Operator, after an admin decided in the app |
| Release | `reserve_funds`, `cancel_reservation`, `co_sign_release`, `queue_release`, `execute_release`, `record_payout`, `confirm_receipt` | Operator, co-signer, approver, anyone for the execution, beneficiary for the receipt |
| Objection | `open_dispute`, `close_dispute`, `open_donor_dispute`, `close_donor_dispute`, `place_guardian_hold`, `lift_guardian_hold` | Operator, anyone who holds the donor's proof, guardian |
| Money back | `reserve_refund`, `release_refund_reservation`, `record_refund`, `record_settlement_refund`, `record_adjustment` | Operator reserves, approver completes |
| Accountability | `attest_reserves`, `anchor_history` | Guardian, operator |

### One release, step by step

```
reserve_funds ──► co_sign_release ──► queue_release ──► objection window ──► execute_release ──► record_payout ──► confirm_receipt
  operator          co-signer           approver        donor or guardian       anyone              operator         beneficiary
                                     needs evidence      can stop it here     pays only the
                                                                            fixed beneficiary
```

`cancel_reservation` returns the funds to the campaign at any point before the execution.

### Accounts

| Account | Seeds | Size | Rent on devnet |
|---|---|---:|---:|
| `Campaign`, 3 milestones | `campaign`, campaign id | 278 B | 1,045,450 lamports |
| `Campaign`, 32 milestones | `campaign`, campaign id | 1,670 B | 4,629,850 |
| `Contribution` | `contribution`, … | 112 B | 618,000 |
| `Evidence` + `EvidenceHash` | `evidence`, … and `evidence-hash`, … | 113 + 25 B | 1,014,550 |
| `Reservation` | `reservation`, … | 209 B | 867,775 |
| `Refund` | `refund`, … | 97 B | 579,375 |
| `Dispute` / `DonorDispute` | `dispute`, … / `donor-dispute`, … | 73 / 89 B | 517,575 / 558,775 |
| `GuardianHold` | `guardian-hold`, … | 121 B | 641,175 |

Rent is the devnet price of 2,575 lamports per byte, including 128 bytes of overhead per account. The [recorded run](../docs/solana-devnet-run.md#costs-and-timings) paid the same amounts. It is a deposit that stays locked, because the records are the public evidence and the program never closes them.

**Worked example.** A campaign with 3 milestones, 100 donations, 3 evidence files and 3 releases locks 0.0685 SOL and costs the platform 119 signatures, 0.0006 SOL. That is about **0.069 SOL for the whole campaign**, or 0.00062 SOL per donation. It leaves out the fees that the co-signer and the beneficiary pay and the beneficiary's token account, which is created once.

### Donor disputes without a wallet

1. The donor's browser draws a 32-byte secret when the donation is made, and sends only a Merkle root with one leaf per milestone. The platform never sees the secret.
2. `record_contribution` stores that root.
3. To object, the donor pastes the code. The browser derives the proof for one milestone, and the backend relays it. Anyone else can submit the same proof, so the platform cannot suppress it.
4. The milestone stops for 7 days. Each donation can do this once per milestone, and a revealed proof says nothing about the other milestones.

The browser, the backend and the program share one test vector, so the three implementations cannot drift apart unnoticed.

## The gateway

A Spring Boot service on port 8082, and the only place that holds platform keys. It accepts a fixed set of campaign commands from the backend, never a raw transaction, a key or an RPC URL. Every `POST` needs the internal API key.

**Each operation lands exactly once.**

1. The signed transaction, its signature and its last valid block height are stored **before** anything is sent.
2. If the reply is lost, the same bytes are sent again. Solana runs one signature once.
3. A new signature is made only after a **finalized** block is past the old transaction's last valid height and a node that has seen that block does not know the signature. This must be observed twice.
4. A refusal by the program on the first send is final. A refusal of bytes that may already have been broadcast is not, and is checked again.
5. An operator without SOL is reported as `INSUFFICIENT_SOL` and retried, because the command itself is still valid.

**Startup checks.** Each RPC endpoint must prove its cluster with its genesis hash before its first call. The manifest, the program and the configured signers must agree. Without keypairs the gateway runs read-only.

| Endpoint under `/api/v1/solana` | Returns or does |
|---|---|
| `GET /config`, `/reserves`, `/anchors/{kind}/latest` | Roles, mint, latest reserve attestation, latest history root |
| `GET /campaigns/{id}` and `/milestones/{id}`, `/reservations/{id}`, `/payouts/{id}`, `/donor-disputes/{donation}/{milestone}` below it | Current program state |
| `GET /transactions/{operationKey}` | State of one operation |
| `POST /campaigns/{id}/actions/{action}/execute`, `/anchors/{kind}/execute` | Signs and sends one command |

## Independent signing with Phantom

The co-signer, the guardian and the beneficiary use `/independent-signing` in the web app. The page reads the program, shows what the connected wallet may do, builds the transaction and hands it to Phantom. The signed transaction goes straight to Solana and never passes through the backend. Set Phantom to **devnet** (Settings → Developer Settings → Testnet Mode) and give the wallet a little devnet SOL for fees. The recorded run used a test wallet that implements the same Wallet Standard; the Phantom extension itself has not been tried yet.

## Layout

```
rise-ai-solana/
├── onchain/
│   ├── programs/campaign-escrow/   the Anchor program and its LiteSVM tests
│   └── scripts/                    deploy.sh, initialize.mjs
├── idl/campaign_escrow.json        the program's interface, used by the gateway and by tests in both languages
├── deployments/                    one manifest per cluster, no secrets
└── src/                            the gateway (com.riseai.solana)
```

## Tests

| Suite | Command | Result (2027-01-01) |
|---|---|---|
| Program: 23 tests that run the built program in LiteSVM | `cd onchain && anchor build && cargo test` | 23 pass |
| Gateway: 19 instructions against the IDL, transaction recovery, API key | `mvn test` | 31 pass |
| Browser instructions against the same IDL | `cd ../rise-ai-frontend && npm test` | pass |

None of them needs Docker or a validator. The program tests cover each gate of a release, the separation of roles, disputes and holds with their expiry, refunds during a pause, settlement and the largest campaign in one transaction. CI runs the first two on every pull request.

## Run on a local validator

Needs the Solana CLI 4.1.2, Anchor 1.2.2 and Node 22.12 or newer. On Windows, run this part inside WSL.

```bash
# 1. Keypairs, outside the repository
mkdir -p ~/.config/solana/rise-ai && cd ~/.config/solana/rise-ai
for role in program admin operator approver guardian co-signer beneficiary; do
  solana-keygen new --no-bip39-passphrase --outfile $role.json
done

# 2. A validator, in its own terminal. The admin starts with SOL
solana-test-validator --reset --mint "$(solana address -k ~/.config/solana/rise-ai/admin.json)"

# 3. Give the other signers SOL for fees
for role in operator approver guardian co-signer beneficiary; do
  solana transfer "$(solana address -k $role.json)" 5 --allow-unfunded-recipient -k admin.json -u http://127.0.0.1:8899
done

# 4. Build, deploy and initialize (from rise-ai-solana/onchain)
npm ci
bash scripts/deploy.sh local
```

Your `program.json` has its own address, so first run `anchor keys sync` with that keypair copied to `target/deploy/campaign_escrow-keypair.json`.

Then start the gateway from `rise-ai-solana/`:

```bash
export SOLANA_CLUSTER=LOCAL_VALIDATOR SOLANA_RPC_URLS=http://127.0.0.1:8899
export SOLANA_DEPLOYMENT_MANIFEST=deployments/local-validator.json
export SOLANA_OPERATOR_KEYPAIR=~/.config/solana/rise-ai/operator.json SOLANA_APPROVER_KEYPAIR=~/.config/solana/rise-ai/approver.json
export SOLANA_DB_URL=jdbc:mysql://127.0.0.1:3306/solana_gateway SOLANA_DB_USERNAME=... SOLANA_DB_PASSWORD=...
export SOLANA_INTERNAL_API_KEY=...        # the backend sends the same value
mvn spring-boot:run
```

and the backend with `RISE_ESCROW_ENGINE=solana`, `RISE_SOLANA_INTERNAL_API_KEY` and `RISE_SOLANA_BENEFICIARY_ADDRESS`.

## Deploy your own

1. Create the keypairs as above. For Phantom holders, pass `GUARDIAN_ADDRESS` and `CO_SIGNER_ADDRESS` instead of creating those two keypairs.
2. Fund the admin with about 3 devnet SOL at [faucet.solana.com](https://faucet.solana.com). The program itself locks 1.72 SOL. Send the operator and the approver a little for rent and fees.
3. Run `bash scripts/deploy.sh devnet` from `onchain/`. It checks the genesis hash, builds, deploys and initializes, then writes `deployments/devnet.json`. Running it again upgrades the program and keeps the escrow.
4. Point the gateway at the new manifest with `SOLANA_CLUSTER=DEVNET`, or use the Compose profile in [`docs/local-docker-stack.md`](../docs/local-docker-stack.md#with-solana-devnet).

To check a deployment without trusting anybody, dump it and compare the hash with your own build:

```bash
solana program dump Fa9njiz2Bu2GqVHd4DYCoTrh1dLF9mHQ1V9Ri1QWy4fV onchain.so -u devnet
head -c "$(stat -c %s target/deploy/campaign_escrow.so)" onchain.so | sha256sum
sha256sum target/deploy/campaign_escrow.so
```

## Limits

- Devnet and local validators only, with simulated money.
- No external security review. See [P6 in the pending decisions](../docs/decisions-pending.md).
- The operator and the approver are keypair files. Anything beyond devnet needs KMS or HSM keys and a multisig approver.
- 32 milestones per campaign, because one transaction holds 1,232 bytes.
- The public devnet RPC limits requests. Use your own endpoint in `SOLANA_RPC_URLS` for a demo with an audience.

What comes next is in the [roadmap](../docs/ROADMAP.md).
