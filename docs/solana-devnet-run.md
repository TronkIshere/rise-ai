# The recorded devnet run

On 2027-01-01 the whole platform ran against Solana devnet: the program, the gateway, the backend with its demo data, and the signing page in a browser. Every signature below is public. All money is simulated.

## What was deployed

| Item | Value |
|---|---|
| Program | [`Fa9njiz2Bu2GqVHd4DYCoTrh1dLF9mHQ1V9Ri1QWy4fV`](https://explorer.solana.com/address/Fa9njiz2Bu2GqVHd4DYCoTrh1dLF9mHQ1V9Ri1QWy4fV?cluster=devnet) |
| rVND mint (Token-2022) | [`2qUnRRbhGLKdiYQ6trfQtghUYoCPaoEjUnHNwwFhva9y`](https://explorer.solana.com/address/2qUnRRbhGLKdiYQ6trfQtghUYoCPaoEjUnHNwwFhva9y?cluster=devnet) |
| Deploy transaction | [`3CfgZJSc…`](https://explorer.solana.com/tx/3CfgZJScSstXxiAmbdBg27gZVtowjphMU2Xy7PR75PgUcocuEKvR1dkZk7V8rzdeQj2cHY7EPLEh45JJAjhD5mGP?cluster=devnet), slot 539501895 |
| Initialize transaction | [`yWbsdXbo…`](https://explorer.solana.com/tx/yWbsdXboyqmVkhqsL4DLWaBNbFVZw9HY15KiKY232Hg76rJVrHgdQSdQNWBgQ49HZy9BzdBDuUw89V1gTJz5Kar?cluster=devnet) |
| Program size | 666,784 bytes, 1.717414275 SOL of rent |
| SHA-256 of the program | `349abfcb4863d7a790ec6acc807c9d7c4271e8bde6cff28421e437ff50ee6581` |

The program dumped from devnet has the same hash as the local build. The role addresses are in [`deployments/devnet.json`](../rise-ai-solana/deployments/devnet.json).

## A release, blocked and then paid

The demo campaign "Laptops and Learning Kits" asks for 40,000,000 VND for its first milestone. The objection window was set to two minutes for this run. Times are UTC. Roles in bold hold their own key; the platform has no copy of it.

| Time | Signed by | Instruction | Compute units | Result | Transaction |
|---|---|---|---|---|---|
| 14:37:33 | Platform (operator) | `open_campaign`: three milestones, 120,000,000 VND planned | 11,270 | Success | [`4zqDX2je…`](https://explorer.solana.com/tx/4zqDX2jezt1wfgZGmBKJp2yTozSJ6j7AsEHFJi7uXtb5UCj4DwvUdifufTPd7f35vPJdQ1wZy7mWH26UwuvtSSwF?cluster=devnet) |
| 14:37:43 | Platform (operator) | `record_contribution`, first of the campaign | 29,176 | Success | [`qmF6soU8…`](https://explorer.solana.com/tx/qmF6soU81QirNQUdWM1CPvTJ1WfjiVKyrCysPEHPXeK7pgH6uEK4b4FcVzdWGQNR35GrGMs3VJ3iMXHDMQSEuHT?cluster=devnet) |
| 14:38:12 | Platform (operator) | `anchor_evidence`: hash of the milestone evidence | 21,613 | Success | [`5PzGMKdw…`](https://explorer.solana.com/tx/5PzGMKdwCWHMm3V1vChrEkUrA5tMsEnX6WQaXhLWRHpodrpDqC4Q1VcPgoEeRRfk2NJgczEZi3xX5ePuwqSc44Uv?cluster=devnet) |
| 14:38:23 | Platform (operator) | `decide_evidence`: accepted | 7,913 | Success | [`22xe4gTB…`](https://explorer.solana.com/tx/22xe4gTBd7Nwkr9iRVigZr7emgtxTQcZzfZbdKV4yrAkWvWfnF3ArGbSZSVdRY7Aj8ApQQr8JeJZ74wJi4chBhAj?cluster=devnet) |
| 14:38:31 | Platform (operator) | `reserve_funds`: 40,000,000 VND for the first milestone | 12,927 | Success | [`3vKvC4CA…`](https://explorer.solana.com/tx/3vKvC4CAqFjvhADrxtiPDZxk7fGyw5m4PyLmtzskHUx31EYwNQTv73RCvovmoged6N6NMJyRcPiKK2ST82oskjWs?cluster=devnet) |
| 14:40:12 | **Co-signer** | `co_sign_release` | 6,285 | Success | [`hcUVsufq…`](https://explorer.solana.com/tx/hcUVsufqfWtQLo2VJpTkb6XeYDqrxkBkVuQbWJr7c6igvcpafHTTJVcdo3FGJDiH7fR6nUezBegb1LH7aWDoWRz?cluster=devnet) |
| 14:40:22 | Platform (approver) | `queue_release`: the objection window opens, until 14:42:21 | 8,555 | Success | [`gRQE8zAP…`](https://explorer.solana.com/tx/gRQE8zAP2qT4RHGQ2bPgBnwsdLgv9i2Z78AQsWzSWBGmaKuwVXHGcPJKz8HvTxFn8wV4LqeS96qshhows34W41j?cluster=devnet) |
| 14:40:29 | **Guardian** | `place_guardian_hold`, inside the window | 14,199 | Success | [`5TxVCChy…`](https://explorer.solana.com/tx/5TxVCChyrVu8d22YnNxFbVBU4gAPPDYuthdPh5hQN1kkhTM74un3TuSC5sEYvyJzPTyufevz3hSmc2AmM1ysRynQ?cluster=devnet) |
| 14:42:31 | Any wallet may (here the approver) | `execute_release`, after the window | 39,206 | **Refused: `MilestoneHeld` (6018)** | [`5tdMWjuT…`](https://explorer.solana.com/tx/5tdMWjuTsinxBGGdxVjsi43cnpBcyVphEzrii7nGHqQA2qQNepdnMGpF9DhB5DbT4PoZfk5BcTbY1WmbkkHbJ1qT?cluster=devnet) |
| 14:44:19 | **Guardian** | `lift_guardian_hold` | 8,169 | Success | [`G3Sw7vAz…`](https://explorer.solana.com/tx/G3Sw7vAzm2VdBsPZNcU1NJ5334ZPUcNYdRChzww8dXKdJ82xMTLUw8AZV9So5cCXcfSQHqVW8kn5HHo5LktvMPZ?cluster=devnet) |
| 14:44:22 | **Guardian** | `attest_reserves` | 4,973 | Success | [`gpo89kqJ…`](https://explorer.solana.com/tx/gpo89kqJ92Awg1SYepLv6Vd1jtYPUPx3WLvDaRWwSrHAJMXXweiisWLtUNEAtxi9Kmf7eSK6Ly4TT4A5Ca3BDFc?cluster=devnet) |
| 14:44:27 | Platform (operator) | `execute_release`: the tokens reach the beneficiary | 45,760 | Success | [`4fiJgJGF…`](https://explorer.solana.com/tx/4fiJgJGFouA6USVnNVjTyPF7SfkpKpz4zFFqnqQSNxomw5kvtKryBUWqbHi6T19Yv6KZNUMFph2TCMJrzV3CYxA2?cluster=devnet) |
| 14:44:31 | Platform (operator) | `record_payout`: hash of the simulated bank reference | 8,494 | Success | [`2eTkbanc…`](https://explorer.solana.com/tx/2eTkbanc8UexSaG3dAWvkSc241kbdaSwu1ZXosuskBcrDd5pxFZizXu9n9e3DLgefBq3CxrUdPpemj981hXi7gnR?cluster=devnet) |
| 14:44:41 | **Beneficiary** | `confirm_receipt` | 3,902 | Success | [`Znikb3vD…`](https://explorer.solana.com/tx/Znikb3vDYzhsRFZSnSSTd2Epk5y1EttTZm5nqwYCwtwCy9nupxfZsN7MJ4nez1FxaipnsLyLg1gwKzk3pcPNpcq?cluster=devnet) |

The refused transaction is the point of the run. The window was over and the co-signer had consented, but the guardian's hold still stopped the money. It was sent without the usual preflight simulation, so that the refusal is on the public record.

## A donor blocks a milestone

A donor of another campaign opened a dispute with a Merkle proof of their own contribution. The guardian closed it on the signing page.

| Time | Signed by | Instruction | Compute units | Result | Transaction |
|---|---|---|---|---|---|
| 14:45:00 | Platform (operator) | `record_contribution` with the donor’s commitment | 23,176 | Success | [`yyJc5XHu…`](https://explorer.solana.com/tx/yyJc5XHumfeSG1WKGkE21pzmNtWMm4eGpb15MZZfmbrGjeJMiAQxFLckSWu5vZV8Ra3fqgFyiD4nJ9zXo4SccfM?cluster=devnet) |
| 14:45:06 | Platform (operator), relaying the donor’s Merkle proof | `open_donor_dispute`: blocks the milestone for up to 7 days | 11,528 | Success | [`2WiM2wyS…`](https://explorer.solana.com/tx/2WiM2wySsHsvhPWrNBsRxeTY8JMTcPjnTEKU2DavSEGBxDQyeX3Zjh6dKoYfRJWkXr7f8Kyz5CKXsuCL18zApLgz?cluster=devnet) |
| 14:45:11 | **Guardian** | `close_donor_dispute` | 8,117 | Success | [`5eFbFZUF…`](https://explorer.solana.com/tx/5eFbFZUFmYzX3pZRkhcTmtcUPbzYfSCPF2SLLT9qBH2N7BtusVd4TyPZBhBRyTpTCfmcrsg8Kv4qMcX3USNFqY2m?cluster=devnet) |

## History anchors

The backend anchored its records on schedule, and the transparency page then showed both as matching.

| Time | Signed by | Instruction | Compute units | Result | Transaction |
|---|---|---|---|---|---|
| 14:43:25 | Platform (operator) | `anchor_history` LEDGER, 17 records | 13,187 | Success | [`29UNiHkR…`](https://explorer.solana.com/tx/29UNiHkRxQK2VTXx3JnoLfE4umv8Ktyb4tfQtjAogtrcdFxeaJ8tSBvoRTfiagKKsTcgyQbntjqycrFy7wwDVDJW?cluster=devnet) |
| 14:43:25 | Platform (operator) | `anchor_history` AUDIT, 146 records | 14,687 | Success | [`pxubmvhh…`](https://explorer.solana.com/tx/pxubmvhhk3WX8zESraSkpij9eDHWbXZpeEQi8mZFQ1knfdHnUVAzjcvYRZc6RULUjPbgioaC6JeJ6nuh871e88t?cluster=devnet) |

## Costs and timings

Measured over all 47 transactions of the program up to 14:45:11 UTC.

- **Fee:** 5,000 lamports (0.000005 SOL) for each transaction with one signature.
- **Operator's total:** 0.021728 SOL for 35 transactions, nearly all of it rent for new accounts.
- **Time:** 4.0 seconds on average from signing until the gateway recorded the transaction as finalized (1.0 to 8.9 seconds, 37 transactions).
- **Expired transactions that had to be signed again:** 0.

| Instruction | Count | Compute units | Rent, lamports (highest) |
|---|---|---|---|
| `anchor_evidence` | 4 | 18,183–24,613 | 1,014,550 |
| `anchor_history` | 2 | 13,187–14,687 | 496,975 |
| `attest_reserves` | 1 | 4,973 | 0 |
| `change_campaign_status` | 1 | 6,028 | 0 |
| `close_donor_dispute` | 1 | 8,117 | 0 |
| `co_sign_release` | 2 | 6,285 | 0 |
| `confirm_receipt` | 1 | 3,902 | 0 |
| `decide_evidence` | 4 | 7,483–7,913 | 0 |
| `execute_release` | 1 | 45,760 | 767,350 |
| `lift_guardian_hold` | 1 | 8,169 | 0 |
| `open_campaign` | 4 | 11,270–14,270 | 1,045,450 |
| `open_dispute` | 1 | 13,773 | 517,575 |
| `open_donor_dispute` | 1 | 11,528 | 558,775 |
| `place_guardian_hold` | 1 | 14,199 | 641,175 |
| `queue_release` | 1 | 8,555 | 0 |
| `record_contribution` | 12 | 23,176–29,176 | 618,000 |
| `record_payout` | 1 | 8,494 | 0 |
| `record_refund` | 1 | 20,205 | 0 |
| `reserve_funds` | 3 | 12,927–15,497 | 867,775 |
| `reserve_refund` | 1 | 13,735 | 579,375 |

## What this run does not show

- The independent parties signed with devnet keypairs through a test wallet that implements the Wallet Standard. The Phantom extension itself was not used.
- While the hold was active, the backend also tried the release seven times. Simulation refused each one, so nothing was sent. The backend has since been changed to wait for the hold without trying; an integration test covers that, not this run.
- One `queue_release` of the demo data is still waiting, as intended: its milestone has an open dispute.
- Two minutes is a demo window. The default is 24 hours (`RISE_SOLANA_RELEASE_DELAY`).
- The public devnet RPC sometimes answers "too many requests". The gateway and the page retry.
