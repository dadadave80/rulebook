# Rulebook interfaces

**Approved · 1 December 2026.** The owner approved v2 and subsequently approved the hold restrictions below after the primary-source review on the same date. The running build-week deployment is v1. The last section records its ABI for decoding historical transactions. Legal source verification is recorded with each rule.

## Ground truth on main

Baseline `1c58d516bacb90017c2a2e5bf8012b9f56125234` contains 49 tracked files. The audit covered the root workspace and license, three Rust crates and their tests, both npm manifests and locks, dashboard sources/configuration/assets, watcher sources/tests, two rule files, both deployment artifacts, three shell scripts and the two historical design/build documents. Ignored credentials, generated builds and installed dependencies are outside the source baseline.

| Area | What the evidence supports | Where the build-week description falls short |
| --- | --- | --- |
| Contracts | Two deployed application contracts and one classic asset exposed through its SAC. The reserve crate registers, but both operational methods trap. | Each state-changing case action needs an officer. Only freeze and clawback check an action-specific list. Unfreeze accepts any open case. A second hold can replace the first. |
| Escrow | Three outcomes in the recording, including case-directed seizure. Rust and JS agree on the v1 wire format. | A single mock key signs a narrower payload than v2 requires. The identity rule is consulted by deployment and the signer. The contract has no independent policy switch or key rotation. |
| Rules | Two unversioned documents with sources and a file-wide check date. Four pending values in the Ghana file. | No independent unfreeze policy. Authority membership is configurable, but the possible authority names are compiled into Rust. A document reference is missing from some pending entries. Source verification belongs to the rules review. |
| Watcher | Atomic JSON file writes, persisted cursor/events, deduplication, first-draft data, locally recorded submissions and a feed projection. | Expired cursors can advance past a gap. State and projection are separate writes. Removing a deployment can hide its projected history. Unfreeze is explicitly excluded. No crash/restart integration test. |
| Dashboard | Reads a shared file or a recorded snapshot, displays four sections and links actions/trades to transactions. | No wallet actions, export path, reserve view, snapshot badge or standalone unit suite. It cannot by itself show that a human sent a filing. |
| Operations | Shell scripts deploy one jurisdiction and run a multi-step demo. The deploy script creates a fresh asset on each run. | No one-command local-network demonstration, generated bindings, property suite or deployment for a second jurisdiction. Build-week design notes and the older implementation plan describe different points in time. |

On 1 December the public testnet RPC returned protocol 30, the three manifest contract instances and `SUCCESS` for the archived release at ledger 6,001,047. Both application Wasm files rebuilt from this commit matched the deployed bytes (SHA-256 prefixes `64939e02` for case and `7af0cff1` for escrow). The watcher snapshot ends at ledger 6,001,190 with 46 events, four cases, three trades and 12 draft notices. These are historical counts. Testnet resets and a running watcher change what can be queried later. [Manifest](../deployments/testnet.json) · [Snapshot](../deployments/testnet-feed.json) · [Release receipt](https://stellar.expert/explorer/testnet/tx/9919757af328a9f755ef79428ef014292b3c36decb8190cc7ba752ff29ce3477)

## ADR 1 · Asset, issuance and authority

**Use a classic credit asset with `case_freeze` as its sole Stellar Asset Contract admin.** It preserves the existing trustline, transfer and custody model. An OpenZeppelin fungible token with BlockList and TotalSupply would provide exact circulating supply inside the token and require a new instrument for holders. OpenZeppelin RWA also introduces an on-chain identity architecture outside these controls. Our decision keeps identity matching at the attester. [Stellar SAC administration](https://developers.stellar.org/docs/build/guides/tokens/custom-sac-admin) · [OpenZeppelin token types](https://docs.openzeppelin.com/stellar-contracts/tokens/fungible/fungible)

- Set issuer `AUTH_REQUIRED`, `AUTH_REVOCABLE` and `AUTH_CLAWBACK_ENABLED` **before** the first trustline. Older trustlines without clawback eligibility are outside the supported asset profile. Derive the SAC address from the asset code, issuer and testnet. Protect the configured escrow custody address from freeze and clawback.
- Construct the application instances using predetermined contract addresses. Set the SAC admin to `case_freeze` and verify the handover. Then fully lock the dedicated issuer and verify that **no** signer or preauthorized transaction can satisfy even its low threshold. A v2 deployment manifest is published only after these checks. The build-week issuer retained classic revoke signers and does not meet this condition. v2 exposes no SAC admin handoff.
- The enforceable freeze covers transfer authorization and onboarding. Existing classic offers can maintain liabilities and pre-existing claimable balances have independent claimant rights. A v2 installation with the issuer fully locked cannot run the v1 out-of-band full-revoke script. The UI and exported record must describe this scope. A requirement to immobilize every classic market position would reopen this ADR.
- A case/escrow-only demonstration can use a fixed stock issued **before** the issuer lock and explicitly identified as such. Its constructor has no guard address and that deployment cannot mint after handover. A reserve-enabled deployment starts with a **new zero-supply asset**, verified through issuer history from genesis to lock, with no opening distribution, alternate mint path or outstanding claim. Verify again at the completed lock before the minter is enabled operationally. A pre-funded demo or existing asset of unknown issuance history is ineligible. Only the pinned guard can request a subsequent SAC mint.
- For guarded assets the denominator is **cumulative successful guarded issuance in base units**, starting at zero. Holder burns, classic redemptions and case clawbacks can reduce circulating supply without a guard callback. Lifetime issuance is therefore a conservative on-chain upper bound. Show “reserve coverage of cumulative issuance” in the UI. A burn does not replenish mint capacity. Exact circulating coverage would require a different token model or a separately verified reconciliation protocol.

## ADR 2 · Governed upgrades

**All three v2 application contracts support in-place Wasm upgrades.** The network supplies the SAC executable. Each application instance retains its address, policy digest and persistent storage across compatible upgrades. The v1 instances expose no upgrade entry point. Start v2 with new testnet instances and a fresh asset, keep the v1 manifest and history, and let existing v1 trades settle under their original terms. Copying balances or reinterpreting v1 signatures is outside migration.

The governor is a dedicated 2-of-3 Stellar multisig account supplied as `admin` at construction. Officers, attesters, the custodian and the minter have no upgrade power. On each application contract the governor may schedule one uploaded Wasm hash, with a fixed **48-hour** delay measured from ledger close time, and may cancel before execution. Anyone can execute only the exact pending hash after the delay. Execution consumes the proposal and replaces code atomically. Host rejection leaves the proposal intact. A cancelled or executed proposal cannot be replayed without a fresh schedule and full delay. The delay is an engineering choice for review, independent of notice deadlines. [Stellar contract upgrades](https://developers.stellar.org/docs/build/smart-contracts/example-contracts/upgradeable-contract)

The governor is trusted with future code. The delay allows observers to inspect the Wasm, it cannot prove that future code respects this spec. Before scheduling, verify reproducible Wasm and exercise upgrade fixtures containing open/closed cases, multiple holds, revoked officers, attester epochs, an open funded escrow and reserve/issuance history. New code must decode the previous storage and complete pre-upgrade trades under their original signed format. Constructors do not run again. An incompatible storage or signing change requires a separate deployment or a separately reviewed migration protocol. Watchers retain the ABI and active code hash by contract and ledger.

## Rule document and deployment binding

The normative Draft 2020-12 [JSON Schema](rule-set.schema.json) is part of this specification. New documents are UTF-8 JSON at `rules/<lowercase two-letter code>.json` and declare `schema_version: 2`. The two byte-identical unversioned build-week files are readable as v1. They are ineligible for v2 deployment. Changing one requires migration to the v2 schema.

| Field | Semantics in v2 |
| --- | --- |
| `jurisdiction, name, checked, sources` | Stable uppercase code, display name, document review date and source dictionary. Each source has title, issuing authority and primary HTTPS URL. |
| Rule envelope | `{value, source, ref, checked, note}`. Source is a key in the same document. Ref identifies a section, paragraph, or the index/notice checked for an unpublished rule. Checked is an ISO date. The citation applies to each descendant unless overridden by `citations`, a map from RFC 6901 pointers relative to `value` to `{source, ref, checked}`. Use the nearest ancestor's citation. The note explains uncertainty or inference. |
| `case_authorities` | `null` for an unpublished policy, otherwise an object with `freeze,unfreeze,clawback,unfreeze_hold_authorities,clawback_requires_hold`. Each action is a unique array of opaque authority identifiers or `null`. An empty array means a **verified** absence of permitted authorities. The nullable `unfreeze_hold_authorities` map pairs each release authority with the original freeze authorities it may release. Missing map or missing entry means unknown. A present empty list permits none. The nullable Boolean `clawback_requires_hold` records whether an active hold is required. IDs map verbatim to Soroban `Symbol`. No jurisdiction or authority enum is compiled into contracts. |
| `freeze_notice, unfreeze_notice, clawback_notice` | One independent envelope per action. A published value has `to`, optional `to_if_relevant` and exactly one of `within_hours` or `without_delay: true`. Optional `by_authority` replaces recipient lists for that authority and can override timing and reference. Omitted override timing inherits the base timing. `false` means a cited determination that no filing is required. `null` means unknown. |
| `p2p_identity_check` | `null` or a nonempty list of identifier **field names** to compare within the provider. Unknown or unsupported checks stop signing. Only the Boolean outcome appears in the signed message. |
| `min_reserve_bps` | `null` or a positive u32 count of basis points. 10,000 bps is one unit of reserve per unit of supply. |

Validate with date/URI format checks, source-key resolution, citation-pointer resolution and filename/code agreement. Reject invalid documents before a network call. A source link alone does not establish that a rule was verified. A partial publication leaves each unknown value explicitly `null`, explains what publication is awaited and never inherits another jurisdiction's values.

Each deployment selects **one** rule file. `policy_hash = SHA-256(exact UTF-8 file bytes, including the final newline if present)`. Archive the bytes under that digest for audit. Build constructor arguments mechanically from the same bytes and record the network passphrase, reset epoch (one agreed ledger hash shared by all deployments indexed on that incarnation of testnet), deployment ledger and its hash, jurisdiction, policy hash, ABI version, issuer, asset, token, application addresses, Wasm hashes and public constructor arguments in the deployment manifest. Preserve past deployments. Verify the expected hash on chain and the constructor arguments against the manifest before accepting events or enabling the signer. A policy revision is a new versioned configuration. This version uses fresh testnet deployment instances for revisions. It does not rewrite old decisions.

| Unpublished value | Required behavior even if the contract is invoked directly |
| --- | --- |
| All case authorities, or one action list | Construct an inert configuration or disable just that action. Opening a case requires membership in at least one known list. If no known list authorizes opening and at least one list is pending, opening returns `RulePending`. A pending action returns `RulePending`. A known list that omits the authority returns `AuthorityNotPermitted`. Onboarding remains an independent officer permission and cannot lift a hold. |
| Identity match | The deployer passes `identity_enabled=false`. Both opening and release return `RulePending`, and the signer refuses. Refund of existing custody remains available at expiry. |
| Notice rule | Persist the event and exactly one `rule_pending` record with no deadline, recipients or claim of filing. Show the rule note. An explicit `false` yields an auditable `not_required` decision. Neither state blocks the on-chain action. |
| Reserve ratio | `None` disables minting with `RulePending`, including a zero-supply token. Attestations can be recorded for observation. The dashboard displays “reserve rule pending.” |

**Adding a jurisdiction for these controls** means adding a validated file, generating configuration and registering its deployment. Install the same Wasm hashes for any jurisdiction at the same ABI version. Tests must use two policies against identical Wasm and compare their outcomes, including explicit pending results. New authority IDs, recipients, time limits and provider field names are data. A genuinely new control requires an interface decision.

## v2 ABI conventions

Soroban arguments below omit the host `Env`. `A=Address`, `H=BytesN<32>`, `Sig=BytesN<64>`, `S=Symbol`, `V<T>=Vec<T>`, `?T=Option<T>`. A blank result is unit. Times are unsigned UNIX seconds from the ledger. Amounts are i128 integers in the SAC's seven-decimal base units. Scopes “admin”, “officer”, “seller”, “minter” and “guard” require Soroban authorization from that stored or validated address. Anyone may read or relay a signed statement. The human reporting officer submits notices outside the chain.

All writes, emitted events and token calls in a successful invocation commit together. A failed auth, token operation, signature verification or arithmetic operation leaves balances, case records, counters and events unchanged. Host auth/crypto/SAC failures preserve their native error domain. Each contract has its own application error numbers. Counters use checked arithmetic. Never recycle IDs, expired storage keys or signing epochs. Use persistent storage for historical facts and holds, extend TTL on use, monitor code/instance/record lifetimes and restore archived entries before resuming. A failed restoration blocks the action. It cannot manufacture an empty case, zero supply or a fresh trade ID.

### Shared by all three application contracts

| Function | Caller and effect |
| --- | --- |
| `policy_hash() -> H` | Public view of the constructor digest. |
| `schedule_upgrade(wasm_hash:H)` | Admin. Require no pending proposal. Store hash and `execute_after=now+172800`. |
| `pending_upgrade() -> ?Upgrade` | Public. `Upgrade={wasm_hash:H,execute_after:u64}`. |
| `cancel_upgrade(wasm_hash:H)` | Admin. Require matching pending hash and clear it. |
| `execute_upgrade(wasm_hash:H)` | Anyone. Require matching pending hash and `now >= execute_after`. Consume and call `update_current_contract_wasm`. |

Shared errors on each contract are `100 UpgradePending`, `101 UpgradeNotFound` (including a mismatched hash), `102 UpgradeTooEarly`, `103 ArithmeticOverflow` and `104 InvalidConfig`. A rejected Wasm upload, missing executable or invalid signature can surface as a host error.

### case_freeze

`Policy={freeze:?V<S>,unfreeze:?V<S>,clawback:?V<S>,unfreeze_hold_authorities:?Map<S,V<S>>,clawback_requires_hold:?bool}`. `Case={authority:S,reference_hash:H,opened_by:A,subjects:V<A>,open:bool}`. The order reference is a commitment to an off-chain, redacted order artifact carrying a fresh random nonce. Hash the approved artifact after excluding all personal data. A hash of a BVN, name, bank account number, or an unredacted order is forbidden. Store the artifact and nonce in restricted off-chain custody. The officer attests to the order, authority and subjects.

| Function | Caller and effect |
| --- | --- |
| `__constructor(admin:A,token:A,escrow:?A,guard:?A,policy_hash:H,policy:Policy)` | Deploy once. Bind immutable roles/addresses, digest and action lists. Validate distinct operational addresses. The optional guard enables the mint callback only for that address. |
| `set_officer(officer:A,enabled:bool)`, `is_officer(officer:A) -> bool` | Admin writes membership. Admin cannot also be an officer. Anyone reads. |
| `authorize(officer:A,account:A)` | Officer onboards a holder or the configured escrow. Refuse active holds. Record onboarding so lifting a hold cannot authorize a previously unapproved address. |
| `open_case(officer:A,case_id:u64,authority:S,reference_hash:H,subjects:V<A>)` | Officer. Fresh ID, permitted authority, 1–20 distinct subjects. Store once and emit opening. Reject the pooled escrow as a subject. |
| `open_case_and_freeze(officer:A,case_id:u64,authority:S,reference_hash:H,accounts:V<A>)` | Same opening and subjects, then freeze each in list order. Failure rolls back opening and all holds. |
| `freeze(officer:A,case_id:u64,account:A)` | Officer, open case, bound subject, permitted freeze authority. Add the unique (case, account) hold. SAC-deauthorize even on a zero balance. For a classic account without a trustline, record the hold and zero balance. |
| `unfreeze(officer:A,case_id:u64,hold_case_id:u64,account:A)` | Officer, open authorizing case bound to the account, permitted unfreeze authority. Read the original hold case and verify its authority appears in the release authority’s configured list. An absent map or key returns `RulePending`, and a list mismatch returns `HoldAuthorityNotPermitted`. Remove only the named existing hold. The event links both cases. Restore SAC authorization only for a previously onboarded holder with no remaining holds and an existing balance entry. Otherwise onboarding remains necessary. |
| `clawback(officer:A,case_id:u64,account:A,amount:i128)` | Officer, open case, bound subject and permitted clawback authority. Require positive amount and SAC eligibility. An unknown hold prerequisite returns `RulePending`. A true prerequisite requires at least one active hold on that account, otherwise return `ActiveHoldRequired`. An independently confiscated balance must first be frozen under a valid order to enter this supported path. The escrow pool is protected even when passed directly. |
| `close_case(officer:A,case_id:u64)` | Officer. Require an open case and zero outstanding holds issued by that case. Append one closure. |
| `get_case(case_id:u64) -> ?Case`, `has_hold(case_id:u64,account:A) -> bool`, `hold_count(account:A) -> u32` | Public views. Derive open/closed status from the immutable opening and single closure. Keep prior hold actions in the event history. |
| `mint_from_guard(to:A,amount:i128)` | Authenticated pinned guard only. Positive amount, authorized nonfrozen recipient. Forward to SAC mint. No generic admin, issuance, seizure or SAC-admin-transfer entry point. |

Application errors are `1 NotOfficer`, `2 CaseExists`, `3 CaseNotFound`, `4 CaseNotOpen`, `5 AuthorityNotPermitted`, `6 InvalidAmount`, `7 AdminCannotBeOfficer`, `8 InvalidAccountCount` (including duplicates), `9 AccountFrozen`, `10 RulePending`, `11 SubjectNotInCase`, `12 HoldExists`, `13 HoldNotFound`, `14 OutstandingHolds`, `15 ProtectedAccount`, `16 GuardDisabled`, `17 HoldAuthorityNotPermitted` and `18 ActiveHoldRequired`. Append opening, closure and each action independently. Never overwrite an earlier order, existing hold or its attribution. Ordinary wallet transfers while frozen fail in the SAC.

### p2p_escrow

`Trade={seller:A,buyer:A,amount:i128,expiry:u64,status:S}`, with `Open`, `Released` and `Refunded`. The configured SAC holds pooled balances. Only release to the stored buyer and refund to the stored seller can move trade custody. Seizure is a v1-only outcome visible in historical feeds.

| Function | Caller and effect |
| --- | --- |
| `__constructor(admin:A,token:A,policy_hash:H,identity_enabled:bool,attester_key:?H)` | Bind the configuration. Store key epoch 1 if a key was supplied, otherwise epoch 0. |
| `set_attester(key:?H)`, `get_attester() -> (u32,?H)` | Admin rotates or revokes. Every successful write increments the epoch, including re-enabling a previously used public key. `None` immediately disables signing authority. Anyone reads. |
| `open_trade(seller:A,buyer:A,amount:i128,expiry:u64) -> u64` | Seller signs. Require enabled identity policy, active attester, a buyer distinct from both the seller and this escrow, positive amount and `now < expiry <= now+604800`. Transfer to escrow and allocate the next ID starting at 1. |
| `release_message(trade_id:u64) -> Bytes` | Return the canonical v2 bytes for an open trade under the active epoch. Pending policy or missing key fails. |
| `release(trade_id:u64,attestation:Bytes,signature:Sig)` | Anyone. Require an open trade, enabled identity policy, active key, `now < expiry` and authorized seller and buyer. Compare bytes to the canonical message, verify signature, transfer to buyer and mark released atomically. |
| `refund(trade_id:u64)` | Anyone when `now >= expiry`. Transfer to stored seller and mark refunded atomically. A frozen seller can retry after authorization is restored. |
| `get_trade(trade_id:u64) -> ?Trade` | Public. |

Errors are `1 InvalidAmount`, `2 InvalidExpiry`, `3 TradeNotFound`, `4 TradeNotOpen`, `5 Expired`, `6 NotExpired`, `7 AttestationMismatch`, `8 SellerFrozen`, `9 BuyerFrozen`, `10 RulePending`, `11 AttesterRevoked` and `12 SameParty`. Opening a trade with the escrow as buyer returns `SameParty` before custody or ID allocation. After an upgrade, a pre-existing trade with that buyer rejects both release-message generation and settlement with `SameParty`. The seller can still refund it at expiry. A bad Ed25519 signature raises the native crypto error. The mock KYC signer simulates the configured checks, labels its output “mock” and emits no input identities. A real provider must establish the payment-account holder matches the verified buyer.

### reserve_guard · stretch interface

`Report={amount:i128,observed_at:u64,epoch:u32}`. `issued_upper` is cumulative guarded issuance as defined in ADR 1. The custodian attests to reserve assets valued in token base units. Valuation and the underlying institution's truthfulness are off-chain trust assumptions. Label the testnet custodian as a mock.

| Function | Caller and effect |
| --- | --- |
| `__constructor(admin:A,minter:A,case_freeze:A,token:A,policy_hash:H,min_reserve_bps:?u32,max_age_secs:u64,custodian_key:?H)` | Require a positive maximum age and a positive ratio when supplied. Set issuance to zero. Bind minter, callback and token. Same epoch initialization as escrow. |
| `set_custodian(key:?H)`, `get_custodian() -> (u32,?H)` | Admin rotates/revokes with a fresh epoch and invalidates earlier reports for minting. Anyone reads. |
| `reserve_message(amount:i128,observed_at:u64) -> Bytes` | Public. Return the canonical signing bytes under the active epoch. |
| `attest_reserves(amount:i128,observed_at:u64,signature:Sig)` | Anyone. Verify active key, nonnegative reserve, a strictly newer observation than the last accepted one, `observed_at <= now` and `now-observed_at <= max_age_secs`. Store even an adverse report and expose the shortfall. |
| `mint(to:A,amount:i128)` | Minter signs. Require a published ratio, positive amount, current-epoch report and acceptable age. Compute `post=issued_upper+amount` in checked arithmetic. Accept exactly when `reserves × 10000 >= ratio_bps × post`. Use widened products or ceiling division, never round required reserves down. Commit the pinned case contract's mint and counter together. |
| `get_reserves() -> ?Report`, `issued_upper() -> i128` | Public. The last historical report may remain visible after revocation. It cannot authorize issuance. |

Errors are `1 InvalidAmount`, `2 InvalidObservationTime`, `3 ReportNotNewer`, `4 CustodianRevoked`, `5 MissingReport`, `6 StaleReport`, `7 InsufficientReserves` and `10 RulePending`. On rotation a report from the old epoch is unavailable for minting (`MissingReport`). Every successful mint covers post-mint issuance against the accepted report. An off-chain loss or a later adverse report can reduce actual coverage. It blocks further minting and must remain visible.

## Signing bytes

Ed25519 signs the **raw XDR serialization of one SCVal of type SCV_VEC**. Encode the present vector, its element count, then the typed elements below in order using ordinary Stellar XDR discriminants, big-endian integers and four-byte padding. No envelope, prehash, JSON, base64 text, or additional SCV_BYTES wrapper is signed. `network_id` is SHA-256 of the UTF-8 bytes of the exact network passphrase. `Address` uses SCV_ADDRESS with the full SCAddress discriminant and payload. `H` uses SCV_BYTES with length 32. Key epoch is the stored u32. A submitted signature is 64 raw bytes.

```text
release   = [Symbol("RBREL2"), H(network_id), Address(escrow), U64(trade_id),
             Address(buyer), I128(amount), Address(token), U64(trade.expiry),
             U32(attester_epoch), Bool(true)]
reserves  = [Symbol("RBRES1"), H(network_id), Address(reserve_guard), Address(token),
             I128(amount), U64(observed_at), U32(custodian_epoch)]
```

The final release Boolean means “matched.” No other identity statement or payment reference is encoded. Use `env.ledger().network_id()` and `env.current_contract_address()` on chain. The attester independently builds the bytes and compares them to the read-only message function before signing. The trade's expiry is also its attestation expiry. The guard's configured maximum age limits the reserve signature.

**Cross-language vector.** Use zero network bytes, SCAddress contract payload bytes `e5×32` (escrow), `e6×32` (guard), `b0×32` (buyer), `aa×32` (token), trade 1, amount 123456789, timestamp 1700000000 and epoch 1. The release encodes to 248 bytes with SHA-256 `cf3dc17dff13f0b46c0907177a7dd9f3b9ae2c5b40ae808289cf48e9c1b11a22`. The reserve message encodes to 188 bytes with SHA-256 `450ece86ba717dd75d3e805ee6f83dc4d73810aa599b55ac6cc13b58a45e478d`. These digests identify the raw messages for tests.

## v2 event dictionary

Only successful contract events count. First topic is the exact lowercase symbol. Remaining topics appear in the listed order. Data is an SCV_MAP with symbol keys matching the supplied field names. Types follow the ABI. `officer, account, buyer, seller, to` are A. `case_id, hold_case_id, trade_id, expiry, execute_after, observed_at` are u64. `balance, amount, issued_upper` are i128. `epoch, remaining_holds` are u32. `authority` is S, `reference_hash, wasm_hash` are H. `key` is ?H. `enabled` is bool and `subjects` is V<A>. A transaction may contain several events with distinct RPC event IDs. The watcher adds ledger, close time, contract and tx hash from the RPC envelope.

| Contract | First topic | Extra topics | Data fields |
| --- | --- | --- | --- |
| All apps | `upgrade_scheduled` | wasm_hash | execute_after |
| All apps | `upgrade_cancelled`, `upgrade_executed` | wasm_hash | execute_after |
| Case | `officer_set` | officer | enabled |
| Case | `authorized` | account | officer |
| Case | `case_opened` | case_id | officer, authority, reference_hash, subjects |
| Case | `case_closed` | case_id | officer, authority, reference_hash |
| Case | `frozen` | case_id, account | officer, authority, reference_hash, balance |
| Case | `unfrozen` | case_id, account | officer, authority, reference_hash, hold_case_id, remaining_holds |
| Case | `clawed_back` | case_id, account | officer, authority, reference_hash, amount |
| Escrow | `attester_set` | epoch | key |
| Escrow | `trade_opened` | trade_id | seller, buyer, amount, expiry |
| Escrow | `trade_released` | trade_id | buyer, amount, epoch |
| Escrow | `trade_refunded` | trade_id | seller, amount |
| Guard | `custodian_set` | epoch | key |
| Guard | `reserves_attested` | epoch | amount, observed_at |
| Guard | `minted` | to | amount, issued_upper, observed_at |

Constructors and reads emit no application event. `mint_from_guard` emits only the native SAC mint event from the child call. Count the guard's `minted` once in the application feed. SAC events are separate protocol events with their own ABI. Do not treat token transfers as case decisions.

## Durable history and dashboard boundary

RPC is the ingestion source. Its standard window is about a week, provider-configurable. The observed testnet reported 120,960 retained ledgers. Query `getHealth` for the actual oldest and latest ledger. An archived contract storage entry is not an archive of events. [Stellar getEvents](https://developers.stellar.org/docs/data/apis/rpc/api-reference/methods/getEvents)

1. Run one writer per indexed deployment stream. Persist the network/reset identity, earliest deployment ledger, opaque scan cursor, scanned-through ledger, normalized original events, immutable rule documents and first-draft decisions. Archive past manifest revisions. Uniqueness is `(network_epoch,contract_id,rpc_event_id)`. Atomically commit a fetched page, its draft decisions and cursor. Empty pages may still advance the scan. A failed or partial write must replay the same page. For this testnet workload a single-writer atomic state file with durable flush and recovery is sufficient.
2. On startup or a rejected cursor, compare durable coverage to RPC retention. If an unscanned interval has aged out, persist the missing range, mark history incomplete, stop advancing and exit nonzero in once-mode. Continuous mode raises an operator-visible error and waits for restoration. Recover only by verified archival backfill covering the gap or by starting a distinct reset epoch. Keep original evidence. Never present an incomplete quarter as complete.
3. One audit decision per freeze, unfreeze and clawback. Resolve the policy digest pinned to the event's deployment. Compute `occurred_at` from ledger close UTC and `deadline` from that timestamp plus the verified hours. “Without delay” has deadline equal to close time. A human records submission time, channel and opaque receipt ID off chain. A deadline is never evidence that a notice was sent. A newly published rule must not silently revise an older draft.
4. Serve dashboard history from the watcher's durable projection, including retired deployments. The supported same-host interface is a JSON file at `RULEBOOK_FEED` (default `data/feed.json`), rebuilt from committed state after a crash. The server-side dashboard reads it. A recorded replay uses `deployments/testnet-feed.json` with an explicit recorded badge and original generation time. Disconnected, failed and empty live feeds are distinct from replay. CSV/PDF and historical screens query this same projection.

**Feed v2 wire format.** JSON object fields are `schema_version:2, network:"testnet", network_epoch, generated_at, last_ledger, cursor, watcher, rule_sets, events, cases, actions, trades, notices, reserves`. Arrays are present, including when empty. `network_epoch` is the manifest deployment/reset anchor identifying the stream. Use RFC 3339 UTC strings for times, hex for hashes, StrKey for addresses, numbers for u32/ledger fields and decimal strings for u64/i128. Null denotes unavailable data. A deployment is identified by its contract address and epoch, not by jurisdiction alone.

| Record | Fields required by consumers |
| --- | --- |
| `watcher` | `last_ok_at,last_error,scanned_to,tip,gaps,complete`. Gaps give inclusive `from_ledger,to_ledger,detected_at`. Sanitize errors to category and location. |
| `rule_sets` | `jurisdiction,name,checked,policy_hash,deployed,entries`. Entries resolve each rule envelope, including source URL and reference. |
| `events` | `id,network_epoch,contract,name,topics,data,ledger,at,tx`. Topics exclude the name. Preserve the original event's types/XDR in durable state for re-decoding. |
| `cases` | `network_epoch,jurisdiction,contract,case_id,authority,reference_hash,officer,subjects,status,opened_at,tx`. Opening transaction is permanent. Closure is a separate event. |
| `actions` | `id,network_epoch,jurisdiction,contract,kind,case_id,account,officer,authority,reference_hash,amount,balance,hold_case_id,remaining_holds,ledger,at,tx`. Fields irrelevant to the action are null. |
| `trades` | `network_epoch,jurisdiction,contract,trade_id,seller,buyer,token,amount,expiry,status,updated_at,tx`. `tx` links the latest transition. Prior transitions remain in events. |
| `notices` | `id,network_epoch,contract,jurisdiction,case_id,account,action,occurred_at,detected_at,deadline,to,to_if_relevant,without_delay,policy_hash,rule_source,rule_ref,rule_note,body,status,stage,submission,tx`. ID is stable per source event within its composite key. Status is `draft|rule_pending|not_required`. Stage is `open|T-12h|T-2h|overdue|submitted|submitted_late|rule_pending|not_required`. Submission is null or `{submitted_at,channel,receipt}`. |
| `reserves` | `network_epoch,jurisdiction,contract,token,policy_hash,min_reserve_bps,issued_upper,amount,observed_at,max_age_secs,status,tx`. Status is `rule_pending|unattested|stale|underbacked|covered`. Show the mock custodian label. |

Stage uses ledger event time for the deadline and current UTC time for remaining time. With a valid receipt, submission at or before the deadline is `submitted`, later is `submitted_late`. A required unsent notice is `overdue` strictly after the deadline, then by increasing time left the stages are `T-2h` (up to two hours), `T-12h` (up to twelve hours) and `open`. The pending and no-filing decisions keep their respective stages. Compare instants before formatting.

Keep the v1 decoder for archived rows. Never create fictional v2 facts when a v1 field is absent. A generated explorer link takes its network and transaction hash from the event. Treat short-hash design notes and expected simulation refusals as descriptions, never as full transaction receipts.

## Build-week ABI reference · v1 only

The following inventory is for the recorded contracts and the unshipped reserve stub. The native SAC is the network contract. Its standard transfer and ancillary methods are defined by Stellar. Rulebook uses `authorized`, `set_authorized`, `clawback`, `mint`, `balance`, `transfer` and the initial `set_admin` handover. The v1 seizure also calls `burn`. [Stellar Asset Contract interface](https://developers.stellar.org/docs/tokens/stellar-asset-contract) [Case source](../contracts/case_freeze/src/lib.rs) · [Escrow source](../contracts/p2p_escrow/src/lib.rs) · [Reserve stub](../contracts/reserve_guard/src/lib.rs)

| v1 contract | Actual functions and callers |
| --- | --- |
| Case | `__constructor(admin:A,token:A,freeze_authorities:V<Authority>,clawback_authorities:V<Authority>)`. Admin calls `set_officer(officer:A,enabled:bool)` and `set_token_admin(new_admin:A)`. Officer calls `authorize(officer:A,account:A)`, `open_case(officer:A,case_id:u64,authority:Authority,reference_hash:H)`, `open_case_and_freeze(officer:A,case_id:u64,authority:Authority,reference_hash:H,accounts:V<A>)`, `close_case(officer:A,case_id:u64)`, `freeze/unfreeze(officer:A,case_id:u64,account:A)`, `clawback(officer:A,case_id:u64,account:A,amount:i128)` and `seize(officer:A,case_id:u64,escrow:A,trade_id:u64)`. Public views are `frozen_by(account:A)->?u64`, `get_case(case_id:u64)->?CaseV1` and `is_officer(officer:A)->bool`. |
| Escrow | `__constructor(case_freeze:A,token:A,attester_public_key:H)`. Seller calls `open_trade(seller:A,buyer:A,amount:i128,expiry:u64)->u64`. Anyone can call `release(trade_id:u64,attestation:Bytes,signature:Sig)`, `refund(trade_id:u64)`, `get_trade(trade_id:u64)->?TradeV1` and `release_message(trade_id:u64)->Bytes`. Only the case contract calls `seize(trade_id:u64)->(A,i128)`. |
| Reserve | `__constructor(admin:A,token:A,custodian_public_key:H,min_reserve_bps:u32)` stores configuration. `attest_reserves(amount:i128,timestamp:u64,signature:Sig)` and `mint(to:A,amount:i128)` are unimplemented. No application errors or events. |

`Authority` is the v1 unit enum `CourtOrder|RegulatoryDirective|FiuInstruction|SanctionsDesignation`. Its wire representation is a one-symbol SCV_VEC. `CaseV1={authority,reference_hash,opened_by,open}`. `TradeV1={seller,buyer,amount,expiry,status}` includes the `Seized` variant. Case errors are the v2 codes 1–9 only. Escrow errors are the v2 codes 1–8 only. The attester signs raw SCV_VEC XDR `[Symbol("RBREL1"), H(network_id), Address(escrow), U64(trade_id), Address(buyer), U64(expiry)]`. The repository includes the original byte and signature vector. [v1 test vector](../packages/watcher/src/attest.test.ts)

v1 events use the same topic/data convention. `officer_set`, `authorized`, `case_closed`, `frozen` and `clawed_back` have the layouts above with v1 enum authority. `case_opened` omits subjects. `unfrozen` omits hold_case_id and remaining_holds. `token_admin_set` has no extra topic and data `{new_admin:A}`. `seized` topics are `case_id, account` (seller), data `{amount,authority,escrow,officer,reference_hash,trade_id}`. `trade_opened` and `trade_refunded` match the v2 fields. `trade_released` omits epoch. `trade_seized` has topic `trade_id` and data `{seller,amount}`. No v1 upgrade, attester-management or reserve events exist.
