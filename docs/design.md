# Rulebook design notes

Testnet demo, built for the Stellar Buildathon 2026. Nothing here is production-ready.

## Roles

| Role | Who | Can do |
| --- | --- | --- |
| `case_freeze` admin | one account set at deploy | `set_officer`, `set_token_admin` |
| Officer | the operator's compliance staff, allowlisted by the admin (the admin can't be one) | `open_case`, `open_case_and_freeze`, `close_case`, `freeze`, `unfreeze`, `clawback` |
| Token admin | the `case_freeze` contract, after deploy hands it the Stellar Asset Contract's admin role | freeze, unfreeze, clawback on the token |
| Attester | an ed25519 key, never funded | signs P2P release messages off chain |
| Seller | any account | `open_trade` |
| Anyone | | `release` with a valid attester signature; `refund` after expiry (pays the stored seller) |

Deploy sets the issuer's revocable and clawback flags before any trustline exists, hands the token admin role to `case_freeze`, then sets the issuer's master key weight to 0.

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
- `open_case` refuses an authority that neither list contains. `freeze` and `clawback` check the case's authority against their own list; `unfreeze` only needs an open case.
- `open_case_and_freeze` opens a case and freezes 1 to 20 accounts in one transaction, so none of them can move funds between the case opening and its freeze. The case's authority must be in `freeze_authorities`. If anything fails, nothing is opened or frozen. It emits the same `case_opened` and `frozen` events as the separate calls. On testnet, 20 accounts used about 6.5M instructions and 21 written ledger entries.
- Unfreeze accounts before closing a case; afterwards unfreezing needs a new case.

Errors: `NotOfficer` 1, `CaseExists` 2, `CaseNotFound` 3, `CaseNotOpen` 4, `AuthorityNotPermitted` 5, `InvalidAmount` 6, `AdminCannotBeOfficer` 7, `InvalidAccountCount` 8.

## p2p_escrow

- `open_trade` moves the seller's tokens into the contract. Expiry must be in the future and at most 7 days away.
- `release` checks, in order: trade exists and is open, not expired, seller not frozen, attestation equals the expected message, signature valid. It then marks the trade released and pays the buyer.
- `refund` works from the expiry time onwards. At exactly the expiry, refund is allowed and release is not.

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
| case_freeze | `unfrozen` | case_id, account | authority, officer, reference_hash |
| case_freeze | `clawed_back` | case_id, account | amount, authority, officer, reference_hash |
| p2p_escrow | `trade_opened` | trade_id | amount, buyer, expiry, seller |
| p2p_escrow | `trade_released` | trade_id | amount, buyer |
| p2p_escrow | `trade_refunded` | trade_id | amount, seller |

Events carry no jurisdiction. The watcher maps contract addresses to jurisdictions through `deployments/testnet.json`.

## Notice recipients

`freeze_notice.value` holds the default deadline and recipients (`to`, plus `to_if_relevant` for recipients that apply only in some cases) and an optional `by_authority` map whose entries replace the default recipients for that authority. An entry with `without_delay: true` sets the deadline to the time of the action. The Nigeria rule set uses it for sanctions-designation freezes (26.8.2(c)).

## Watcher feed

`packages/watcher` polls Stellar RPC `getEvents` for the deployed contracts and writes `data/feed.json`: `rule_sets` (every file in `rules/`), `cases`, `actions`, `notices`, `trades` and the raw `events`, plus the RPC cursor so it resumes where it stopped. Notices are drafted for `frozen` and `clawed_back`; that choice is a neutral default, not a claim about any jurisdiction. The dashboard reads the feed, or `deployments/testnet-feed.json` when there is no live one.

## Known limits

- Officers are trusted to record the right authority and target. A case is not bound to one account, and any open case can unfreeze any account.
- The `case_freeze` admin can move the token admin role out of Rulebook with `set_token_admin`.
- A freeze clears the trustline's authorized flag and sets "authorized to maintain liabilities" (soroban-env-host `balance.rs`: "so offers don't need to get pulled and pool shares don't get redeemed"). Existing DEX offers can still fill, liquidity-pool shares can still be withdrawn, and claimable balances created before the freeze can still be claimed. Clawback can't reach offer liabilities. The classic operations that would recover these need the issuer, which deploy locks. Testnet experiments with a retained 2-of-2 issuer recovered all of them.
- The issuer doesn't set `AUTH_REQUIRED`, so a trustline removed at zero balance and re-added comes back authorized, and an address with no trustline can't be frozen ahead of time. `AUTH_REQUIRED` can't be added after the issuer is locked.
- Sequential `freeze` calls leak: a testnet red-team run moved 2,000 of 3,000 tokens out of linked wallets between them. `open_case_and_freeze` closes that gap for up to 20 known accounts, but wallets the officer doesn't know about yet can still move.
- Clawing back from the escrow contract's own balance leaves the trade open, and a later refund would pay out other sellers' funds. A per-trade `seize` is planned.
- No pause exists; the Stellar Asset Contract has none, and a per-account freeze needs an open case.
- Freezing the escrow contract's own balance would block every trade, so officers must not target it.
- The attester is a mock. There is one attester key and no way to rotate it yet.
- Records last about 30 days without activity before relying on Stellar's state restoration. RPC keeps events for about a week.
- `reserve_guard` is a stub; minting under a reserve check needs a decision on how it shares the token admin role with `case_freeze`.
