#!/usr/bin/env bash
# Runs the Rulebook demo on testnet against the deployment from scripts/deploy.sh.
# Usage: scripts/demo.sh rules/archive/<sha256>.json
set -euo pipefail
cd "$(dirname "$0")/.."

RULES=${1:?usage: scripts/demo.sh rules/archive/<sha256>.json}
RULES=$(node scripts/v1-policy.mjs "$RULES")
AUTH=$(node scripts/v1-policy.mjs "$RULES" --demo-authorities)
BOTH=$(jq -er .both <<<"$AUTH")
FREEZE_ONLY=$(jq -er .freezeOnly <<<"$AUTH")
export STELLAR_RPC_URL=https://soroban-testnet.stellar.org
export STELLAR_NETWORK_PASSPHRASE="Test SDF Network ; September 2015"
P=rb
J=$(jq -r .jurisdiction "$RULES")
DEP=$(jq -c --arg j "$J" '[.[] | select(.jurisdiction == $j and ((.abi_version // 1) == 1))] | last // empty' deployments/testnet.json)
[ -n "$DEP" ] || { echo "no $J deployment; run scripts/deploy.sh $RULES first" >&2; exit 1; }
CF=$(jq -r .contracts.case_freeze <<<"$DEP")
ESCROW=$(jq -r .contracts.p2p_escrow <<<"$DEP")
TOKEN=$(jq -r .token <<<"$DEP")

pub() { stellar keys public-key "$P-$1"; }
OFFICER=$(pub officer); TARGET=$(pub target); SELLER=$(pub seller); BUYER=$(pub buyer)

ERR=$(mktemp)
call() { stellar contract invoke "$@" 2>"$ERR" || { cat "$ERR" >&2; exit 1; }; }
expect_fail() {
  local code=$1; shift
  if stellar contract invoke "$@" 2>"$ERR" >/dev/null; then echo "UNEXPECTED SUCCESS: $*" >&2; exit 1; fi
  grep -q "Error(Contract, #$code)" "$ERR" || { echo "expected #$code" >&2; cat "$ERR" >&2; exit 1; }
  echo "  rejected as expected: Error(Contract, #$code)"
}
officer() { call --id "$CF" --source "$P-officer" -- "$@" >/dev/null; }
balance() { call --id "$TOKEN" --source "$P-buyer" --send no -- balance --id "$1" | tr -d '"'; }

BASE=$(date +%s)   # case IDs BASE and BASE+1, so reruns don't collide
REF=$(printf 'demo-order-%s' "$BASE" | shasum -a 256 | cut -c1-64)

echo "Case A ($BASE, $BOTH): open and freeze two accounts in one call, revoke both, claw back 100, unfreeze, close"
officer open_case_and_freeze --officer "$OFFICER" --case_id "$BASE" --authority "$BOTH" --reference_hash "$REF" \
  --accounts "[\"$TARGET\",\"$BUYER\"]"
scripts/revoke.sh "$RULES" "$BASE" "$TARGET" "$BUYER"
echo "  onboarding can't lift a case freeze:"
expect_fail 9 --id "$CF" --source "$P-officer" -- authorize --officer "$OFFICER" --account "$TARGET"
officer clawback --officer "$OFFICER" --case_id "$BASE" --account "$TARGET" --amount 1000000000
officer unfreeze --officer "$OFFICER" --case_id "$BASE" --account "$TARGET"
officer unfreeze --officer "$OFFICER" --case_id "$BASE" --account "$BUYER"
officer close_case --officer "$OFFICER" --case_id "$BASE"
echo "  target balance: $(balance "$TARGET")"

B=$((BASE + 1))
echo "Case B ($B, $FREEZE_ONLY): freeze allowed, clawback refused"
officer open_case --officer "$OFFICER" --case_id "$B" --authority "$FREEZE_ONLY" --reference_hash "$REF"
officer freeze --officer "$OFFICER" --case_id "$B" --account "$TARGET"
expect_fail 5 --id "$CF" --source "$P-officer" -- clawback --officer "$OFFICER" --case_id "$B" --account "$TARGET" --amount 1
officer unfreeze --officer "$OFFICER" --case_id "$B" --account "$TARGET"
officer close_case --officer "$OFFICER" --case_id "$B"

if [ "$ESCROW" != null ]; then
  echo "Trade 1: escrow 50, attester signs, release, replay refused"
  EXP=$(( $(date +%s) + 3600 ))
  ID=$(call --id "$ESCROW" --source "$P-seller" -- open_trade --seller "$SELLER" --buyer "$BUYER" --amount 500000000 --expiry "$EXP" | tr -d '"')
  MSG=$(call --id "$ESCROW" --source "$P-buyer" --send no -- release_message --trade_id "$ID" | tr -d '"')
  OUT=$(stellar keys secret "$P-attester" | node packages/watcher/src/attest.ts --rules "$RULES" \
    --contract "$ESCROW" --trade "$ID" --buyer "$BUYER" --expiry "$EXP" --expected "$MSG")
  ATT=$(jq -r .attestation <<<"$OUT"); SIG=$(jq -r .signature <<<"$OUT")
  call --id "$ESCROW" --source "$P-buyer" -- release --trade_id "$ID" --attestation "$ATT" --signature "$SIG" >/dev/null
  echo "  trade $ID released; buyer balance: $(balance "$BUYER")"
  expect_fail 4 --id "$ESCROW" --source "$P-buyer" -- release --trade_id "$ID" --attestation "$ATT" --signature "$SIG"

  echo "Trade 2: short expiry, then refund"
  EXP=$(( $(date +%s) + 60 ))
  ID=$(call --id "$ESCROW" --source "$P-seller" -- open_trade --seller "$SELLER" --buyer "$BUYER" --amount 100000000 --expiry "$EXP" | tr -d '"')
  sleep 75
  call --id "$ESCROW" --source "$P-buyer" -- refund --trade_id "$ID" >/dev/null
  echo "  trade $ID refunded; seller balance: $(balance "$SELLER")"

  C=$((BASE + 2))
  echo "Trade 3 and case C ($C, $BOTH): seize one escrowed trade without touching others"
  EXP=$(( $(date +%s) + 3600 ))
  ID=$(call --id "$ESCROW" --source "$P-seller" -- open_trade --seller "$SELLER" --buyer "$BUYER" --amount 200000000 --expiry "$EXP" | tr -d '"')
  officer open_case --officer "$OFFICER" --case_id "$C" --authority "$BOTH" --reference_hash "$REF"
  officer seize --officer "$OFFICER" --case_id "$C" --escrow "$ESCROW" --trade_id "$ID"
  officer close_case --officer "$OFFICER" --case_id "$C"
  echo "  trade $ID seized; escrow balance: $(balance "$ESCROW")"
fi

echo "Demo complete. Run: (cd packages/watcher && npm run once)"
