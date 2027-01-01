#!/usr/bin/env bash
# Builds and deploys (or upgrades) the program, then initializes the escrow.
#   scripts/deploy.sh devnet|local
# KEY_DIR holds program.json (the program's address) and admin.json (pays, and is the upgrade authority).
set -euo pipefail
cd "$(dirname "$0")/.."

case "${1:-}" in
  devnet) url="${SOLANA_RPC_URL:-https://api.devnet.solana.com}" ;;
  local) url="${SOLANA_RPC_URL:-http://127.0.0.1:8899}" ;;
  *) echo "Usage: $0 devnet|local" >&2; exit 2 ;;
esac
devnet_genesis=EtWTRABZaYq6iMfeYKouRu166VU2xqa1wcaWoxPkrZBG
genesis="$(solana genesis-hash --url "$url")"
if [[ "$1" == devnet && "$genesis" != "$devnet_genesis" ]] || [[ "$1" == local && "$url" != http://127.0.0.1:* ]]; then
  echo "Refusing to deploy: $1 was asked for, but the endpoint serves another cluster." >&2
  exit 1
fi

keys="${KEY_DIR:-$HOME/.config/solana/rise-ai}"
anchor build
cp target/idl/campaign_escrow.json ../idl/campaign_escrow.json
solana program deploy target/deploy/campaign_escrow.so --url "$url" --program-id "$keys/program.json" \
  --keypair "$keys/admin.json" --upgrade-authority "$keys/admin.json"
node scripts/initialize.mjs "$1"
