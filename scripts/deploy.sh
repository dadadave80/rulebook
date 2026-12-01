#!/usr/bin/env bash
# Deploys Rulebook to Stellar testnet for one jurisdiction's rule set.
# Usage: scripts/deploy.sh rules/archive/<sha256>.json
# Not idempotent: each run issues a fresh demo asset. Rerun after a testnet reset.
set -euo pipefail
cd "$(dirname "$0")/.."

RULES=${1:?usage: scripts/deploy.sh rules/archive/<sha256>.json}
RULES=$(node scripts/v1-policy.mjs "$RULES")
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

# Use the Rust code that implements the archived ABI, even after a v2 checkout.
V1_SOURCE=$(mktemp -d)
trap 'rm -rf "$V1_SOURCE"' EXIT
git archive 1c58d516bacb90017c2a2e5bf8012b9f56125234 Cargo.toml Cargo.lock contracts | tar -x -C "$V1_SOURCE"
V1_WASM="$V1_SOURCE/wasm"
CARGO_TARGET_DIR="$PWD/target/build-week" stellar contract build --manifest-path "$V1_SOURCE/Cargo.toml" --locked --out-dir "$V1_WASM"

pub() { stellar keys public-key "$P-$1"; }

# 3-4. Identities. Funding is retried every run so a testnet reset recovers.
for k in officer seller buyer target; do
  pub "$k" >/dev/null 2>&1 || stellar keys generate "$P-$k"
  stellar keys fund "$P-$k" >/dev/null 2>&1 || true
done
# Signers only, never funded: attester (signs P2P releases off chain), the issuer's two
# revoke signers and the admin's two co-signers.
for k in attester revoke-a revoke-b admin-b admin-c; do
  pub "$k" >/dev/null 2>&1 || stellar keys generate "$P-$k"
done

# 5. Fresh issuer and admin per run; both end up multisig, so neither can be reused.
RUN=$(date +%s)
ISSUER_NAME=${ISSUER_NAME:-$P-issuer-$RUN}
stellar keys generate "$ISSUER_NAME" --fund
ISSUER=$(stellar keys public-key "$ISSUER_NAME")
ASSET="RBK:$ISSUER"
ADMIN_NAME=$P-admin-$RUN
stellar keys generate "$ADMIN_NAME" --fund
ADMIN=$(stellar keys public-key "$ADMIN_NAME")

# 6. Ledger to start indexing from.
LEDGER=$(curl -s -X POST "$STELLAR_RPC_URL" -H 'Content-Type: application/json' \
  -d '{"jsonrpc":"2.0","id":1,"method":"getLatestLedger"}' | jq -r .result.sequence)

# 7. Issuer flags before any trustline exists. AUTH_REQUIRED makes every new balance start
# unauthorized, so a frozen holder can't get a fresh authorized trustline.
stellar tx new set-options --source "$ISSUER_NAME" --set-required --set-revocable --set-clawback-enabled

# 8. Stellar Asset Contract.
stellar contract asset deploy --asset "$ASSET" --source "$ADMIN_NAME" --alias "$P-token" >/dev/null
TOKEN=$(stellar contract id asset --asset "$ASSET")

# 10. case_freeze, configured from the rule set.
CASE_FREEZE=$(stellar contract deploy --wasm "$V1_WASM/case_freeze.wasm" \
  --source "$ADMIN_NAME" --alias "$P-case_freeze" -- \
  --admin "$ADMIN" --token "$TOKEN" --freeze_authorities "$FREEZE" --clawback_authorities "$CLAWBACK")

# 11. p2p_escrow, unless the rule set has no identity check.
P2P_ESCROW=null
if [ "$P2P" != null ]; then
  ATTESTER_HEX=$(stellar strkey decode "$(pub attester)" | jq -r .public_key_ed25519)
  [ "${#ATTESTER_HEX}" -eq 64 ] || { echo "bad attester key" >&2; exit 1; }
  P2P_ESCROW=$(stellar contract deploy --wasm "$V1_WASM/p2p_escrow.wasm" \
    --source "$ADMIN_NAME" --alias "$P-p2p_escrow" -- \
    --case_freeze "$CASE_FREEZE" --token "$TOKEN" --attester_public_key "$ATTESTER_HEX")
fi

# 12. Hand the token's admin role to case_freeze and confirm it.
stellar contract invoke --id "$TOKEN" --source "$ISSUER_NAME" -- set_admin --new_admin "$CASE_FREEZE"
TOKEN_ADMIN=$(stellar contract invoke --id "$TOKEN" --source "$ADMIN_NAME" --send no -- admin | tr -d '"')
[ "$TOKEN_ADMIN" = "$CASE_FREEZE" ] || { echo "token admin is $TOKEN_ADMIN, expected $CASE_FREEZE" >&2; exit 1; }

# 13. Admin becomes 2-of-3 (its own key plus two co-signers); then allowlist the officer with two signatures.
stellar tx new set-options --source "$ADMIN_NAME" --signer "$(pub admin-b)" --signer-weight 1
stellar tx new set-options --source "$ADMIN_NAME" --signer "$(pub admin-c)" --signer-weight 1
stellar tx new set-options --source "$ADMIN_NAME" --low-threshold 2 --med-threshold 2 --high-threshold 2
stellar contract invoke --id "$CASE_FREEZE" --source "$ADMIN_NAME" --build-only -- \
  set_officer --officer "$(pub officer)" --enabled true \
  | stellar tx simulate --source-account "$ADMIN_NAME" | stellar tx sign --sign-with-key "$ADMIN_NAME" \
  | stellar tx sign --sign-with-key "$P-admin-b" | stellar tx send >/dev/null
[ "$(stellar contract invoke --id "$CASE_FREEZE" --source "$P-officer" --send no -- is_officer --officer "$(pub officer)")" = true ] \
  || { echo "officer not set" >&2; exit 1; }

# 14. Holders and the escrow are authorized through case_freeze (onboarding), then funded with 1000 units each.
officer() { stellar contract invoke --id "$CASE_FREEZE" --source "$P-officer" -- "$@" >/dev/null; }
for h in seller buyer target; do
  stellar tx new change-trust --source "$P-$h" --line "$ASSET"
  officer authorize --officer "$(pub officer)" --account "$(pub "$h")"
  stellar tx new payment --source "$ISSUER_NAME" --destination "$(pub "$h")" --asset "$ASSET" --amount 10000000000
done
[ "$P2P_ESCROW" = null ] || officer authorize --officer "$(pub officer)" --account "$P2P_ESCROW"

# 15. Lock the issuer. Its master key goes to 0 and two revoke signers of weight 1 remain with
# thresholds 2/3/3: together they reach only the low threshold, so they can revoke trustlines
# (SetTrustLineFlags, scripts/revoke.sh) but can't mint, claw back or change the account. Irreversible.
stellar tx new set-options --source "$ISSUER_NAME" --signer "$(pub revoke-a)" --signer-weight 1
stellar tx new set-options --source "$ISSUER_NAME" --signer "$(pub revoke-b)" --signer-weight 1
stellar tx new set-options --source "$ISSUER_NAME" --master-weight 0 --low-threshold 2 --med-threshold 3 --high-threshold 3
curl -s "$HORIZON/accounts/$ISSUER" | jq -e '
  ([.signers[] | select(.type == "ed25519_public_key") | .weight] | add) == 2
  and ([.signers[] | select(.key == "'"$ISSUER"'")][0].weight == 0)
  and .thresholds == {low_threshold: 2, med_threshold: 3, high_threshold: 3}
  and .flags.auth_required and .flags.auth_revocable and .flags.auth_clawback_enabled' >/dev/null \
  || { echo "issuer lock check failed" >&2; exit 1; }

# 16. Append the public deployment. Older addresses and their policy remain available for replay.
mkdir -p deployments
OUT=deployments/testnet.json
[ -f "$OUT" ] || echo '[]' >"$OUT"
jq --arg j "$J" --arg rules "$RULES" --argjson ledger "$LEDGER" --arg asset "$ASSET" \
   --arg issuer "$ISSUER" --arg admin "$ADMIN" --arg token "$TOKEN" --arg cf "$CASE_FREEZE" --arg esc "$P2P_ESCROW" \
  '. + [{jurisdiction: $j, abi_version: 1, rules: $rules, ledger: $ledger, asset: $asset,
    issuer: $issuer, admin: $admin, token: $token,
    contracts: {case_freeze: $cf, p2p_escrow: (if $esc == "null" then null else $esc end)}}]' \
  "$OUT" >"$OUT.tmp" && mv "$OUT.tmp" "$OUT"
echo "Deployed $J: case_freeze $CASE_FREEZE, p2p_escrow $P2P_ESCROW, token $TOKEN"
