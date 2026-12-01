#!/usr/bin/env bash
# Exercise the revoke entry point with isolated deployment data and offline CLI/Horizon responses.
set -euo pipefail
cd "$(dirname "$0")/.."
tmp=$(mktemp -d)
trap 'rm -rf "$tmp"' EXIT
mkdir -p "$tmp/bin" "$tmp/scripts" "$tmp/deployments"
cp scripts/revoke.sh "$tmp/scripts/"
cp rules/ng.json "$tmp/rules.json"
cd "$tmp"
export PATH="$tmp/bin:$PATH"
export REVOKE_CALLS="$tmp/calls"
export REVOKE_ISSUER=GAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAWHF
cat >bin/stellar <<'CLI'
#!/usr/bin/env bash
set -eu
echo "$*" >>"$REVOKE_CALLS"
case "$*" in
  *" get_case "*) echo '{"open":true}' ;;
  *" has_hold "*) echo "${HELD:-true}" ;;
  *" frozen_by "*) echo '"42"' ;;
  "tx new"*|"tx decode") echo '{"tx":{"tx":{"operations":[{}]}}}' ;;
  "tx op"*|"tx encode"|"tx sign"*|"tx send") cat ;;
  *) exit 99 ;;
esac
CLI
cat >bin/curl <<'HORIZON'
#!/usr/bin/env bash
set -eu
url=${!#}
while [[ $1 != -o ]]; do shift; done
body=$2
if [[ $url == */claimable_balances* ]]; then
  echo "$url" >>"$REVOKE_CALLS"
  if [[ ${SPONSORED:-} == pages && $url != *cursor=* ]]; then
    jq -n '{_embedded:{records:[range(200) | {id: tostring, amount:"1", claimants:[{destination:"GCLAIMANT"}], paging_token:tostring}]}}' >"$body"
  else
    echo '{"_embedded":{"records":[]}}' >"$body"
  fi
  exit
fi
account=${url##*/}
mode=$RESPONSE
[[ $account != GFIRST ]] || mode=present
status=200
case "$mode" in
  present) echo '{"account_id":"'"$account"'","balances":[{"asset_type":"native"},{"asset_type":"credit_alphanum4","asset_code":"RBK","asset_issuer":"'"$REVOKE_ISSUER"'"}]}' >"$body" ;;
  absent) echo '{"account_id":"'"$account"'","balances":[{"asset_type":"native"}]}' >"$body" ;;
  missing) status=404; echo '{"status":404,"type":"https://stellar.org/horizon-errors/not_found"}' >"$body" ;;
  transport) exit 28 ;;
  unavailable) status=503; echo '{}' >"$body" ;;
  proxy404) status=404; echo '<html>Missing</html>' >"$body" ;;
  partial) echo '{"account_id":"'"$account"'","balances":[{"asset_type":"native"},{}]}' >"$body" ;;
  wrong) echo '{"account_id":"GOTHER","balances":[{"asset_type":"native"}]}' >"$body" ;;
  empty) : >"$body" ;;
esac
echo -n "$status"
HORIZON
chmod +x bin/stellar bin/curl
jq -n --arg i "$REVOKE_ISSUER" '[{jurisdiction:"NG", contracts:{case_freeze:"CCF"}, issuer:$i, asset:("RBK:"+$i), case_hold_version:2}]' >deployments/testnet.json
revoke() { "$BASH" scripts/revoke.sh rules.json 42 "$@"; }
for RESPONSE in transport unavailable proxy404 partial wrong empty; do
  export RESPONSE
  : >"$REVOKE_CALLS"
  if revoke GFIRST GSECOND >/dev/null 2>&1; then echo "accepted $RESPONSE" >&2; exit 1; fi
  if grep -q '^tx ' "$REVOKE_CALLS"; then echo "built a partial batch" >&2; exit 1; fi
done
for RESPONSE in absent missing; do
  : >"$REVOKE_CALLS"
  revoke GSECOND >/dev/null
  if grep -q '^tx ' "$REVOKE_CALLS"; then exit 1; fi
  grep -q 'claimable_balances?sponsor=GSECOND' "$REVOKE_CALLS"
done
SPONSORED=pages revoke GSECOND >/dev/null 2>&1
grep -q 'sponsor=GSECOND.*cursor=199' "$REVOKE_CALLS"
RESPONSE=present
if HELD=false revoke GFIRST >/dev/null 2>&1; then exit 1; fi
revoke GFIRST GSECOND >/dev/null
grep -q '^tx op add set-trustline-flags' "$REVOKE_CALLS"
grep -q '^tx send' "$REVOKE_CALLS"
jq '.[0] |= del(.case_hold_version)' deployments/testnet.json >legacy.json
mv legacy.json deployments/testnet.json
revoke GFIRST >/dev/null
grep -q ' frozen_by ' "$REVOKE_CALLS"
echo "revoke checks passed"
