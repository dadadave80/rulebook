# Rulebook design notes

Testnet demo, built for the Stellar Buildathon 2026. Nothing here is production-ready.

## Roles

| Role | Who | Can do |
| --- | --- | --- |
| `case_freeze` admin | a 2-of-3 multisig account made at deploy | `set_officer`, `register_escrow`, `set_token_admin` |
| Officer | the operator's compliance staff, allowlisted by the admin (the admin can't be one) | `authorize`, `open_case`, `open_case_and_freeze`, `close_case`, `freeze`, `unfreeze`, `clawback`, `seize` |
| Token admin | the `case_freeze` contract, after deploy hands it the Stellar Asset Contract's admin role | authorize, freeze, unfreeze, clawback on the token |
| Revoke signers | two ed25519 keys on the issuer account, never funded | together, low-threshold issuer operations only: full trustline revokes (`scripts/revoke.sh`) |
| Attester | an ed25519 key, never funded | signs P2P release messages off chain |
| Seller | any account | `open_trade` |
| Anyone | | `release` with a valid attester signature; `refund` after expiry (pays the stored seller) |

Deploy does this in order:

1. Sets the issuer's "authorization required", revocable and clawback flags before any trustline exists.
2. Hands the token admin role to `case_freeze`.
3. Makes the admin 2-of-3 (thresholds 2/2/2) and allowlists the officer with two signatures.
4. Authorizes and funds the demo holders and authorizes the registered escrow. The admin registers that escrow once before handing over the token admin role.
5. Locks the issuer: master key weight 0, two revoke signers of weight 1, and thresholds low 2, medium 3, high 3. The signers' combined weight of 2 meets only the low threshold. That allows SetTrustLineFlags but not payments (minting), clawback or set-options.

## Rule sets

Each `rules/<iso-alpha-2>.json` gives, per rule, a `value`, its `source`, the section `ref` and a `note`. A `null` value means the regulator hasn't published one yet.

| Rule | Used by |
| --- | --- |
| `case_authorities` | `case_freeze` constructor (`freeze_authorities`, `clawback_authorities`). Deploy refuses a rule set where it is `null`. |
| `freeze_notice` | watcher: notice deadline and recipients. `null` gives a notice with status `rule_pending`. |
| `p2p_identity_check` | attester: which identity fields to match. `null` skips the `p2p_escrow` deploy. |
| `min_reserve_bps` | `reserve_guard` (stub, not deployed). |

## case_freeze

- A case has an `Authority` (`CourtOrder`, `RegulatoryDirective`, `FiuInstruction`, `SanctionsDesignation`), a `reference_hash` (sha256 of the off-chain order; no document text or personal data goes on chain) and an open flag. Case IDs are never reused.
- Each case has its own permitted authority. Opening a case and freezing 1–20 accounts is atomic. Separate freeze and clawback authority lists allow a court order to authorize burning funds previously held under an NFIU instruction.
- Each account retains its active cases and its authorization state immediately before the first hold. Repeating an active hold does not add another obligation. An address can be held or released before it has a trustline. Releasing one order leaves all other holds active. Final release restores prior authorization when the trustline still exists. Onboarding a previously unauthorized holder remains a separate officer decision.
- `has_hold(case_id, account)` checks the exact order. `frozen_by(account)` returns the most recently added active case for older clients. A case can close only after releasing all of its holds. Direct clawback requires both an authorized open order and an active hold on the target.
- The admin registers one escrow before pooling funds. Its balance is protected against direct freeze and clawback. `seize(case_id, escrow, trade_id)` accepts that registered escrow, retires the trade’s amount and records the seller and trade ID.

Additional errors are `HoldNotFound` (10), `OutstandingHolds` (11), `ProtectedEscrow` (12), `UnknownEscrow` (13), `EscrowAlreadySet` (14) and `AssetLookupFailed` (15).

## p2p_escrow

- The constructor takes the `case_freeze` address; only it can call `seize`.
- `open_trade` moves the seller's tokens into the contract. Expiry must be in the future and at most 7 days away.
- `release` checks, in order: trade exists and is open, not expired, seller not frozen, attestation equals the expected message, signature valid. It then marks the trade released and pays the buyer.
- `refund` works from the expiry time onwards. At exactly the expiry, refund is allowed and release is not.
- `seize` works on any open trade, expired or not, and returns the seller and amount.

Errors: `InvalidAmount` 1, `InvalidExpiry` 2, `TradeNotFound` 3, `TradeNotOpen` 4, `Expired` 5, `NotExpired` 6, `AttestationMismatch` 7, `SellerFrozen` 8.

### Release message

The attester signs, with raw ed25519 and no pre-hash, the XDR of this ScVal tuple:

```
(Symbol "RBREL1", network_id: BytesN<32>, escrow contract: Address, trade_id: u64, buyer: Address, expiry: u64)
```

`network_id` is the sha256 of the network passphrase. `RBREL1` names the purpose and layout version. The contract rebuilds the message from the stored trade, so the attester can only sign for the trade's real buyer and expiry, and `release_message(trade_id)` returns the bytes to sign. `packages/watcher/src/attest.ts` builds the same bytes; both test suites share one vector (zero network ID, pinned addresses, seed `[7; 32]`).

## Events

The first topic is the event name. Other fields are a data map.

| Contract | Event | Topics | Data |
| --- | --- | --- | --- |
| case_freeze | `officer_set` | officer | enabled |
| case_freeze | `token_admin_set` | | new_admin |
| case_freeze | `case_opened`, `case_closed` | case_id | authority, officer, reference_hash |
| case_freeze | `frozen` | case_id, account | authority, balance, officer, reference_hash |
| case_freeze | `hold_released` | case_id, account | authority, officer, reference_hash, remaining |
| case_freeze | `unfrozen` | case_id, account | authority, officer, reference_hash |
| case_freeze | `clawed_back` | case_id, account | amount, authority, officer, reference_hash |
| case_freeze | `seized` | case_id, account (seller) | amount, authority, escrow, officer, reference_hash, trade_id |
| case_freeze | `authorized` | account | officer |
| p2p_escrow | `trade_opened` | trade_id | amount, buyer, expiry, seller |
| p2p_escrow | `trade_released` | trade_id | amount, buyer |
| p2p_escrow | `trade_refunded` | trade_id | amount, seller |
| p2p_escrow | `trade_seized` | trade_id | amount, seller |

Events carry no jurisdiction. The watcher maps contract addresses to jurisdictions through `deployments/testnet.json`.

## Notice recipients

`freeze_notice.value` holds the default deadline and recipients (`to`, plus `to_if_relevant` for recipients that apply only in some cases) and an optional `by_authority` map whose entries replace the default recipients for that authority. An entry with `without_delay: true` sets the deadline to the time of the action. The Nigeria rule set uses it for sanctions-designation freezes (26.8.2(c)).

## Watcher feed

`packages/watcher` polls Stellar RPC `getEvents` for the deployed contracts and writes `data/feed.json`: `rule_sets` (every file in `rules/`), `cases`, `actions`, `notices`, `trades` and the raw `events`, plus the RPC cursor so it resumes where it stopped. Notices are drafted for `frozen`, `clawed_back` and `seized`; that choice is a neutral default, not a claim about any jurisdiction. Notice bodies give amounts in asset units (7 decimal places).

The watcher's durable state lives in `data/watcher-state.json`: events, cursor, gaps in RPC coverage, and every notice as first drafted. So a later rule-set edit doesn't move a deadline, and deleting `feed.json` loses nothing. `data/submissions.json`, kept by the reporting officer, records when each notice was sent and its receipt. The watcher turns that into a `stage` for each notice: `open`, `T-12h`, `T-2h`, `overdue`, `submitted` or `submitted_late`. A failed RPC call is recorded in the feed's `watcher` block and retried with backoff. The dashboard reads the feed, or `deployments/testnet-feed.json` when there is no live one.

## Freeze layers

1. **Contract:** `open_case_and_freeze` (or `freeze`) calls the Stellar Asset Contract's `set_authorized(false)`. That leaves the trustline "authorized to maintain liabilities" (soroban-env-host `balance.rs`: "so offers don't need to get pulled and pool shares don't get redeemed"). It blocks transfers, new offers and new claimable balances, but existing offers can still fill.
2. **Issuer:** `scripts/revoke.sh <rules> <case_id> <accounts…>` checks the open case and exact hold membership for each account (older deployments use `frozen_by`). It skips only confirmed absences and contract addresses. An inconclusive account lookup aborts the batch. It then sends one transaction, with memo `case <id>`, that clears both authorization flags on every listed trustline. The two revoke signers sign it. Core then pulls the holders' offers and redeems their pool shares into claimable balances, which they can't claim while unauthorized. The script also lists claimable balances sponsored by the original classic accounts, with their claimants.

Final release can restore the authorization the holder had before the first case. Earlier releases emit `hold_released` and keep the asset frozen.

Historical observations from the preceding testnet deployment, 2026-11-30 (case 1796029055, accounts `rb-x-r3-*`; transaction hashes abbreviated):

| Scenario | Result |
| --- | --- |
| Sell offer, then `open_case_and_freeze` of five accounts (`9bc09aeb…`) | an accomplice filled 10 of 50 RBK (`e4a5e1b4…`) before the revoke (`a033f017…`), which landed 40 s after the freeze; after it, 0 offers, a second buy didn't fill (`4ca9a59d…`), and clawback took the remaining 40 (`bd2c1767…`) |
| Pool deposit, then freeze and revoke | pool share trustline gone; claiming the RBK claimable balance it became was refused with `NotAuthorized` (`ca114bf9…`) |
| Claimable balance created for an accomplice | listed by `revoke.sh`; once the claimant was frozen under the case, its claim was refused with `NotAuthorized` (`af32f5cf…`) |
| Trustline deleted and re-added at zero balance (`14139856…`, `5df64277…`) | came back unauthorized; `authorize` refused with error 9 |
| Address frozen in the batch before it had a trustline, which it added later (`53b7fd29…`) | trustline unauthorized; `authorize` refused with error 9 |
| Revoke signers set authorization on a frozen trustline (`0e8a29c7…`) | succeeded (a limit, below); `revoke.sh` revoked it again (`6f7e6d15…`) |
| Revoke signers try payment, clawback, set-options | each `OpBadAuth` |
| Payment to an address not onboarded | `NoTrust` without a trustline (`76990ba2…`), `NotAuthorized` with one (`6b4024f3…`) |

## Known limits

- Officers are trusted to record the right authority and target. The officer selects the accounts named by the order. Only the case holding an account may release its own hold.
- The admin, with two of its three signatures, can move the token admin role out of Rulebook with `set_token_admin`.
- Offers can fill between the two freeze layers. A Stellar transaction can't hold both a contract call and classic operations, so they are always two transactions.
- Claimable balances a holder created before the freeze stay claimable by any authorized claimant the officer doesn't also freeze. Clawing them back needs a medium-threshold operation, which the revoke signers deliberately can't reach.
- The revoke signers act outside `case_freeze`, and since setting and clearing trustline authorization need the same threshold, together they can also lift a freeze or onboard an account. The case check is in `revoke.sh`, and the watcher doesn't index token events, so neither kind of change made by other means is flagged.
- No pause exists; the Stellar Asset Contract has none, and a per-account freeze needs an open case.
- The registered escrow rejects direct freezes and clawbacks. An officer can seize one trade under an authorized case.
- The attester is a mock. There is one attester key and no way to rotate it yet.
- Records last about 30 days without activity before relying on Stellar's state restoration. RPC keeps events for about a week; the watcher records gaps it couldn't cover.
- `reserve_guard` is a stub; minting under a reserve check needs a decision on how it shares the token admin role with `case_freeze`. Minting works only before the issuer lock.
