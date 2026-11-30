#!/usr/bin/env bash
# Second freeze layer: fully revokes the listed accounts' trustlines with the issuer's two revoke
# signers, after case_freeze has frozen them under an open case. A contract freeze leaves
# "authorized to maintain liabilities", so existing DEX offers can still fill; a full revoke
# pulls those offers and redeems pool shares into claimable balances the holder can't claim.
# Usage: scripts/revoke.sh rules/<cc>.json <case_id> <account>...
set -euo pipefail
cd "$(dirname "$0")/.."

RULES=${1:?usage: scripts/revoke.sh rules/<cc>.json <case_id> <account>...}
CASE=${2:?case id}
shift 2
[ $# -gt 0 ] || { echo "no accounts" >&2; exit 1; }
export STELLAR_RPC_URL=https://soroban-testnet.stellar.org
export STELLAR_NETWORK_PASSPHRASE="Test SDF Network ; September 2015"
HORIZON=https://horizon-testnet.stellar.org
P=rb
J=$(jq -r .jurisdiction "$RULES")
DEP=$(jq -ce --arg j "$J" '.[] | select(.jurisdiction == $j)' deployments/testnet.json)
CF=$(jq -er .contracts.case_freeze <<<"$DEP")
ISSUER=$(jq -er .issuer <<<"$DEP")
ASSET=$(jq -er .asset <<<"$DEP")
HOLD_VERSION=$(jq -er '.case_hold_version // 1' <<<"$DEP")

# The issuer acts outside the contract. Check the case and each hold before building the transaction.
stellar contract invoke --id "$CF" --source "$P-officer" --send no -- get_case --case_id "$CASE" \
  | jq -e '.open == true' >/dev/null
for a in "$@"; do
  case "$HOLD_VERSION" in
    1) # Earlier testnet contracts retain one case ID per account.
      BY=$(stellar contract invoke --id "$CF" --source "$P-officer" --send no -- frozen_by --account "$a")
      [[ $BY == "\"$CASE\"" || $BY == "$CASE" ]] || { echo "no hold for $a in case $CASE" >&2; exit 1; } ;;
    2)
      HELD=$(stellar contract invoke --id "$CF" --source "$P-officer" --send no -- has_hold --case_id "$CASE" --account "$a")
      [ "$HELD" = true ] || { echo "no hold for $a in case $CASE" >&2; exit 1; } ;;
    *) echo "unknown case hold version: $HOLD_VERSION" >&2; exit 1 ;;
  esac
done

# Only classic accounts with a trustline have one to revoke. A contract balance has no offers or
# pool shares, and an account without a trustline gets an unauthorized one when it adds it.
HAS=()
body=$(mktemp)
trap 'rm -f "$body"' EXIT
for a in "$@"; do
  [[ $a == C* ]] && continue
  [[ $a == G* ]] || { echo "unsupported account: $a" >&2; exit 1; }
  status=$(curl -sS --max-time 20 -o "$body" -w '%{http_code}' "$HORIZON/accounts/$a")
  case "$status" in
    200)
      present=$(jq -sr --arg a "$a" --arg c "${ASSET%%:*}" --arg i "$ISSUER" '
        def known_balance:
          if .asset_type == "native" or .asset_type == "liquidity_pool_shares"
          then .asset_code == null and .asset_issuer == null
          else (.asset_type == "credit_alphanum4" or .asset_type == "credit_alphanum12")
            and (.asset_code | test("^[[:alnum:]]{1,12}$")) and (.asset_issuer | test("^G[A-Z2-7]{55}$"))
          end;
        if length == 1 and (.[0] | .account_id == $a and (.balances | type) == "array"
          and any(.balances[]; .asset_type == "native") and all(.balances[]; known_balance))
        then any(.[0].balances[]; .asset_code == $c and .asset_issuer == $i)
        else error("invalid Horizon account response for " + $a) end' "$body")
      if [ "$present" = true ]; then HAS+=("$a"); fi ;;
    404)
      jq -se 'length == 1 and (.[0] | .status == 404 and .type == "https://stellar.org/horizon-errors/not_found")' \
        "$body" >/dev/null || { echo "unconfirmed Horizon 404 for $a" >&2; exit 1; } ;;
    *) echo "Horizon account lookup for $a returned HTTP $status; revoke aborted" >&2; exit 1 ;;
  esac
done
# One transaction for every account, so none is revoked later than the others.
if [ ${#HAS[@]} -gt 0 ]; then
  TX=$(stellar tx new set-trustline-flags --source "$ISSUER" --trustor "${HAS[0]}" --asset "$ASSET" \
    --clear-authorize --clear-authorize-to-maintain-liabilities --build-only)
  for a in "${HAS[@]:1}"; do
    TX=$(stellar tx op add set-trustline-flags --source-account "$ISSUER" --trustor "$a" --asset "$ASSET" \
      --clear-authorize --clear-authorize-to-maintain-liabilities <<<"$TX")
  done
  TX=$(stellar tx decode <<<"$TX" | jq -c --arg m "case $CASE" '.tx.tx.memo = {text: $m} | .tx.tx.fee = 200 * (.tx.tx.operations | length)' | stellar tx encode)
  stellar tx sign --sign-with-key "$P-revoke-a" <<<"$TX" | stellar tx sign --sign-with-key "$P-revoke-b" | stellar tx send >/dev/null
  echo "revoked ${#HAS[@]} trustline(s) under case $CASE"
else
  echo "no existing trustlines to revoke"
fi

# Sponsored balances can outlive their sponsor's trustline.
for a in "$@"; do
  [[ $a == G* ]] || continue
  cursor=""
  while true; do
    curl -fsS --max-time 20 -o "$body" "$HORIZON/claimable_balances?sponsor=$a&asset=$ASSET&limit=200&order=asc${cursor:+&cursor=$cursor}" \
      || { echo "sponsored-balance scan incomplete for $a" >&2; exit 1; }
    count=$(jq -er '._embedded.records | arrays | length' "$body")
    jq -r --arg a "$a" '._embedded.records[] | "warning: claimable balance \(.id) sponsored by \($a) (\(.amount)) claimable by \([.claimants[].destination] | join(","))"' "$body" >&2
    [ "$count" -lt 200 ] && break
    next=$(jq -er '._embedded.records[-1].paging_token | strings | select(length > 0) | @uri' "$body")
    [ "$next" != "$cursor" ] || { echo "Horizon repeated the sponsored-balance cursor for $a" >&2; exit 1; }
    cursor=$next
  done
done
