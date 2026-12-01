# Integrate Rulebook in an afternoon

This walkthrough is for a Stellar fintech developer with an existing **classic credit asset** and a testnet copy of its issuer configuration. The deliverable is one officer-controlled freeze and one buyer payout that your team can trace from its own application to a testnet receipt. Use a dedicated pilot asset for the rehearsal. Transferring SAC administration and locking a real issuer are separate, irreversible adoption decisions.

> These are technical controls. They do not constitute legal advice or make your business compliant. The demo identity signer verifies no customer, bank account or payment.

## 1. Check whether the asset fits

Find the asset code, issuer and current SAC admin in your asset configuration. Derive the SAC address on the intended network. For a working example, the following commands use the recorded Nigerian installation’s public manifest. They read configuration and simulate a contract view. They need `jq` and a funded public account for simulation, but no signing secret.

```sh
manifest=contracts/p2p_escrow/evidence/testnet-v2/manifest.json
asset=$(jq -er '.[0].asset' "$manifest")
reader=$(jq -er '.[0].admin' "$manifest")
case_id=$(jq -er '.[0].contracts.case_freeze' "$manifest")
stellar contract id asset --network testnet --asset "$asset"
stellar contract invoke --network testnet --source-account "$reader" \
  --id "$case_id" --send=no -- policy_hash
jq -r '.[0] | .token, .policy_hash' "$manifest"
```

The two derived values should match the manifest. After a testnet reset, use a fresh v2 manifest from [Getting Started](GETTING_STARTED.md). For your own asset, confirm the following with your issuer team before connecting anything.

| Existing asset property | Integration consequence |
| --- | --- |
| Issuer enabled `AUTH_REQUIRED`, `AUTH_REVOCABLE` and `AUTH_CLAWBACK_ENABLED` before the first trustline was created. | Inspect the historical issuer flags **and** each intended holder’s trustline flags. Enabling clawback today cannot retrofit a pre-existing ineligible balance. Use a fresh test asset for ineligible holders. |
| Your organization controls SAC administration and the issuer is dedicated to this instrument. | Rulebook’s supported profile makes the case contract the sole SAC admin and fully locks every classic signing path. A shared issuer or a third-party admin requires an asset or governance change. You can exercise the workflow on a separate test instrument while that decision is pending. |
| Your business can operate fixed stock for this pilot. | Issue and reconcile the test inventory before issuer lock. The supplied profile has no operational reserve guard and leaves no mint path after handover. An existing instrument with unknown issuance history cannot establish the guarded profile’s zero starting point. |
| Your freeze obligations cover new transfers and onboarding. | Existing classic offers may maintain liabilities, and pre-existing claimable balances retain their own claimant rights. Document that scope with your officer. |
| Your token is a custom SEP-41 contract, native XLM or a third party’s stablecoin. | This case contract calls SAC-specific authorization and clawback methods. Use an eligible credit asset that you administer for this rehearsal. |

You can inspect the recorded testnet issuer and one trustline with Horizon. The issuer has a positive low threshold and only a zero-weight signer. The buyer’s trustline reports `is_clawback_enabled: true`. Its current authorization can change when a case action lands.

```sh
issuer=$(jq -er '.[0].issuer' "$manifest")
buyer=$(jq -er '.buyer' contracts/p2p_escrow/evidence/testnet-v2/receipts.json)
curl -fsS "https://horizon-testnet.stellar.org/accounts/$issuer" |
  jq '{flags, thresholds, signer_weights: [.signers[].weight]}'
curl -fsS "https://horizon-testnet.stellar.org/accounts/$buyer" |
  jq --arg issuer "$issuer" '.balances[] | select(.asset_issuer == $issuer) | {asset_code, is_authorized, is_clawback_enabled}'
```

See the [token-model decision](SPEC.md#adr-1--asset-issuance-and-authority) and [Stellar’s custom SAC admin guide](https://developers.stellar.org/docs/build/guides/tokens/custom-sac-admin).

## 2. Configure a deployment for the pilot

1. Select the reviewed JSON policy. Hash its exact bytes with SHA-256. Archive those bytes under their digest. Feed that digest, the published authorities and hold conditions into the case constructor. Enable escrow matching only when the policy specifies the identity checks. Leave unknown values pending. [Schema](rule-set.schema.json) · [Example constructor values](../contracts/p2p_escrow/evidence/testnet-v2/manifest.json)
2. Deploy a case contract and an escrow for **your** SAC. Precompute the application addresses so the case contract can protect escrow custody. Give each contract the governor and the same policy digest. Give escrow the provider’s public Ed25519 key. For fixed stock, set the case contract’s guard address to null. Generated clients and verifier code show the exact ABI. [Case binding](../apps/dashboard/lib/generated/case_freeze/client.ts) · [Escrow binding](../apps/dashboard/lib/generated/p2p_escrow/client.ts)
3. Configure the governor as a dedicated 2-of-3 account and enable a separate 2-of-3 officer with `set_officer`. Create participant trustlines with the required flags. For the eligible test asset, complete initial issuance, hand SAC administration to the case contract, lock the issuer and verify its master weight, all signers, preauthorized entries and thresholds. Keep the receipts. Cash flow, issuance and recovery implications require the asset owner’s explicit signoff before adapting this handover. [Reference handover and lock](../contracts/p2p_escrow/evidence/testnet-v2/README.md)
4. Record the testnet epoch and deployment ledger/hash, creation transactions, Wasm hashes, constructor inputs and exact policy digest in your manifest. Verify them against ledger evidence before enabling a signer. Run one watcher writer per database and point your dashboard to its feed and matching manifest. An officer uses `authorize(officer, account)` to onboard eligible accounts. [Watcher setup](../packages/watcher/README.md) · [Wallet setup](../apps/dashboard/README.md)

## 3. Wire your officer console

Keep original orders in your access-controlled records system. Generate a random nonce and hash the redacted order artifact with that nonce. Store both off chain. Send only the commitment, approved authority, unique case ID and public account addresses. Personal identifiers, payment references and hashes of identifiers belong outside the ledger and application logs.

Use the generated case client to prepare `open_case_and_freeze({officer, case_id, authority, reference_hash, accounts})`. The case worker verifies the instrument, subjects and authority against the pinned policy. Simulate, show the two authorized signers the exact prepared transaction, collect signatures on that same envelope and check its confirmed result. Persist the transaction hash in your private case record. Rulebook’s dashboard implements that sequence. [Preparation and verification](../apps/dashboard/lib/prepare.ts) · [Officer signature flow](../apps/dashboard/app/officer.tsx)

For release, open the case authorizing the lift, then call `unfreeze(officer, case_id, hold_case_id, account)`. The release case and original hold case have different jobs. Read `hold_count(account)` before treating a holder as clear. If a policy has no verified release route, escalate the order for review. [Case interface](SPEC.md#case_freeze)

## 4. Wire your payment flow

| Your application event | Contract or provider action | Evidence to keep |
| --- | --- | --- |
| Seller places an order | Have the seller sign `open_trade(seller, buyer, amount, expiry)`. Use integer token base units and a future ledger timestamp within the contract’s seven-day limit. A buyer must differ from the seller and the escrow contract. | Confirmed trade ID, escrow address and opening transaction. |
| Payment provider confirms settlement | Read `get_trade`, `get_attester` and `release_message`. Check the token, buyer, amount, trade status, escrow, configured policy, expiry and testnet identity. Perform every bank-field match named by that policy in the provider’s private system. | Provider decision in its access-controlled system. Keep bank fields and personal data out of the attestation. |
| Buyer may receive funds | The active provider signs the raw canonical SCVal vector with Ed25519. Compare independently produced bytes with `release_message`. Submit `release(trade_id, attestation, signature)`. Any relayer can pay the fee. The contract checks both parties’ authorization and pays only the stored buyer. | Confirmed release or refusal, then the status returned by `get_trade`. |
| Trade reaches expiry while still open | Anyone may submit `refund(trade_id)`. The seller is the fixed beneficiary. A frozen seller can retry after authorization returns. | Confirmed refund and seller balance. |

Use the byte-order vector and labelled mock CLI to test your implementation. The release binds network, contract, token, trade, buyer, amount, expiry, attester epoch and a match Boolean. Rotation and revocation change the epoch and invalidate old signatures. [Signing bytes and digest](SPEC.md#signing-bytes) · [Run the mock provider](../contracts/p2p_escrow/README.md)

## 5. Verify a filing from your system

Run the public testnet demo and choose its court or sanctions decision in the dashboard. Compare the ledger close time, original authority, source transaction, policy digest, recipients and due time with your private case. Export the individual PDF and the quarter CSV. Once a real authorized person files through the designated channel, the watcher accepts the submission time, channel and opaque receipt against the specific notice. Actions without receipts remain drafts. After a watcher interruption, verify coverage before drawing conclusions about a reporting period. [Example officer handoff](../apps/dashboard/evidence/testnet-v2/README.md) · [Receipt format and backup](../packages/watcher/README.md)

## What a production deployment must replace

- **Identity and payments.** Replace the mock signer with a provider that verifies the actual payment and all policy-mandated identity fields, holds signing keys in controlled custody, and handles rotations, revocations and disputes.
- **Reserves and custodian.** The separate guarded testnet profile checks fresh, signed mock valuations against lifetime issuance. Customer funds would require independently reconciled custody, operational signing keys, reliable reporting and independent contract review. [Guard operation and receipts](../contracts/reserve_guard/README.md)
- **Keys and infrastructure.** Replace the demo accounts, attester secrets, public faucet funding and local co-signing arrangements. Use separate physical custody for each quorum member, independent governor and officer signers, reviewed recovery and upgrade procedures, authenticated operator access and monitored RPC infrastructure.
- **Records and operations.** Restrict access to private orders, dashboard exports, submission records and backups. Test recovery of the SQLite database and ledger gaps, retain the regulator’s original acknowledgment separately, and assign owners for rent, issuer and role changes, pending rules and overdue notices. Renew contract storage with submitted maintenance transactions before expiry. A local filesystem demo has no organizational audit perimeter.
- **Policy and acceptance.** Have qualified local counsel validate the instrument, licensing, implementation and filing channels for your operator. Exercise refusal and recovery paths on the candidate deployment, audit the exact Wasm and test operations against your incident and reporting procedures. [Threat model and ranked pilot risks](THREAT_MODEL.md)
