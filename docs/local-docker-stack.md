# Local Docker stack (whole app)

The root `docker-compose.yml` runs the app on one machine for **local testing only**. Everything is simulated. By default the escrow lives in MySQL. With the `solana` profile the same escrow also runs on Solana devnet.

## What starts

| Service | Port on your machine | Purpose |
|---|---|---|
| `mysql` | not published | MySQL 8.4: databases `rise_ai` (backend) and `solana_gateway` (gateway) |
| `rise-ai-monitoring` | not published | Monitoring service, AI off |
| `rise-ai-backend` | `127.0.0.1:8080` | Spring Boot backend, `prod` profile |
| `rise-ai-frontend` | `127.0.0.1:5174` | React build behind Nginx; `/api` is proxied to the backend |
| `solana-db-init` | one-shot, `solana` profile | Creates the `solana_gateway` database if missing |
| `rise-ai-solana` | `127.0.0.1:8082`, `solana` profile | Gateway that signs as the platform and talks to devnet |

## Run it

Prerequisites: Docker with Compose v2.17 or newer. The first build takes several minutes.

```bash
cp .env.example .env          # then replace every value; .env is git-ignored
docker compose -p rise-ai up -d --build
```

Open http://127.0.0.1:5174. With `RISE_SEED_ENABLED=true` the demo accounts from `rise-ai-backend/docs/demo-credentials.md` exist, with the password you set in `RISE_DEMO_PASSWORD` (the `prod` profile refuses the development default).

```bash
cd rise-ai-frontend && RISE_FE06_BASE_URL=http://127.0.0.1:5174 RISE_FE06_TARGET=docker npm run deploy:smoke
```

## With Solana devnet

1. Deploy the program, or use the deployment in `rise-ai-solana/deployments/devnet.json` if you hold its operator and approver keypairs ([deployment steps](../rise-ai-solana/README.md#deploy-your-own)).
2. In `.env`, set `RISE_ESCROW_ENGINE=solana`, `RISE_SOLANA_INTERNAL_API_KEY`, `RISE_SOLANA_KEY_DIR` and `RISE_SOLANA_BENEFICIARY_ADDRESS`.
3. Start with the profile:

   ```bash
   docker compose -p rise-ai --profile solana up -d --build
   curl -s http://127.0.0.1:5174/api/v1/transparency/chain     # "onChain": true, "network": "DEVNET"
   ```

A release stays `AWAITING_CO_SIGN` until the co-signer signs on `/independent-signing` with Phantom.

To work without the internet, run the services against a local validator instead: see [Run on a local validator](../rise-ai-solana/README.md#run-on-a-local-validator).

## Stop and reset

```bash
docker compose -p rise-ai --profile solana down          # keep data
docker compose -p rise-ai --profile solana down -v       # delete this project's volumes
```

Records already on devnet stay there. A new database gets new ids, so it does not collide with them.

## Limits of this setup

- **Order.** Commands run strictly in order per campaign. The demo seed queues about thirty, which take a few minutes on the public RPC.
- **Rate limiting.** The backend limits per client IP and does not trust `X-Forwarded-For`. Behind the frontend's Nginx, every browser shares one auth bucket (20 requests per minute).
- **Shared database user.** The gateway reuses the `rise_app` MySQL user on its own database (local shortcut).
- **Not a production shape.** It runs the `prod` profile with demo seeding and the simulation path enabled, plain HTTP and no secret manager.
