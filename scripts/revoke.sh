#!/usr/bin/env bash
# Second freeze layer: fully revokes the listed accounts' trustlines with the issuer's two revoke
# signers, after case_freeze has frozen them under an open case. A contract freeze leaves
# "authorized to maintain liabilities", so existing DEX offers can still fill; a full revoke
# pulls those offers and redeems pool shares into claimable balances the holder can't claim.
# Usage: scripts/revoke.sh rules/archive/<sha256>.json <case_id> <account>...
set -euo pipefail
cd "$(dirname "$0")/.."

RULES=${1:?usage: scripts/revoke.sh rules/archive/<sha256>.json <case_id> <account>...}
RULES=$(node scripts/v1-policy.mjs "$RULES")
CASE=${2:?case id}
shift 2
[ $# -gt 0 ] || { echo "no accounts" >&2; exit 1; }
export STELLAR_RPC_URL=https://soroban-testnet.stellar.org
export STELLAR_NETWORK_PASSPHRASE="Test SDF Network ; September 2015"
HORIZON=https://horizon-testnet.stellar.org
P=rb
J=$(jq -r .jurisdiction "$RULES")
DEP=$(jq -c --arg j "$J" '[.[] | select(.jurisdiction == $j and ((.abi_version // 1) == 1))] | last // empty' deployments/testnet.json)
[ -n "$DEP" ] || { echo "No v1 deployment for $J" >&2; exit 1; }
CF=$(jq -r .contracts.case_freeze <<<"$DEP")
ISSUER=$(jq -r .issuer <<<"$DEP")
ASSET=$(jq -r .asset <<<"$DEP")

# Only accounts this case froze. The revoke signers sit outside case_freeze, so this check is
# the script's; the watcher sees every revoke as a token event.
for a in "$@"; do
  BY=$(stellar contract invoke --id "$CF" --source "$P-officer" --send no -- frozen_by --account "$a")
  [ "$BY" = "\"$CASE\"" ] || [ "$BY" = "$CASE" ] || { echo "$a is not frozen by case $CASE (frozen_by: $BY)" >&2; exit 1; }
done

# Only classic accounts with a trustline have one to revoke. A contract balance has no offers or
# pool shares, and an account without a trustline gets an unauthorized one when it adds it.
HAS=()
for a in "$@"; do
  if [[ $a == G* ]] && curl -s "$HORIZON/accounts/$a" | jq -e --arg c "${ASSET%%:*}" --arg i "$ISSUER" \
      'any(.balances[]?; .asset_code == $c and .asset_issuer == $i)' >/dev/null; then
    HAS+=("$a")
  else
    echo "skipping $a: no trustline to revoke" >&2
  fi
done
[ ${#HAS[@]} -gt 0 ] || exit 0
set -- "${HAS[@]}"

# One transaction for every account, so none is revoked later than the others.
TX=$(stellar tx new set-trustline-flags --source "$ISSUER" --trustor "$1" --asset "$ASSET" \
  --clear-authorize --clear-authorize-to-maintain-liabilities --build-only)
for a in "${@:2}"; do
  TX=$(stellar tx op add set-trustline-flags --source-account "$ISSUER" --trustor "$a" --asset "$ASSET" \
    --clear-authorize --clear-authorize-to-maintain-liabilities <<<"$TX")
done
TX=$(stellar tx decode <<<"$TX" | jq -c --arg m "case $CASE" '.tx.tx.memo = {text: $m} | .tx.tx.fee = 200 * (.tx.tx.operations | length)' | stellar tx encode)
stellar tx sign --sign-with-key "$P-revoke-a" <<<"$TX" | stellar tx sign --sign-with-key "$P-revoke-b" | stellar tx send >/dev/null
echo "revoked ${#} trustline(s) under case $CASE"

# Claimable balances these accounts created before the freeze can still be claimed by an
# authorized claimant. List them so the officer can add those claimants to the case.
for a in "$@"; do
  curl -s "$HORIZON/claimable_balances?sponsor=$a&asset=$ASSET&limit=200" \
    | jq -r --arg a "$a" '._embedded.records[] | "warning: claimable balance \(.id) from \($a) (\(.amount)) claimable by \([.claimants[].destination] | join(","))"' >&2
done
