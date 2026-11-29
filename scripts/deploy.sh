#!/usr/bin/env bash
# Deploys Rulebook to Stellar testnet for one jurisdiction's rule set.
# Usage: scripts/deploy.sh rules/<cc>.json
# Not idempotent: each run issues a fresh demo asset. Rerun after a testnet reset.
set -euo pipefail
cd "$(dirname "$0")/.."

RULES=${1:?usage: scripts/deploy.sh rules/<cc>.json}
export STELLAR_RPC_URL=https://soroban-testnet.stellar.org
export STELLAR_NETWORK_PASSPHRASE="Test SDF Network ; September 2015"
HORIZON=https://horizon-testnet.stellar.org
P=rb   # identity prefix, keeps Rulebook keys apart from others in the keystore

# 1. Rule guard: fail before any build or network call.
J=$(jq -r .jurisdiction "$RULES")
if [ "$(jq '.case_authorities.value' "$RULES")" = null ]; then
  echo "$J: case_authorities is not set, so case_freeze cannot be deployed." >&2
  jq -r '.case_authorities.note' "$RULES" >&2
  exit 1
fi
FREEZE=$(jq -c '.case_authorities.value.freeze' "$RULES")
CLAWBACK=$(jq -c '.case_authorities.value.clawback' "$RULES")
[ "$(jq length <<<"$FREEZE")" -gt 0 ] || { echo "$J: freeze authorities are empty" >&2; exit 1; }
[ "$(jq length <<<"$CLAWBACK")" -gt 0 ] || echo "warning: $J has no clawback authorities; clawback disabled" >&2
P2P=$(jq -c '.p2p_identity_check.value' "$RULES")

# 2. Build.
stellar contract build

pub() { stellar keys public-key "$P-$1"; }

# 3-4. Identities. Funding is retried every run so a testnet reset recovers.
for k in admin officer seller buyer target; do
  pub "$k" >/dev/null 2>&1 || stellar keys generate "$P-$k"
  stellar keys fund "$P-$k" >/dev/null 2>&1 || true
done
pub attester >/dev/null 2>&1 || stellar keys generate "$P-attester"   # signs off chain, never funded

# 5. Fresh issuer per run.
ISSUER_NAME=${ISSUER_NAME:-$P-issuer-$(date +%s)}
stellar keys generate "$ISSUER_NAME" --fund
ISSUER=$(stellar keys public-key "$ISSUER_NAME")
ASSET="RBK:$ISSUER"

# 6. Ledger to start indexing from.
LEDGER=$(curl -s -X POST "$STELLAR_RPC_URL" -H 'Content-Type: application/json' \
  -d '{"jsonrpc":"2.0","id":1,"method":"getLatestLedger"}' | jq -r .result.sequence)

# 7. Issuer flags before any trustline exists.
stellar tx new set-options --source "$ISSUER_NAME" --set-revocable --set-clawback-enabled

# 8. Stellar Asset Contract.
stellar contract asset deploy --asset "$ASSET" --source "$P-admin" --alias "$P-token" >/dev/null
TOKEN=$(stellar contract id asset --asset "$ASSET")

# 9. Trustlines and 1000 units each (amount is in stroops).
for h in seller buyer target; do
  stellar tx new change-trust --source "$P-$h" --line "$ASSET"
  stellar tx new payment --source "$ISSUER_NAME" --destination "$(pub "$h")" --asset "$ASSET" --amount 10000000000
done

# 10. case_freeze, configured from the rule set.
CASE_FREEZE=$(stellar contract deploy --wasm target/wasm32v1-none/release/case_freeze.wasm \
  --source "$P-admin" --alias "$P-case_freeze" -- \
  --admin "$(pub admin)" --token "$TOKEN" --freeze_authorities "$FREEZE" --clawback_authorities "$CLAWBACK")

# 11. p2p_escrow, unless the rule set has no identity check.
P2P_ESCROW=null
if [ "$P2P" != null ]; then
  ATTESTER_HEX=$(stellar strkey decode "$(pub attester)" | jq -r .public_key_ed25519)
  [ "${#ATTESTER_HEX}" -eq 64 ] || { echo "bad attester key" >&2; exit 1; }
  P2P_ESCROW=$(stellar contract deploy --wasm target/wasm32v1-none/release/p2p_escrow.wasm \
    --source "$P-admin" --alias "$P-p2p_escrow" -- \
    --admin "$(pub admin)" --token "$TOKEN" --attester_public_key "$ATTESTER_HEX")
fi

# 12. Hand the token's admin role to case_freeze and confirm it.
stellar contract invoke --id "$TOKEN" --source "$ISSUER_NAME" -- set_admin --new_admin "$CASE_FREEZE"
TOKEN_ADMIN=$(stellar contract invoke --id "$TOKEN" --source "$P-admin" --send no -- admin | tr -d '"')
[ "$TOKEN_ADMIN" = "$CASE_FREEZE" ] || { echo "token admin is $TOKEN_ADMIN, expected $CASE_FREEZE" >&2; exit 1; }

# 13. Allowlist the officer.
stellar contract invoke --id "$CASE_FREEZE" --source "$P-admin" -- set_officer --officer "$(pub officer)" --enabled true

# 14. Lock the issuer so nothing can bypass the contracts. Irreversible.
if [ "${KEEP_ISSUER:-0}" != 1 ]; then
  stellar tx new set-options --source "$ISSUER_NAME" --master-weight 0
  curl -s "$HORIZON/accounts/$ISSUER" | jq -e \
    '.signers[0].weight == 0 and .flags.auth_revocable and .flags.auth_clawback_enabled' >/dev/null \
    || { echo "issuer lock check failed" >&2; exit 1; }
fi

# 15. Record public deployment data.
mkdir -p deployments
OUT=deployments/testnet.json
[ -f "$OUT" ] || echo '[]' >"$OUT"
jq --arg j "$J" --arg rules "$RULES" --argjson ledger "$LEDGER" --arg asset "$ASSET" \
   --arg issuer "$ISSUER" --arg token "$TOKEN" --arg cf "$CASE_FREEZE" --arg esc "$P2P_ESCROW" \
  'map(select(.jurisdiction != $j)) + [{jurisdiction: $j, rules: $rules, ledger: $ledger, asset: $asset,
    issuer: $issuer, token: $token,
    contracts: {case_freeze: $cf, p2p_escrow: (if $esc == "null" then null else $esc end)}}]' \
  "$OUT" >"$OUT.tmp" && mv "$OUT.tmp" "$OUT"
rm -f data/feed.json
echo "Deployed $J: case_freeze $CASE_FREEZE, p2p_escrow $P2P_ESCROW, token $TOKEN"
