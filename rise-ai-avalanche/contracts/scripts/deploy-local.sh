#!/usr/bin/env bash
# One-command LOCAL_SIMULATION deployment against an Anvil node using Anvil's UNLOCKED account (no key is passed or stored).
# Usage: OPERATOR=<addr> APPROVER=<addr> [GUARDIAN=<addr>] [CO_SIGNER=<addr>] [MIN_RELEASE_DELAY=60] scripts/deploy-local.sh http://host.docker.internal:8545
# GUARDIAN defaults to Anvil account 4 and CO_SIGNER to Anvil account 5; both play independent parties locally.
set -euo pipefail
RPC="${1:?usage: OPERATOR=<addr> APPROVER=<addr> scripts/deploy-local.sh <anvil rpc url>}"
: "${OPERATOR:?}" "${APPROVER:?}"
GUARDIAN="${GUARDIAN:-0x15d34AAf54267DB7D7c367839AAf71A00a2C6A65}"
CO_SIGNER="${CO_SIGNER:-0x9965507D1a55bcC2695C58ba16FB37d819B0A4dc}"
cd "$(dirname "$0")/.."
DOCKER_EXTRA="-e DEPLOY_ENVIRONMENT=LOCAL_SIMULATION -e OPERATOR=$OPERATOR -e APPROVER=$APPROVER -e GUARDIAN=$GUARDIAN -e CO_SIGNER=$CO_SIGNER -e MIN_RELEASE_DELAY=${MIN_RELEASE_DELAY:-60}" \
  ./scripts/forge.sh "forge script script/Deploy.s.sol --rpc-url $RPC --unlocked --sender 0xf39Fd6e51aad88F6F4ce6aB8827279cffFb92266 --broadcast"
echo "manifest: deployments/LOCAL_SIMULATION.json"
