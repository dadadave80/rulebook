# Rulebook implementation plan

Testnet only, solo builder. Written on Sun Nov 29, 2026. The schedule assumes about 2h tonight and one full day on Nov 30.

**How this was checked.** Everything was read-only. Sources were the stellar-dev skills (`soroban`, `assets`, `data`), the soroban-sdk and soroban-env-host 29.0.1 source in `~/.cargo/registry`, `--help` output from CLI 30.0.1, and `@stellar/stellar-sdk` 17.4.0's typings.

**Where the skills are out of date:**
- The build target is `wasm32v1-none`.
- `keys generate` has no `--global`.
- Use `TokenClient` and `StellarAssetClient`; `token::Client` is deprecated.
- Use `#[contractevent]` with `.publish(&env)`; `events().publish` is deprecated.
- `--fee` is replaced by `--inclusion-fee`.
- `tx new payment --amount` is in stroops.
- Package names are hyphenated (`case-freeze`) but wasm file names use underscores (`case_freeze.wasm`).

**Step zero, before anything else:** confirm the submission deadline and its timezone. This plan assumes 20:00 WAT on Nov 30.

---

## 1. Goal and cut line

**Goal.** One scripted run on testnet, driven by `scripts/deploy.sh rules/ng.json` then `scripts/demo.sh rules/ng.json`:

1. The admin allowlists an officer.
2. **Case A, authority `CourtOrder`.** The officer freezes the `target` account, claws back 100 units, unfreezes it, then closes the case.
3. **Case B, authority `FiuInstruction`.** Freeze succeeds. Clawback is **rejected by the contract** with `Error(Contract, #5)` `AuthorityNotPermitted`. This shows up at simulation, so no transaction is sent. Then unfreeze and close.
4. **Watcher.** It drafts notices for `frozen` and `clawed_back`. Deadline and recipients come from the rule set's `freeze_notice` (NG: 24h, its `to` list, its `ref`). The rule's note is shown next to the recipients.
5. **Trade 1.** The seller escrows tokens. The mock attester confirms off chain that payment came from an account matching the buyer's `p2p_identity_check` fields, then signs. `release` pays the buyer, and a replay fails with `#4` `TradeNotOpen`.
6. **Trade 2.** Short expiry, then `refund`.
7. **Dashboard.** Shows rule sets, notices, the case log and trades. Ghana appears as "not deployable, values pending", with each null rule's note and source.
8. **Ghana beat.** `scripts/deploy.sh rules/gh.json` exits 1 before any network call. A watcher unit test shows that a notice drafted under the GH rules gets status `rule_pending`.
9. **Issuer.** It is locked by default at the end of deploy (master weight 0), as already decided.

**Must-have, in build order.** If time runs short, drop from the bottom up. Items marked ★ are never dropped.

1. ★ `case_freeze`: logic plus the core tests.
2. ★ First live deploy of `case_freeze`, with a freeze and a clawback on a G-account trustline. This is where the §4 checklist gets resolved.
3. ★ Watcher notice path: `notice.ts`, `project.ts`, a minimal `index.ts`, plus `node --test`.
4. `p2p_escrow`: logic plus the core tests and the signature vector.
5. `attest.ts`, the trade beats in `demo.sh`, and the escrow deploy.
6. Dashboard: a single page.
7. ★ README Getting started and Status. It goes last in time, but it is needed for submission, so it is never cut.

**If behind, drop in this order:**
1. Extra tests (marked "if time")
2. Dashboard styling
3. The refund beat
4. The dashboard trades section
5. The dashboard itself (show `jq . deployments/testnet-feed.json` instead)
6. The `release_message` view, which is kept only if the Rust/TS vectors already match
7. The whole `p2p_escrow` live demo (keep its unit tests)

**Cut this week:**
- `reserve_guard` and mint rights
- the reserve-ratio panel and exports (the README marks them "later")
- wallet or Freighter signing
- hosting
- `set_attester`
- a Ghana deployment
- the rules-hash drift check
- `SameParty`
- per-case freeze tracking, subject binding and a `Protected(Address)` list (documented as known limits)
- attribution of SAC events that bypass the contracts

---

## 2. Architecture summary

### 2.1 Roles and auth

| Role | Who | Stored | Can do |
|---|---|---|---|
| case_freeze admin | G identity `admin` | instance `Admin` | `set_officer` (cannot add itself), `set_token_admin` (emergency or upgrade hatch) |
| Officer | the deploying operator's compliance staff (G-accounts). Not regulators. | persistent `Officer(Address) -> ()` | `open_case`, `close_case`, `freeze`, `unfreeze`, `clawback` |
| SAC admin | the case_freeze contract, after the handoff | inside the SAC | `set_authorized`, `clawback`, `set_admin` |
| p2p_escrow admin | `admin` | instance `Admin` | nothing this week |
| Attester (mock KYC and payment check) | ed25519 key of identity `attester`, **not funded** | instance `AttesterPublicKey` | signs release messages off chain |
| Seller | G-account | in the `Trade` record | `open_trade` |
| Anyone | — | — | `release` (the signature is the authorisation) and `refund` (after expiry; pays only the stored seller) |

**Officer actions.** Each one calls `officer.require_auth()`, then checks the allowlist (`NotOfficer` if absent), then extends the officer entry's TTL.

**Case basis.** A case records its `Authority` and a `reference_hash`, which is the sha256 of the off-chain order document. No document text or personal data goes on chain. Any officer may act on any open case.

**SAC calls need no extra auth.** case_freeze calls `StellarAssetClient::new(&env,&token).set_authorized/clawback/set_admin` directly. The host treats the direct invoker contract as authorised (`soroban-env-host auth.rs:1187-1198`), so no `authorize_as_current_contract` is needed. Escrow payouts work the same way: `TokenClient::transfer(&env.current_contract_address(), ..)`.

**Trust assumptions and known limits, written into the README and `docs/design.md`:**
- **Single admin key.** `set_token_admin` can move SAC control out of Rulebook with no case attached. The dashboard flags `token_admin_set` in red.
- **Issuer bypass.** The issuer can act around Rulebook until it is locked. Locking is the default.
- **Officers are trusted on authority and target.**
  - The authority is self-declared.
  - A case is not bound to one account.
  - Any open case can unfreeze any account (the decided rule: unfreeze needs only an open case).
  - Accounts should be unfrozen before close; otherwise unfreezing needs a new case.
- **The freeze is SAC deauthorisation.** The trustline goes to "authorized to maintain liabilities", so existing DEX offers can still fill. Clawback cannot reach amounts locked as selling liabilities.
- **No trustline, no freeze.** A G-account without a trustline cannot be frozen; it fails with a host storage error.
- **Escrow pool.** Freezing or clawing back the escrow C-address hits every trade. Officers must never target it.
- **Idle cases.** Open cases idle for more than 30 days rely on protocol auto-restore.
- **Event retention.** RPC keeps events for about 7 days, so the committed feed snapshot is the durable record.

### 2.2 Storage keys

**TTL constants, both contracts:**
```rust
const DAY: u32 = 17_280; const BUMP_THRESHOLD: u32 = 7 * DAY; const BUMP_TO: u32 = 30 * DAY;
```
- Each state-changing entrypoint calls `env.storage().instance().extend_ttl(BUMP_THRESHOLD, BUMP_TO)`.
- `env.storage().persistent().extend_ttl(&key, BUMP_THRESHOLD, BUMP_TO)` runs on every write, on every read of an open record, and on `Officer(o)` inside `require_officer`.

**case_freeze**
```rust
#[contracttype] #[derive(Clone)]
pub enum DataKey { Admin, Token, FreezeAuthorities, ClawbackAuthorities, Officer(Address), Case(u64) }
#[contracttype] #[derive(Clone, Debug, Eq, PartialEq)]
pub struct Case { pub authority: Authority, pub reference_hash: BytesN<32>, pub opened_by: Address, pub open: bool }
```
- Instance storage: `Admin`, `Token`, `FreezeAuthorities`, `ClawbackAuthorities`. These exist already.
- Persistent storage: `Officer(Address)` and `Case(u64)`.
- Closed cases are kept, and case IDs are never reused.

**p2p_escrow**
```rust
#[contracttype] #[derive(Clone)]
pub enum DataKey { Admin, Token, AttesterPublicKey, NextTradeId, Trade(u64) }
#[contracttype] #[derive(Clone, Copy, Debug, Eq, PartialEq)]
pub enum TradeStatus { Open, Released, Refunded }
#[contracttype] #[derive(Clone, Debug, Eq, PartialEq)]
pub struct Trade { pub seller: Address, pub buyer: Address, pub amount: i128, pub expiry: u64, pub status: TradeStatus }
const MAX_TRADE_SECS: u64 = 7 * 86_400;
```
- Instance storage: `Admin`, `Token`, `AttesterPublicKey`, `NextTradeId`. `NextTradeId` is read with `unwrap_or(1)`.
- Persistent storage: `Trade(u64)`.
- Settled trades keep their status record; they are not deleted. A trade lasts at most 7 days, which is less than the 30-day TTL.

### 2.3 Errors
Both enums: `#[contracterror] #[derive(Copy, Clone, Debug, Eq, PartialEq, PartialOrd, Ord)] #[repr(u32)]`. Entrypoints return `Result<_, Error>`.
```rust
// case_freeze
pub enum Error { NotOfficer = 1, CaseExists = 2, CaseNotFound = 3, CaseNotOpen = 4, AuthorityNotPermitted = 5, InvalidAmount = 6, AdminCannotBeOfficer = 7 }
// p2p_escrow
pub enum Error { InvalidAmount = 1, InvalidExpiry = 2, TradeNotFound = 3, TradeNotOpen = 4, Expired = 5, NotExpired = 6, AttestationMismatch = 7, SellerFrozen = 8 }
```

**Failures that are not typed errors:**
- A failed `require_auth` is a host auth error.
- A bad signature in `ed25519_verify` traps, so tests assert `is_err()`.
- SAC errors pass through as `Error(Contract, #N)`: `#10` BalanceError, `#11` BalanceDeauthorizedError. SAC also has `#4` UnauthorizedError and `#5` AuthenticationError, which share numbers with our codes. Demo assertions therefore also check which call failed.

### 2.4 Events
All events use `#[contractevent]` and `.publish(&env)`.
- **Topics.** The prefix is the struct name in snake_case (`derive_event.rs:126`). Only fields marked **`#[topic]`** become topics, in declaration order. Declare the topic fields first.
- **Data.** Every other field goes into a data map sorted by name.
- **Authority** always goes in the data, never a topic. Its ScVal is `Vec[Symbol("CourtOrder")]`, which the watcher flattens to `"CourtOrder"`.

| Contract | Struct | `#[topic]` fields → topics | Data map |
|---|---|---|---|
| cf | `OfficerSet` | `officer` → `["officer_set", officer]` | `{enabled}` |
| cf | `TokenAdminSet` | — → `["token_admin_set"]` | `{new_admin}` |
| cf | `CaseOpened` | `case_id: u64` | `{authority, officer, reference_hash}` |
| cf | `CaseClosed` | `case_id` | `{authority, officer, reference_hash}` |
| cf | `Frozen` | `case_id`, `account` | `{authority, balance: i128, officer, reference_hash}` |
| cf | `Unfrozen` | `case_id`, `account` | `{authority, officer, reference_hash}` |
| cf | `ClawedBack` | `case_id`, `account` | `{amount: i128, authority, officer, reference_hash}` |
| esc | `TradeOpened` | `trade_id: u64` | `{amount, buyer, expiry, seller}` |
| esc | `TradeReleased` | `trade_id` | `{amount, buyer}` |
| esc | `TradeRefunded` | `trade_id` | `{amount, seller}` |

- In `Frozen`, `balance` is `TokenClient::balance(&account)`, read in the same call. A notice can state the frozen value.
- Events carry no jurisdiction or token. The watcher maps contract ID to jurisdiction and token through `deployments/testnet.json`.
- The watcher filters on Rulebook contract IDs only, so the SAC's own events are not seen. Attributing bypass actions is post-buildathon work.

```rust
#[contractevent] pub struct Frozen { #[topic] pub case_id: u64, #[topic] pub account: Address,
    pub officer: Address, pub authority: Authority, pub reference_hash: BytesN<32>, pub balance: i128 }
```

### 2.5 Attestation format: `p2p_escrow::release`, v1

**Signed bytes:** the ScVal XDR of a positional tuple.
```rust
const RELEASE_TAG: Symbol = symbol_short!("RBREL1");
fn message(env: &Env, trade_id: u64, buyer: &Address, expiry: u64) -> Bytes {
    (RELEASE_TAG, env.ledger().network_id(), env.current_contract_address(), trade_id, buyer.clone(), expiry).to_xdr(env)
}   // soroban_sdk::{symbol_short, xdr::ToXdr, Symbol, Bytes}
```
The signature is raw ed25519 over those bytes, with no pre-hash, by the key whose 32 raw bytes are `attester_public_key`.

**What the signature means.** "The fiat payment for trade N was received from a bank account whose fields named in the rule set's `p2p_identity_check` match the verified buyer." For NG those fields are the account name and BVN. The check happens off chain, and no identifiers go on chain. The byte layout stays within the decided scope (trade ID, buyer and expiry, plus domain separation).

**Domain separation:**
- `RBREL1` names the purpose and version. Any layout change bumps it to `RBREL2`.
- `network_id` is sha256 of the network passphrase. It is `cee0302d…d472` on testnet and `[0;32]` in unit tests.
- `current_contract_address()` ties the signature to one escrow instance.

**Binding.** The contract rebuilds the expected bytes from the **stored** buyer and expiry and requires `attestation == expected` (`AttestationMismatch`). It then runs `env.crypto().ed25519_verify(&pk, &expected, &signature)`.

**Replay protection.** No nonce is needed:
- `trade_id` comes from a counter.
- `status == Open` is checked, and `Released` is set before the transfer.
- `release` requires `now < expiry`; `refund` requires `now >= expiry`. At `now == expiry`, refund wins.

**`release` order:**
1. Load the trade, else `TradeNotFound`.
2. `Open`, else `TradeNotOpen`.
3. `now < expiry`, else `Expired`.
4. `StellarAssetClient::authorized(&trade.seller)`, else `SellerFrozen`. This blocks a frozen seller's escrow from going to a colluding buyer.
5. `attestation == expected`, else `AttestationMismatch`.
6. `ed25519_verify`.
7. Set `Released` and write the trade.
8. Transfer contract → buyer. A frozen buyer reverts here with SAC `#11`.
9. `TradeReleased`.

**Standards.** This is not SEP-53, and wallet `signMessage` cannot produce it, by design. SEP-8 and SEP-57 are cited only as prior art.

**TS signer, verified byte-identical to Rust on 17.4.0.** In 17.4.0, `hash()` and `toXDR()` return a `Uint8Array`; `nativeToScVal(Uint8Array)` still gives the right `scvBytes`.
```ts
const networkId = hash(Buffer.from(Networks.TESTNET));            // Uint8Array(32)
const msg = Buffer.from(xdr.ScVal.scvVec([
  nativeToScVal("RBREL1", { type: "symbol" }),
  nativeToScVal(networkId),
  new Address(contractId).toScVal(),
  nativeToScVal(BigInt(tradeId), { type: "u64" }),
  new Address(buyer).toScVal(),
  nativeToScVal(BigInt(expiry), { type: "u64" }),
]).toXDR());
const sig = Buffer.from(Keypair.fromSecret(secret.trim()).sign(msg));
// hex output always via Buffer.from(x).toString("hex")
```

### 2.6 How trade funds are held and moved

**`open_trade`:**
1. `seller.require_auth()`.
2. `amount > 0`, else `InvalidAmount`.
3. `now < expiry <= now + MAX_TRADE_SECS`, else `InvalidExpiry`. Short-circuit order avoids underflow.
4. `id = NextTradeId.unwrap_or(1)`; store `id + 1`.
5. `TokenClient::transfer(&seller, &env.current_contract_address(), &amount)`. The seller's auth covers this sub-invocation.
6. Store the `Trade` as `Open` and emit `TradeOpened`.

**Where the tokens sit.** The SAC holds them under the escrow C-address. That balance is clawback-enabled because it is created after the issuer flags are set (`balance.rs:131`).

**Payouts.** `release` pays contract → buyer; `refund` pays contract → seller.

**Freeze interactions:**
- A frozen seller blocks `release` (`SellerFrozen`) and `refund` (SAC `#11`).
- A frozen buyer blocks `release`.
- The demo freezes a separate `target` account only.

### 2.7 How rule values become constructor args (`scripts/deploy.sh`)

**`case_authorities`:**

| Rule file | What deploy does |
|---|---|
| `.case_authorities.value == null` | exit 1 **before any network call or build**, printing `.note`. `gh.json` stops here. |
| `.value.freeze` is empty | exit 1 |
| `.value.clawback == []` | warn "clawback disabled" and continue |

`FREEZE=$(jq -c '.case_authorities.value.freeze' "$RULES")` and the same for `CLAWBACK` are passed as `--freeze_authorities "$FREEZE" --clawback_authorities "$CLAWBACK"`. The value is a JSON array of variant names. An unknown name fails locally with "Unknown case X for Authority".

**`p2p_identity_check`:** if `null`, the p2p_escrow deploy is skipped. Otherwise the value is not passed to the contract; the attester reads it.

**`attester_public_key`:**
```sh
ATTESTER_HEX=$(stellar strkey decode "$(stellar keys public-key attester)" | jq -r .public_key_ed25519)
```
- Assert `${#ATTESTER_HEX} -eq 64`.
- Never pass a G-address here: that encodes an Address, which is the wrong type.

**`freeze_notice`:** read by the watcher only.

**`min_reserve_bps`:** unused (`reserve_guard` is cut).

### 2.8 Watcher → dashboard data contract

**Input:** `deployments/testnet.json`. It is committed and holds public data only.
```json
[{"jurisdiction":"NG","rules":"rules/ng.json","ledger":123456,"asset":"RBK:G…","issuer":"G…","token":"C…",
  "contracts":{"case_freeze":"C…","p2p_escrow":"C…"}}]
```

**Output:**
- `data/feed.json` is the live file. It is gitignored and written atomically (`.tmp`, then `rename`).
- After the final run, copy it to **`deployments/testnet-feed.json`**. That copy is committed: public data only, the durable record after RPC retention expires.
- The dashboard reads `RULEBOOK_FEED` ?? `data/feed.json` ?? `deployments/testnet-feed.json`.

**Encoding rules.** u64 and i128 values become strings, bytes become hex, `ledger` is a number, and `ref` is normalised to `null` when absent. In `gh.json`, `case_authorities` and `min_reserve_bps` have **no** `ref` key, so type it as `ref?: string`.

```json
{ "generated_at":"ISO","network":"testnet","cursor":"…","last_ledger":123,
  "rule_sets":[{"jurisdiction":"GH","name":"…","checked":"2026-11-21","deployed":false,
     "entries":{"case_authorities":{"value":null,"ref":null,"note":"…","source":{"title":"…","url":"…"}}, "freeze_notice":{…}, "p2p_identity_check":{…}, "min_reserve_bps":{…}}}],
  "cases":[{"jurisdiction":"NG","contract":"C…","case_id":"1","authority":"CourtOrder","reference_hash":"ab…","officer":"G…","status":"open|closed","opened_at":"ISO","tx":"…"}],
  "actions":[{"id":"<rpc event id>","jurisdiction":"NG","kind":"frozen|unfrozen|clawed_back|token_admin_set","case_id":"1","account":"G…","amount":null,"balance":"…","authority":"CourtOrder","reference_hash":"ab…","officer":"G…","ledger":1,"at":"ISO","tx":"…"}],
  "notices":[{"id":"<rpc event id>","jurisdiction":"NG","action":"frozen","case_id":"1","account":"G…","occurred_at":"ISO",
     "deadline":"ISO|null","to":["…"],"rule_ref":"…|null","rule_note":"…","rule_source":{"title":"…","url":"…"}|null,"status":"draft|rule_pending","body":"…","tx":"…"}],
  "trades":[{"jurisdiction":"NG","contract":"C…","trade_id":"1","seller":"G…","buyer":"G…","amount":"500000000","expiry":"…","status":"open|released|refunded","updated_at":"ISO","tx":"…"}],
  "events":[ /* normalised raw events; project() folds these */ ] }
```

**Notice rule:**
- `NOTICE_ACTIONS = ["frozen","clawed_back"]` is a neutral default, documented as such. It is not a regulatory claim.
- **When the rule has a value:** `deadline = occurred_at + freeze_notice.value.within_hours` and `to = freeze_notice.value.to`.
- **When the value is null:** `deadline: null`, `to: []`, `status: "rule_pending"`.
- The `ref`, `note` and source are always copied. Conditional recipients stay in `rule_note`, which the dashboard shows next to `to`.

**Ghana.** `rule_sets` is built from **every** `rules/*.json`, so GH appears even though it is never deployed.

**Dashboard.** It reads the file per request. It has no SDK, no RPC access and no rules logic.

---

## 3. Tasks

### A. Housekeeping (0.25h)
- **`.gitignore`:** add `data/` and `**/test_snapshots/`.
- **Untrack snapshots:** `git rm -r --cached contracts/*/test_snapshots` in the same commit, because the three `registers.1.json` files are tracked today. Policy: snapshots are not committed.
- **Never commit:** keys, `.env*`, `.stellar/`, `.soroban/` or `data/`. `deployments/` is committed.
- **Commit and code rules:**
  - no AI attribution and no ponytail comments;
  - code, comments and tests stay jurisdiction-neutral, with country specifics only in `rules/*.json`, the README country sections and docs prose.

### B1. `contracts/case_freeze/src/lib.rs` and `src/test.rs` (2h logic, 1.5h core tests)
Add `#[cfg(test)] mod test;`. The stub signatures gain `env`.
```rust
pub fn __constructor(env: Env, admin: Address, token: Address, freeze_authorities: Vec<Authority>, clawback_authorities: Vec<Authority>)
pub fn set_officer(env: Env, officer: Address, enabled: bool) -> Result<(), Error>   // admin.require_auth(); officer==admin → AdminCannotBeOfficer; set/remove; OfficerSet
pub fn set_token_admin(env: Env, new_admin: Address)                                // admin.require_auth(); StellarAssetClient::set_admin; TokenAdminSet
pub fn open_case(env: Env, officer: Address, case_id: u64, authority: Authority, reference_hash: BytesN<32>) -> Result<(), Error>
pub fn close_case(env: Env, officer: Address, case_id: u64) -> Result<(), Error>
pub fn freeze(env: Env, officer: Address, case_id: u64, account: Address) -> Result<(), Error>
pub fn unfreeze(env: Env, officer: Address, case_id: u64, account: Address) -> Result<(), Error>
pub fn clawback(env: Env, officer: Address, case_id: u64, account: Address, amount: i128) -> Result<(), Error>
pub fn get_case(env: Env, case_id: u64) -> Option<Case>
pub fn is_officer(env: Env, officer: Address) -> bool
```

**Helpers:**
- `require_officer`: `require_auth`, then `has(Officer)` else `NotOfficer`, then extend the TTL.
- `open_case_of`: `CaseNotFound` or `CaseNotOpen`, then extend the TTL.

**Entrypoints:**
- **`open_case`:**
  1. Officer check.
  2. If the ID already exists (even closed) → `CaseExists`.
  3. If the authority is in neither list → `AuthorityNotPermitted`.
  4. Store the case and emit `CaseOpened`.
- **`close_case`:** officer check, then `open_case_of`. Set `open=false` and emit `CaseClosed` carrying authority and ref.
- **`freeze`:**
  1. Officer check, then `open_case_of`.
  2. Authority in `FreezeAuthorities`, else 5.
  3. `set_authorized(&account,&false)`.
  4. Read `balance`.
  5. Emit `Frozen`.
- **`unfreeze`:** officer check and an open case only. `set_authorized(true)`, then emit `Unfrozen`.
- **`clawback`:**
  1. Officer check.
  2. `amount > 0`, else 6.
  3. `open_case_of`.
  4. Authority in `ClawbackAuthorities`, else 5.
  5. SAC `clawback`.
  6. Emit `ClawedBack`.
- **Doc comment on `close_case`:** "Unfreeze accounts before closing; afterwards unfreezing needs a new case."

**Test fixture:**
1. `env.register_stellar_asset_contract_v2(issuer)`.
2. `sac.issuer().set_flag(IssuerFlags::RevocableFlag)` and `set_flag(IssuerFlags::ClawbackEnabledFlag)`, **before any mint**.
3. Mint 1000 to `holder`.
4. Register `CaseFreeze` with `FREEZE_ALL` and `CLAWBACK_COURT_REG`.
5. `StellarAssetClient::set_admin(&cf)`, then `set_officer`.

**Core tests** (`cargo test -p case-freeze`):
1. `freeze_blocks_transfer`: `authorized==false`, and `try_transfer` fails (#11).
2. `clawback_on_frozen_balance`: 1000 → 600.
3. `clawback_wrong_authority_rejected`: a `FiuInstruction` case freezes, but clawback gets `Err(Ok(Error::AuthorityNotPermitted))`.
4. `non_officer_rejected`: error 1 on all five officer functions.
5. `strict_auth_officer_only`: no `mock_all_auths`. One `MockAuth{address:&officer, invoke:&MockAuthInvoke{contract:&cf, fn_name:"freeze", args:(officer.clone(),1u64,holder.clone()).into_val(&env), sub_invokes:&[]}}` succeeds.
6. `events_shape`: **immediately** after `freeze`, `env.events().all().filter_by_contract(&cf)` shows topics `(Symbol "frozen", 1u64, holder)` and the data map keys `{authority, balance, officer, reference_hash}`. `events().all()` holds only the last invocation (`testutils.rs:552`), so assert before any other call, `balance()` included.

**If time:**
- `unfreeze_restores_transfer`
- `open_case_unlisted_authority_rejected`
- `revoked_officer_rejected`
- `case_id_not_reusable`
- `actions_on_missing_or_closed_case`
- `clawback_nonpositive`
- `admin_only_functions`
- `admin_cannot_be_officer`
- `set_token_admin_hands_off` (`sac.admin()==new`, and a later freeze fails)
- `ttl_extended`: `env.as_contract(&cf, || env.storage().persistent().get_ttl(&DataKey::Case(1))) == BUMP_TO`, right after the write
- `freeze_without_trustline_errors`: documents the host error

**Done when** `stellar contract build --package case-freeze` writes `target/wasm32v1-none/release/case_freeze.wasm`, and `stellar contract info interface --wasm …` lists every function.

### B2. `contracts/p2p_escrow/src/lib.rs` and `src/test.rs` (1.75h logic, 1.25h core tests and vector)
```rust
pub fn __constructor(env: Env, admin: Address, token: Address, attester_public_key: BytesN<32>)
pub fn open_trade(env: Env, seller: Address, buyer: Address, amount: i128, expiry: u64) -> Result<u64, Error>  // order per §2.6
pub fn release(env: Env, trade_id: u64, attestation: Bytes, signature: BytesN<64>) -> Result<(), Error>        // order per §2.5
pub fn refund(env: Env, trade_id: u64) -> Result<(), Error>   // NotFound / NotOpen / now>=expiry else NotExpired; Refunded; transfer→seller; TradeRefunded
pub fn get_trade(env: Env, trade_id: u64) -> Option<Trade>
pub fn release_message(env: Env, trade_id: u64) -> Result<Bytes, Error>   // read-only; live oracle for the TS signer
```

**Signature vector with zero new dependencies:**
- **Pinned addresses.** Pin the escrow at `ESCROW_C = StrKey.encodeContract(Buffer.alloc(32,0xE5))` and the buyer at `BUYER_C = StrKey.encodeContract(Buffer.alloc(32,0xB0))`. Create both with `Address::from_str` and register with `env.register_at(&Address::from_str(&env, ESCROW_C), P2pEscrow, (admin, token, pk))`.
- **Never take them from `Address::generate`.** It is a counter (`testutils.rs:252`, giving …0001, …0002), so fixture addresses would collide with them. Buyer is a C-address, so the payout needs no trustline.
- **Fixed inputs:** `trade_id` 1, expiry `1_700_000_000`, ledger timestamp `1_699_990_000`, network ID `[0;32]`. Every valid-signature test uses this one fixture in a fresh `Env`.
- **Generating the vector:**
  1. An `#[ignore]` `dump_vector` test prints the hex of `release_message(1)`.
  2. Node signs it with built-in crypto: pkcs8 prefix `302e020100300506032b657004220420` plus seed `[7u8;32]`, then `crypto.sign(null, msg, key)`.
  3. Hard-code `MSG_HEX`, `SIG_HEX` and the public key. For seed `[7;32]` the key starts `ea4a6c63…`; take the full value from the Node output.
- **Fallback, after a 30-minute timebox and only with the user's OK** (it adds a dev-dependency): `ed25519-dalek = "=2.2.0"` in `[dev-dependencies]` of `contracts/p2p_escrow/Cargo.toml`. It is already in `Cargo.lock`. Sign the **raw bytes** with `ed25519_dalek::Signer::sign(&sk, &msg_vec)`. Do **not** pass the message `Bytes` to `testutils::ed25519::Sign`: that signs the ScVal XDR of its input (`testutils/sign.rs:68-71`), which wraps the bytes in an `ScVal::Bytes` header.

**Core tests** (`cargo test -p p2p-escrow`). Assert events immediately after the call, before any `balance()` or `get_trade()`.
1. `release_happy_path`:
   - right after `release`, the `trade_released` event is present;
   - the buyer is then paid, the contract balance is 0 and the status is `Released`.
2. `double_release_rejected` (error 4).
3. `expiry_boundary`: at `now == expiry`, release gives 5 and refund succeeds; at `expiry-1`, refund gives 6.
4. `tampered_attestation` (7).
5. `vector_matches`: `release_message(1) == MSG_HEX`.
6. `frozen_seller_blocks_release`: `set_authorized(&seller,false)` via the test SAC admin, then release gives 8.

**If time:**
- `open_moves_funds_to_escrow`: assert the event right after `open_trade`, and IDs go 1, 2, 3.
- `open_validation`
- `bad_signature_traps`
- `other_network_rejected`: `set_network_id([1;32])` gives 7.
- `release_needs_no_auth`: `mock_auths(&[])`.
- `frozen_buyer_blocks_release`: `#11`, still `Open`, refund after expiry.
- `strict_auth_open_trade`: the seller `MockAuth` with a `sub_invokes` entry for the SAC `transfer`.
- `ttl_extended == BUMP_TO`.

### C1. `scripts/deploy.sh <rules/xx.json>` (1.5h, plus the first live run)

**Script header:**
```sh
#!/usr/bin/env bash
set -euo pipefail
export STELLAR_RPC_URL=https://soroban-testnet.stellar.org
export STELLAR_NETWORK_PASSPHRASE="Test SDF Network ; September 2015"
```
- Both env vars are confirmed in `invoke --help`.
- Do not use the named `testnet` network: the user's config holds a third-party RPC URL with an API key.
- Never run `stellar network ls`, and never print secrets.

**Steps, in this order:**
1. **Rule guard (§2.7).** Set `J=$(jq -r .jurisdiction "$RULES")`.
2. **Build:** `stellar contract build`. It runs before any network step, so a compile error burns nothing.
3. **Funded identities.** For each `k` in `admin officer seller buyer target`:
   - `stellar keys public-key $k >/dev/null 2>&1 || stellar keys generate $k`
   - then always `stellar keys fund $k || true`. This is what recovers after a testnet reset.
4. **Attester identity, unfunded:** `stellar keys public-key attester >/dev/null 2>&1 || stellar keys generate attester`. No `--fund`.
5. **Issuer.** It is fresh per run, so each run leaves an `issuer-*` identity in `~/.config/stellar`; README notes the cleanup.
   ```sh
   ISSUER_NAME=${ISSUER_NAME:-issuer-$(date +%s)}
   stellar keys generate "$ISSUER_NAME" --fund
   ISSUER=$(stellar keys public-key "$ISSUER_NAME")
   ```
6. **Deploy ledger:** `LEDGER=$(stellar ledger latest --output json | jq -r .sequence)`. If that field is wrong, fall back to `curl` `getLatestLedger` → `.result.sequence`.
7. **Issuer flags:** `stellar tx new set-options --source "$ISSUER_NAME" --set-revocable --set-clawback-enabled`, before any trustline or contract balance.
8. **SAC:**
   ```sh
   stellar contract asset deploy --asset "RBK:$ISSUER" --source admin --alias token
   TOKEN=$(stellar contract id asset --asset "RBK:$ISSUER")
   ```
9. **Trustlines and supply,** for each `h` in `seller buyer target`. The amount is in stroops (1000 units).
   ```sh
   stellar tx new change-trust --source $h --line "RBK:$ISSUER"
   stellar tx new payment --source "$ISSUER_NAME" --destination "$(stellar keys public-key $h)" --asset "RBK:$ISSUER" --amount 10000000000
   ```
10. **Deploy case_freeze:**
    ```sh
    stellar contract deploy --wasm target/wasm32v1-none/release/case_freeze.wasm --source admin --alias case_freeze -- \
      --admin "$(stellar keys public-key admin)" --token "$TOKEN" --freeze_authorities "$FREEZE" --clawback_authorities "$CLAWBACK"
    ```
11. **Deploy p2p_escrow,** unless `p2p_identity_check` is null. Assert the 64-character hex length first.
    ```sh
    stellar contract deploy --wasm target/wasm32v1-none/release/p2p_escrow.wasm --source admin --alias p2p_escrow -- --admin "$(stellar keys public-key admin)" --token "$TOKEN" --attester_public_key "$ATTESTER_HEX"
    ```
12. **SAC handoff:**
    - `stellar token set-admin --id token --new-admin case_freeze --source "$ISSUER_NAME"`
    - then `stellar contract invoke --id token --source admin --send no -- admin | tr -d '"'` must equal the case_freeze C-address.
13. **Allowlist the officer:** `stellar contract invoke --id case_freeze --source admin -- set_officer --officer "$(stellar keys public-key officer)" --enabled true`.
14. **Lock the issuer (default).** Unless `KEEP_ISSUER=1` (debug runs only): `stellar tx new set-options --source "$ISSUER_NAME" --master-weight 0`.
    - This is irreversible. Then Horizon `GET /accounts/$ISSUER` must show `signers[0].weight == 0`, with `auth_revocable` and `auth_clawback_enabled` still set.
    - Never merge the issuer: the SAC reads its flags on every call (`balance.rs:261`).
15. **Write `deployments/testnet.json`.** IDs come from `stellar contract alias show case_freeze` and `stellar contract alias show p2p_escrow`. `jq` replaces this jurisdiction's entry, then `rm -f data/feed.json` so the watcher re-indexes the new IDs.

**Tests:**
- `scripts/deploy.sh rules/gh.json` exits 1, prints the note, and makes no network traffic.
- The NG run completes.
- On Horizon, holder balances show `is_clawback_enabled: true`.

The script is not idempotent; each run uses a fresh issuer. Running it again is the recovery path after a testnet reset.

### C2. `packages/watcher/src/attest.ts`: mock attester (1h)
```sh
stellar keys secret attester | node src/attest.ts --rules <rules.json> --contract C… --trade N --buyer G… --expiry N --expected <hex> [--network-id <64hex>]
```
- **The secret comes on stdin only**, and is `.trim()`ed.
- **Null rule:** if `p2p_identity_check.value` is null, exit 1 with the rule's note.
- **`--expected` check.** `--expected` is the hex from the on-chain `release_message`. It refuses unless its own `releaseMessage(...)` equals `--expected`, so it only signs for the on-chain trade's buyer and expiry.
- **Output:** `{"checks":[...from rules],"attestation":"<hex>","signature":"<hex>"}`. The checks are mocked as passed.
- **Exports:** `releaseMessage(contract, tradeId, buyer, expiry, networkId): Buffer`.
- **CLI guard:** the CLI code sits under `if (import.meta.main) { … }`, so the test can import the module without blocking on stdin.
- **Test (`src/attest.test.ts`):** with a zero network ID plus `ESCROW_C`, `BUYER_C`, 1 and 1700000000, `releaseMessage` must equal `MSG_HEX`, and the signature from seed `[7;32]` must equal `SIG_HEX`.

### C3. `scripts/demo.sh <rules/xx.json>` (1h)
Same strict mode and RPC env as `deploy.sh`. IDs come from aliases, Address args are G-strings, and **every officer call uses `--source officer`**.
```sh
ERR=$(mktemp)
expect_fail() { local code=$1; shift; if "$@" 2>"$ERR"; then echo "UNEXPECTED SUCCESS: $*" >&2; exit 1; fi
  grep -q "Error(Contract, #$code)" "$ERR" || { echo "expected #$code"; cat "$ERR"; exit 1; }; }
BASE=$(date +%s)   # case IDs BASE, BASE+1 so reruns on one deployment don't hit CaseExists
```
1. **Case A (`CourtOrder`):**
   - `REF=$(printf 'demo-order-%s' $BASE | shasum -a 256 | cut -c1-64)`
   - `open_case --officer $OFFICER --case_id $BASE --authority <form from §4> --reference_hash $REF`
   - `freeze --account $TARGET`
   - `clawback --amount 1000000000` (100 units)
   - `unfreeze`, then `close_case`
2. **Case B (`FiuInstruction`):** `open_case`, `freeze`, `expect_fail 5 … clawback`, `unfreeze`, `close_case`.
3. **Trade 1:**
   ```sh
   EXP=$(( $(date +%s) + 3600 ))
   ID=$(stellar contract invoke --id p2p_escrow --source seller -- open_trade --seller $SELLER --buyer $BUYER --amount 500000000 --expiry $EXP | tr -d '"')
   MSG=$(stellar contract invoke --id p2p_escrow --source buyer --send no -- release_message --trade_id $ID | tr -d '"')
   OUT=$(stellar keys secret attester | node packages/watcher/src/attest.ts --rules "$RULES" --contract $ESCROW --trade $ID --buyer $BUYER --expiry $EXP --expected $MSG)
   ```
   - `release --trade_id $ID --attestation … --signature …` with `--source buyer`;
   - then `expect_fail 4` on the same call.
4. **Trade 2:** `EXP=now+60`, `open_trade`, `sleep 70`, then `refund --source buyer`. The buyer only pays the fee.
5. **Check:**
   - `stellar events --id $CF --id $ESCROW --start-ledger $LEDGER --count 200 --output json` lists every event type in §2.4 (the default is 10);
   - `stellar token balance` confirms the balances.

### D. Watcher: `packages/watcher` (3h)

**`package.json`:**
- the only dependency is `"@stellar/stellar-sdk": "17.4.0"`
- `"engines": {"node": ">=22.12"}`
- scripts:
  - `start: node src/index.ts`
  - `once: node src/index.ts --once`
  - `attest: node src/attest.ts`
  - `test: node --test src/*.test.ts`
- Node type-stripping rules: `import type` for types, `.ts` extensions on local imports, erasable syntax only.

**Paths:**
- `const ROOT = new URL("../../../", import.meta.url)`
- **RPC:** `RULEBOOK_RPC_URL`, defaulting to `https://soroban-testnet.stellar.org`. The Stellar CLI config is never read.
- **File overrides:** `DEPLOYMENTS` and `RULEBOOK_FEED`.

**D1. `src/notice.ts` (0.75h):**
```ts
export const NOTICE_ACTIONS = ["frozen", "clawed_back"];
export function draft(a: Action, rs: RuleSet): Notice | null
```
- Implements §2.8.
- The body is a neutral template: `` `${kind} of ${account} under case ${case_id} (${authority}; ref hash ${reference_hash}) at ${at}, tx ${tx}. Rule: ${rs.name} ${ref ?? "(none)"}.` ``
- It adds the amount for a clawback and the balance for a freeze.

**D2. `src/project.ts` (0.75h):**
```ts
export function project(events: Ev[], deps: Deployment[], rules: RuleSet[]): Omit<Feed,"generated_at"|"network"|"cursor"|"last_ledger">
```
- It is pure and dedupes by event `id`.
- It drops events whose contract is not in `deps`.
- It builds `rule_sets` from all rule files and normalises a missing `ref` to null.
- It maps `token_admin_set` to an action that the dashboard flags.

**D3. `src/index.ts` (1h). The full loop is inlined here, because the research drafts live outside the repo.**
```ts
const server = new rpc.Server(RPC_URL);
const filters = deps.map(d => ({ type: "contract", contractIds: Object.values(d.contracts) }));  // ≤5 filters, ≤5 ids each
let req = state.cursor ? { filters, cursor: state.cursor, limit: 200 }
  : { filters, startLedger: Math.max(Math.min(...deps.map(d => d.ledger)), (await server.getHealth()).oldestLedger), limit: 200 };
for (;;) {
  let page; try { page = await server.getEvents(req); }
  catch (e) { if (String(e).includes("-32600")) { state.cursor = undefined; /* restart from startLedger */ continue; } throw e; }
  for (const e of page.events) push(normalise(e));
  state.cursor = page.cursor; if (page.events.length < 200) break; req = { filters, cursor: page.cursor, limit: 200 };
}
```

**`normalise(e)`, using the 17.4.0 field names (`rpc/api.d.ts:258-280`):**
- `name = scValToNative(e.topic[0])`
- `id = String(scValToNative(e.topic[1]))`
- `account = e.topic[2] ? scValToNative(e.topic[2]) : null`
- `data = plain(scValToNative(e.value))`: bigint becomes a string, Uint8Array becomes `Buffer.from(x).toString("hex")`, and `["CourtOrder"]` becomes `"CourtOrder"`
- `contract = e.contractId?.contractId()`
- `tx = e.txHash`
- `at = e.ledgerClosedAt`
- `ledger = e.ledger`

Use only `scValToNative`; the new ScVal objects have no `.switch()`.

**Loop behaviour:** poll every 5 s, or once with `--once`. Save the cursor after every page, even an empty one. Write atomically.

**Tests:** load the real rule files, and read expected values from them; no country literals in assertions.
- **`notice.test.ts`:**
  - A frozen action under the deployed rule set gives `deadline == at + rs.freeze_notice.value.within_hours` h, `to` deep-equal to `rs.freeze_notice.value.to`, `rule_ref == rs.freeze_notice.ref` and `status` `draft`.
  - `clawed_back` includes the amount.
  - A rule set whose `freeze_notice.value` is null (the test picks whichever file has a null value) gives `rule_pending`, `deadline` null and `to` `[]`, with ref and note copied.
  - `unfrozen` gives null.
- **`project.test.ts`:**
  - a case goes open → closed
  - a trade goes open → released, and open → refunded
  - a duplicate ID is ignored
  - an event from an unknown contract is dropped
  - every rules file appears, and an undeployed one has `deployed:false`
- **Live check:** after `demo.sh`, run `npm run once`. The feed should have 2 `frozen` notices and 1 `clawed_back` notice.

### E. Dashboard: `apps/dashboard` (2h)
Read `node_modules/next/dist/docs/01-app/01-getting-started/08-caching.md` first, as `AGENTS.md` requires. `cacheComponents: true` is set.

**`lib/feed.ts`:**
- the §2.8 types, plus `export async function getFeed(): Promise<Feed>`
- it reads `await readFile(/*turbopackIgnore: true*/ path, "utf8")`, trying in order `RULEBOOK_FEED`, then `../../data/feed.json`, then `../../deployments/testnet-feed.json`
- on ENOENT it returns an empty feed
- no `readFileSync` and no module-scope read

**`app/page.tsx`:**
- a server component with the async `Dashboard` inside `<Suspense>`
- the first line is `await connection()` (`import { connection } from "next/server"`), then `getFeed()`, then `Date.now()` for the overdue badges (`08-caching.md:331-345`)

**Sections:**
1. **Rule sets:** "Pending: <note>" plus source link and `checked` date for null values; "not deployable until values are published".
2. **Notices:** recipients with `rule_note` beside them, deadline, an overdue badge, ref and source link, the body in a `<pre>`; `rule_pending` shows "No reporting rule published yet".
3. **Case log:** actions, frozen balance, and `token_admin_set` in red.
4. **Trades:** `https://stellar.expert/explorer/testnet/tx/<hash>` links.

**Layout:** Tailwind only, one column at `max-w-5xl`, working at phone width. No client components and no new dependencies.

**Tests:**
- `npm run build` shows `/` as `◐ Partial Prerender`.
- Under `npm start`, edits to the feed show on reload, and a missing feed shows the empty state.
- If `next dev` re-adds the `AGENTS.md` block, commit it.

### F. README and docs (1.25h, after the clean rerun passes)

**`README.md`:**
- **Status:** "testnet demo" for `case_freeze`, `p2p_escrow`, the watcher and the dashboard; `reserve_guard` marked as a stretch goal; reserve ratio and exports marked later.
- **Getting started:**
  - prerequisites: Rust, Stellar CLI 30, Node ≥22.12, **jq**, curl, shasum
  - `cargo test`, `stellar contract build`
  - `scripts/deploy.sh rules/ng.json`, `scripts/demo.sh rules/ng.json`
  - `npm --prefix packages/watcher i && npm --prefix packages/watcher run once`
  - `npm --prefix apps/dashboard run build && npm --prefix apps/dashboard start`
- **Ghana:** the gh.json deploy is refused until its values are published.
- Testnet IDs, the security model and known limits (§2.1), and the issuer cleanup note.
- Keep the disclaimer.

**`docs/design.md`:**
- the attestation layout and meaning, plus the test vector
- the event table, the auth model and the feed schema
- Ghana handling and the known limits

**Final step:** copy the sanitised feed to `deployments/testnet-feed.json` and commit it.

---

## 4. First-contact checklist (Nov 30, first live deploy)

| UNVERIFIED | Check | Fallback |
|---|---|---|
| Revocable and clawback in one `set-options` | Horizon flags | two calls |
| Classic `change-trust` gets `is_clawback_enabled` | Horizon balances | new issuer, trustlines after the flags |
| `deploy --wasm` uploads implicitly; `--optimize` defaults to true | first deploy | `--optimize=false`; `contract upload` then `deploy --wasm-hash` |
| Single unit-enum `--authority` form | `-- open_case --help` | `CourtOrder`, then `'"CourtOrder"'`, then `'["CourtOrder"]'` |
| `Bytes` / `BytesN<64>` hex args | `-- release --help` | `--<arg>-file-path` takes **raw binary**: `xxd -r -p` |
| Short hex silently left-padded | — | length asserts (64 or 128) everywhere |
| `ledger latest --output json` field | run it | `curl getLatestLedger` |
| `-32600` outside retention | `npm run once` with an old start ledger | reset on any start-ledger error |
| Real G-trustline freeze | `freeze` target, payment fails, Horizon shows unauthorised | none; this is the gate |
| **Node under bash** is asdf v26.10.0, not nvm v24 | `bash -c 'node --version; node --test …; node src/attest.ts --help'` | add `.tool-versions` or `.nvmrc` pinning 24 |

**Already verified, no live check needed:**
- TS↔Rust parity on 17.4.0
- `Vec<Authority>` JSON arrays and the unknown-variant error
- `BytesN<32>` hex
- `strkey decode` JSON
- ESM import on Node 24, and `node --test *.ts`
- `contractId?.contractId()`
- `import.meta.main`
- `--count` defaulting to 10
- the `STELLAR_RPC_URL` / `STELLAR_NETWORK_PASSPHRASE` env vars
- SAC codes 10 and 11
- direct-invoker auth

---

## 5. Schedule

**Nov 29, tonight 22:30–00:30 (2h):**

| Time | Work | Exit |
|---|---|---|
| 22:30–22:45 | A housekeeping, plus confirm the submission deadline | committed |
| 22:45–00:30 | B1 logic, plus core tests 1–3 | `cargo test -p case-freeze` partly green |

**Nov 30 (08:00–20:00, about 11.5h of work):**

| Time | Work | Exit gate |
|---|---|---|
| 08:00–09:00 | B1 core tests 4–6, build, `contract info interface` | case_freeze green |
| 09:00–10:15 | C1 (case_freeze part) plus the §4 checklist; Case A by hand | live `frozen` and `clawed_back` |
| 10:15–12:15 | D1–D3 watcher plus tests; `npm run once` against the live run | NG notices in the feed ★ |
| 12:15–14:45 | B2 escrow plus core tests and vector (30-min timebox on the vector) | escrow green |
| 14:45–15:45 | C1 escrow part, C2 attest.ts, C3 demo.sh | full demo passes |
| 15:45–17:15 | E dashboard | renders the feed |
| 17:15–17:45 | Clean rerun: fresh issuer, deploy (locks the issuer), demo, watcher, dashboard; commit `testnet-feed.json` | end-to-end green |
| 17:45–19:00 | F README and docs | pushed |
| 19:00–20:00 | Demo recording and submission | submitted |

**Checkpoints:**
- If B2 is not green by 14:45, ship case_freeze plus the watcher plus the dashboard, and demo escrow by its unit tests only.
- If behind at 15:45, apply the §1 drop order.

---

## 6. Risks and mitigations

| Risk | Mitigation |
|---|---|
| Overnight time loss; deadline unknown | confirm the deadline first; ★ items scheduled first; checkpoints at 14:45 and 15:45 |
| Trustline or escrow balance created before the issuer flags | strict script order; Horizon check; fresh issuer |
| Compile error after funding | build is step 2 |
| Testnet reset | `keys fund` every run; `deploy.sh` is the recovery path |
| Third-party RPC or API-key leak | pinned `STELLAR_RPC_URL` / passphrase; watcher default URL; never `network ls` |
| CLI arg encoding | `--help` in the first live hour; raw-binary file fallback; length asserts |
| Rust↔TS bytes diverge | shared `MSG_HEX`; `--expected` from `release_message` |
| Counter-address collisions in tests | non-counter `0xE5` / `0xB0` strkeys |
| Signing fixture stalls | 30-minute timebox, then dalek on raw bytes, with the user's OK |
| Event test reads the wrong buffer | assert immediately after the call |
| `#[topic]` omitted, so topics are only `["frozen"]` | `events_shape` test |
| `demo.sh` aborts, or passes with the wrong code | `expect_fail <code>` exact match; IDs from `BASE` |
| Event listing truncated | `--count 200` |
| Stale feed after redeploy | deploy removes `data/feed.json`; project drops unknown contracts |
| Different Node under bash | `engines`; checklist row; `.tool-versions` fallback |
| Stale dashboard under `cacheComponents` | `connection()` plus async read under Suspense; checked with `next start` |
| Issuer bypass | lock by default plus Horizon assert; `KEEP_ISSUER=1` only for debugging |
| Escrow pool frozen by mistake | the demo targets a separate account; documented |
| Frozen seller drains escrow via release | `SellerFrozen` check plus test |
| Durable record lost after 7 days | committed `deployments/testnet-feed.json` |
| Secret leakage | keys only in `~/.config/stellar`; attester secret via stdin; ignore rules; deployments hold public IDs only |

---

## 7. Cut now, and the post-buildathon list

**Cut this week:**
- `reserve_guard`, mint rights and the reserve panel
- exports
- Freighter
- hosting and auto-refresh
- `set_attester`
- a Ghana deploy
- the rules-hash drift check
- `SameParty`
- per-case freeze tracking, subject binding, the `Protected` list
- SAC bypass attribution
- the "if time" tests

**Post-buildathon (about 30 days):**
1. **`reserve_guard`:**
   - attestation `(Symbol "RBRES1", network_id, contract, amount: i128, timestamp: u64)`, with `timestamp > last` and `now - timestamp <= max_age` from the rule set
   - stale attestations block `mint`
   - settle mint rights (a combined admin, or a router with `authorize_as_current_contract`)
2. **Case integrity:**
   - `Frozen(case_id, account)` plus a per-account freeze count, so unfreeze only works under the freezing case and `close_case` refuses while accounts are frozen
   - subject binding per case
   - an admin-set `Protected(Address)` list covering the escrow, case_freeze and the SAC
3. **Watcher bypass detection:** add the SAC ID to the filter, confirm that CAP-67 classic-op events arrive, and project `set_authorized` / `clawback` / `set_admin` events with no matching Rulebook event as `unattributed` notices.
4. **p2p_escrow:**
   - a per-trade hold or seize callable by case_freeze
   - `RBREL2` binding a payment-reference hash and the `p2p_identity_check` list hash
   - attester rotation
5. **Admin model:** multisig or timelocked admin; officer roles per authority.
6. **Front end:** a Freighter officer console, a hosted dashboard, PDF/CSV notice exports.
7. **Durable events:** an indexer or archival events in place of the JSON file.
8. **Rule sets:**
   - deploy-time rules hash and drift warning
   - JSON-schema CI for `rules/*.json`
   - a Ghana deploy once values are published
   - more jurisdictions
9. **Hardening:** threat model, fuzz and property tests, mutation testing.
10. **Standards:** evaluate SEP-57 if controls must go beyond authorise/clawback (needed for DEX-offer-proof freezes); SEP-53 if wallet signers are needed; SEP-8 as prior art.

**Files touched** (under `/Users/dadadave/Dev/Stellar/rulebook/`):
- `.gitignore`
- `contracts/case_freeze/src/{lib,test}.rs` and `contracts/p2p_escrow/src/{lib,test}.rs`
- `contracts/p2p_escrow/Cargo.toml` (fallback only)
- `contracts/*/test_snapshots` (untracked)
- `scripts/deploy.sh` and `scripts/demo.sh` (new)
- `deployments/testnet.json` and `deployments/testnet-feed.json` (generated, committed)
- `packages/watcher/package.json`, `packages/watcher/src/{index,notice,project,attest}.ts` and `src/{notice,project,attest}.test.ts`
- `apps/dashboard/lib/feed.ts` (new) and `apps/dashboard/app/page.tsx`
- `README.md` and `docs/design.md`

---

## Review notes

### Accepted

**From the api review:**
- 1: counter addresses. Verified `Generators::address` at `testutils.rs:252`.
- 2: `--count`.
- 3: lock by default.
- 4: dalek signs ScVal XDR. Verified at `sign.rs:68-71`.
- 5: `import.meta.main`.
- 6: `topic`, `value`, `txHash` and the Uint8Array notes.
- 7, 8: identities and the demo fixes.
- 9: `#[topic]`.
- 10: event-buffer timing. Verified the doc at `testutils.rs:552`.
- 11: snapshots. Three files are tracked, so policy is now "not committed", and that item is removed from the post-buildathon list.
- 12: raw-binary file args.
- 13: `connection()`.
- 14: neutrality.
- 15: time budget and issuer cleanup.

**From the security review:**
- 3: `SellerFrozen`. `authorized` exists at `token.rs:447`.
- 4, 17: documented as known limits.
- 6: lock by default plus a Horizon assert.
- 8: done via `--expected` from `release_message`.
- 9: unfunded attester.
- 11: refuse `set_officer(admin)` and flag `TokenAdminSet`.
- 12: `#[topic]`; `balance` in `Frozen`; authority and ref in `CaseClosed`.
- 13: committed feed snapshot.
- 14: officer TTL bump and `== BUMP_TO`.
- 15: pinned RPC. `STELLAR_RPC_URL` and `STELLAR_NETWORK_PASSPHRASE` confirmed in `invoke --help`.
- 16: wording changed to "rejected by the contract (simulation)".
- 18: `--count`.

**From the feasibility review:**
- 1: replanned. `date` shows 22:31 WAT Nov 29.
- 2: watcher before escrow; README never cut.
- 3: core and "if time" test split.
- 4–9: build first, `$ISSUER`, `keys fund`, attester, `--count`, rerun-safe IDs plus feed reset.
- 10, 11: snapshot policy; committed snapshot path.
- 12: jq listed.
- 13: Node under bash.
- 14: `--optimize` added to §4.
- 15: tests read values from the rule files.
- 16: `ref?`, verified absent in `gh.json`.
- 17: `connection()`.
- 18: watcher RPC default.
- 19: recipients phrasing.
- 20: doc comment.
- 21: officer TTL.
- 22: inlined the D3 loop.

### Rejected or deferred
- **security 1, per-case freeze tracking: rejected for this week.** The fixed decision says "unfreeze needs only an open case". Changing that re-litigates a decision and costs time the schedule does not have. Documented as a known limit; post-buildathon item 2.
- **security 2, subject binding: deferred.** It is not in the decided interface. Documented under trust assumptions; post item 2.
- **security 5, watcher bypass attribution: deferred.** CAP-67 classic-op event delivery is unverified, and the feature is new scope. Mitigated by the default issuer lock and the red `token_admin_set` flag; post item 3.
- **security 7(a), payment-ref hash in the signed tuple: rejected.** The decided spec signs over trade ID, buyer and expiry. The payment confirmation is moved into the attester's statement instead, with no byte change; binding the reference is `RBREL2`.
- **security 7(b), seller auth on release: rejected.** It contradicts the decided signature-authorised `release`.
- **security 10, `Protected(Address)`: deferred.** New storage and an admin function; post item 2.
- **security 12, `token` in events: rejected.** The deployment map supplies it, and the token is fixed per contract instance.
- **api 6, dropping the `.toString()` fallback:** accepted; `contractId()` is per the typings.
