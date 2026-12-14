#!/usr/bin/env bash
# LOCAL_SIMULATION only: consents to one release as the local co-signer, Anvil's unlocked account 5. On the Compose stack a release
# waits in AWAITING_CO_SIGN until this runs; on Fuji the real co-signer signs from its own wallet instead (docs/fuji-guide.md).
# Usage: scripts/co-sign-local.sh <campaign UUID> <disbursement request UUID>
# The escrow address is read from the backend's public chain endpoint, or given as ESCROW=0x...
set -euo pipefail
[ $# -eq 2 ] || { echo "usage: $0 <campaign UUID> <disbursement request UUID>"; exit 2; }
uuid='^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$'
[[ "$1" =~ $uuid && "$2" =~ $uuid ]] || { echo "both arguments must be UUIDs"; exit 2; }
b32() { echo "0x$(printf '0%.0s' {1..32})${1//-/}"; }
BACKEND="${BACKEND_URL:-http://127.0.0.1:8080}"
ESCROW="${ESCROW:-$(curl -fsS "$BACKEND/api/v1/transparency/chain" | sed -n 's/.*"escrowContract":"\(0x[0-9a-fA-F]\{40\}\)".*/\1/p')}"
[ -n "$ESCROW" ] || { echo "could not read the escrow address from $BACKEND; pass ESCROW=0x..."; exit 1; }
RPC="${RPC_URL:-http://host.docker.internal:8545}"
CO_SIGNER=0x9965507D1a55bcC2695C58ba16FB37d819B0A4dc
cd "$(dirname "$0")/.."
./scripts/forge.sh "[ \"\$(cast chain-id --rpc-url $RPC)\" = 31337 ] || { echo 'refusing: not the local chain 31337'; exit 1; }; \
  cast send $ESCROW 'coSignRelease(bytes32,bytes32)' $(b32 "$1") $(b32 "$2") --rpc-url $RPC --unlocked --from $CO_SIGNER"
