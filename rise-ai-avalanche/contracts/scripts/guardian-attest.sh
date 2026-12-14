#!/bin/sh
# Prepares the guardian's weekly reserve attestation. Signs nothing: it reads the escrow, hashes the bank statement and prints the
# `cast send` command the guardian runs with their own key. Usage, from contracts/:
#   sh scripts/guardian-attest.sh <bank balance in VND> <statement file> [period YYYYMMDD, default today]
# With Docker: bash scripts/forge.sh "sh scripts/guardian-attest.sh 135000000 statements/2026-12-14.pdf"
# statementHash is the file's SHA-256, so anyone holding the published statement can recompute it with `sha256sum`.
set -eu
RPC="${FUJI_RPC:-https://api.avax-test.network/ext/bc/C/rpc}"
M="${MANIFEST:-deployments/AVALANCHE_FUJI.json}"
[ $# -ge 2 ] || { echo "usage: $0 <bank balance VND> <statement file> [period YYYYMMDD]"; exit 2; }
BALANCE_VND="$1"; STATEMENT="$2"; PERIOD="${3:-$(date -u +%Y%m%d)}"
case "$BALANCE_VND" in ''|*[!0-9]*) echo "bank balance must be whole VND, digits only"; exit 2;; esac
case "$PERIOD" in [0-9][0-9][0-9][0-9][0-9][0-9][0-9][0-9]) ;; *) echo "period must be YYYYMMDD"; exit 2;; esac
[ -f "$STATEMENT" ] || { echo "no such statement file: $STATEMENT"; exit 2; }

field() { sed -n "s/.*\"$1\": *\"\{0,1\}\([^\",]*\)\"\{0,1\}.*/\1/p" "$M" | head -n 1; }
ESCROW=$(field escrow); GUARDIAN=$(field guardian)
call() { cast call --rpc-url "$RPC" "$ESCROW" "$@" | sed 's/ .*//'; }

BALANCE=$(( BALANCE_VND * 100 ))   # rVND base units are hundredths of a VND
HASH="0x$(sha256sum "$STATEMENT" | cut -d' ' -f1)"
HELD=$(call 'totalHeld()(uint256)')
LAST=$(cast call --rpc-url "$RPC" "$ESCROW" 'getReserveAttestation()((uint64,uint64,address,uint256,uint256,bytes32))' | sed 's/^(\([0-9]*\).*/\1/')

echo "escrow           $ESCROW"
echo "guardian         $GUARDIAN"
echo "period           $PERIOD (last attested: $LAST)"
echo "bank balance     $BALANCE_VND VND = $BALANCE base units"
echo "escrow holds     $HELD base units"
echo "statement sha256 $HASH"
[ "$PERIOD" -gt "$LAST" ] || { echo "STOP: period must be greater than the last attested period"; exit 1; }
if [ "$BALANCE" -lt "$HELD" ]; then echo "NOTE: the bank holds less than the escrow; this attestation will show a public reserve gap"; fi
echo
echo "Run with the guardian's own key (it is never needed here):"
echo "cast send $ESCROW 'attestReserves(uint64,uint256,bytes32)' $PERIOD $BALANCE $HASH --rpc-url $RPC --account <guardian keystore>"
echo
echo "Or in MetaMask: https://testnet.snowtrace.io/address/$ESCROW/contract/43113/writeContract , connect the guardian account,"
echo "attestReserves: period=$PERIOD  bankBalance=$BALANCE  statementHash=$HASH"
