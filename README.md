# Rulebook

![Rulebook — Regulatory controls for digital assets](brand/workspace/identity/readme-header.png)

**Virtual-asset compliance rules, as Soroban smart contracts.**

Rulebook is an open-source toolkit that turns the compliance controls virtual-asset regulators require into onchain checks. Each jurisdiction's requirements live in its own rule set, starting with Nigeria and Ghana. Stellar-based fintechs, anchors and stablecoin issuers can plug them in instead of building them from scratch.

> **Post-build-week status · 1 December 2026.** Rulebook has a recorded Stellar testnet demo. The build-week submission has not been made. The deployment manifest identifies one Nigerian asset, its case contract and its escrow. A read-only testnet check confirmed all three instances and the recorded escrow release. The mock attester performs no identity check. [Deployment manifest](deployments/testnet.json) · [Release transaction](https://stellar.expert/explorer/testnet/tx/9919757af328a9f755ef79428ef014292b3c36decb8190cc7ba752ff29ce3477)

## What works today

| Module | Evidence on main | Limit |
| --- | --- | --- |
| Case freeze | The November 30 feed records four cases, nine freezes, nine unfreezes and two clawbacks. | Freeze and clawback check separate authority lists. Unfreeze accepts any open case. One hold is stored per address. Classic issuer signers retain authority over trustlines. |
| P2P escrow | Three recorded trades ended in release, timeout refund and case-directed seizure respectively. Rust and TypeScript share a signing vector. | One fixed mock key. The signed payload omits token and amount. |
| Reserve guard | The crate builds and its constructor test passes. | The two operations are stubs. There is no deployed guard, reserve attester or mint check. |
| Watcher | The committed feed contains 46 events and 12 draft notices. The watcher saves events, notices and its cursor locally. | It skips unfreeze notices and resumes past expired RPC history with a recorded gap. A draft is distinct from a filing. |
| Dashboard | A server-rendered, read-only page shows rules, drafts, cases and trades from a local feed or the committed snapshot. | Wallet signing, reserve reporting, CSV/PDF export and a visible replay label are pending on main. |
| Rules | Both v2 policies cite their primary sources and record a 1 December review. SHA-256 archives retain the exact build-week inputs. | Ghanaian filing rules, P2P bank-field matching, the reserve percentage and issuer burn powers remain pending. Nigeria’s general unfreeze filing remains pending. |

The recorded snapshot ends at ledger 6,001,190. A running watcher produces a newer feed. The [interface specification](docs/SPEC.md) describes the approved next version, including governed contract upgrades and the rules for adding a jurisdiction. [Recorded feed](deployments/testnet-feed.json)

## Regulatory sources

The officer briefs explain which orders can authorise an action, when to report it and which questions still require human review. The accompanying JSON records the source, section and date checked for every rule. [Nigeria brief](rules/ng.md) · [Nigeria policy](rules/ng.json) · [Ghana brief](rules/gh.md) · [Ghana policy](rules/gh.json)

- Nigeria's [CBN regulations](https://www.cbn.gov.ng/Out/2026/CCD/REGULATIONS%20FOR%20THE%20OPERATIONS%20OF%20NON-SECURITY%20VIRTUAL%20ASSETS%20IN%20NIGERIA.pdf).
- Ghana's legislation and operating framework. [Act 1154](https://repository.parliament.gh/items/85f2ede4-6ec6-40b8-9de1-627d48d004a7) · [Act 1044](https://osp.gov.gh/media/Resources/AntiMoneyLaunderingACT2020.pdf) · [Bank of Ghana virtual assets page](https://www.bog.gov.gh/virtual-assets/) · [FAQ](https://www.bog.gov.gh/wp-content/uploads/2026/03/VASP-Act-FAQs.pdf) · [Joint notice](https://www.bog.gov.gh/wp-content/uploads/2026/02/PRESS-RELEASE-PUBLIC-NOTICE-ON-UNAUTHORISED-ADVERTISING-OF-VIRTUAL-ASSET-AND-STABLECOIN-PRODUCTS-200226.pdf) · [SEC sandbox guidelines](https://sec.gov.gh/wp-content/uploads/Final-Regulatory-Laws/Guidelines/Guidelines_Regulatory_Sandbox%20Licensing_2026.pdf) · [Governor's remarks](https://www.bog.gov.gh/wp-content/uploads/2026/08/Opening-Remarks-by-Governor-Dr-Johnson-Pandit-Asiama-at-the-Inauguration-of-the-Virtual-Assets-Coordinating-Committee-.pdf).

## How it works

```
KYC provider (mocked) ── signs identity-match attestation ──▶ P2P app
P2P app ── release(trade, attestation) ──▶ p2p_escrow ── verifies attester signature ──▶ token transfer

Compliance officer ── open_case_and_freeze(accounts) ──▶ case_freeze ──▶ token admin (authorization / clawback)
                   │                                        └── events ──▶ watcher ──▶ draft regulator notice
                   └── revoke.sh (two issuer revoke signers) ──▶ full trustline revoke: pulls offers, redeems pool shares

Rule set ── authorities ▶ case contract, identity fields ▶ mock signer, notice policy ▶ watcher
```

The demo uses the Stellar Asset Contract for authorization and clawback. Its case, escrow and token transaction records can be inspected independently of the dashboard. The issuer and token-admin permissions below determine which actions those records cover.

## Tech stack

- Contracts: Rust, `soroban-sdk` 29, Stellar Asset Contract
- Watcher: TypeScript, `@stellar/stellar-sdk`
- Dashboard: Next.js
- Network: Stellar testnet only

## Roadmap

Build week ended on 30 November. The shared v2 interfaces were approved on 1 December. Module implementation is underway. Reserve enforcement, filing exports and a pilot remain future work.

## Repository layout

```
contracts/
  case_freeze/
  p2p_escrow/
  reserve_guard/
packages/
  watcher/
apps/
  dashboard/
rules/
  ng.json
  gh.json
  ng.md, gh.md   officer briefs and outstanding questions
  archive/       previous policies by SHA-256
scripts/        deploy.sh, demo.sh, revoke.sh
deployments/    public testnet addresses and the last demo's feed
docs/           interface spec, rule schema and historical build notes
```

## Getting started

You need Rust, Stellar CLI 30, Node.js 24.15 (the version exercised here), `jq`, `curl` and `shasum`. Everything runs on testnet.

```sh
cargo test                                  # contract unit tests
stellar contract build                      # builds the contracts to wasm

npm --prefix packages/watcher ci             # installs the signer used by demo.sh
# Reproduce the build-week Nigerian demo using its exact policy and v1 contracts.
v1_policy=rules/archive/f4f150b34db29c9ae6d17a743245da20e89ff648243acb4ed7b1577322401210.json
scripts/deploy.sh "$v1_policy"
scripts/demo.sh "$v1_policy"

npm --prefix packages/watcher run once      # writes data/feed.json from contract events

npm --prefix apps/dashboard ci
npm --prefix apps/dashboard run build && npm --prefix apps/dashboard start
```

The build-week scripts and RBREL1 mock signer verify the input against the archive before acting. The archived Ghana policy records the original pending decision. Ghana’s updated policy supports specific regulator and Financial Intelligence Centre freezes and a High Court release of the latter.

The scripts create Stellar CLI identities prefixed `rb-` in your CLI config, and new `rb-issuer-*` and `rb-admin-*` identities on every deploy, because both end up multisig. Remove old ones with `stellar keys rm`. Keys never go in this repository.

The recorded testnet addresses are in [`deployments/testnet.json`](deployments/testnet.json). Testnet resets every few months; rerun the deploy afterwards.

## Build-week security model and known limits

- **Admin.** The `case_freeze` admin is a 2-of-3 multisig account, so allowlisting officers and `set_token_admin` each need two signatures. On testnet, one signature was refused with `TxBadAuth`.
- **Officers.** Officers open cases and act on them. Freeze and clawback check their respective authority lists. Unfreeze requires an open case and does not check an unfreeze authority list. Officers are trusted to record the right authority and target, and a case is not bound to one account.
- **Issuer.** Deploy sets "authorization required", revocable and clawback before any trustline exists. It hands the token's admin role to `case_freeze`, then sets the issuer's master key to 0.
  - Two revoke signers remain, with weight 1 each and thresholds 2/3/3. Together they can change trustline flags, but they can't mint, claw back or change the account.
  - Every holder, and the escrow contract, starts unauthorized until an officer calls `authorize`. `authorize` refuses an account a case has frozen, including one frozen before it had a trustline, so a case can deny-list an address in advance.
- **A freeze has two layers.**
  1. `open_case_and_freeze` opens the case and freezes up to 20 accounts in one transaction. That blocks transfers, new offers and new claimable balances. It leaves "authorized to maintain liabilities", so existing DEX offers could still fill.
  2. `scripts/revoke.sh` then fully revokes the same trustlines in one transaction signed by the two revoke signers. That pulls the holders' offers and turns their liquidity-pool shares into claimable balances they can't claim.
- **What the second layer closed.** A testnet red-team run against this deployment (case 1796029055; transactions in [`docs/design.md`](docs/design.md#freeze-layers)) checked:
  - After the revoke, the holder had no offers left and clawback took the whole balance.
  - A pool share's claimable balance was refused with `NotAuthorized`.
  - A trustline deleted and re-added came back unauthorized, and so did one first added after the case froze the address. `authorize` refused both with error 9.
  - Accounts that weren't onboarded couldn't receive (`NoTrust`, `NotAuthorized`).
  - The revoke signers' payment, clawback and set-options were each refused with `OpBadAuth`.
- **Gaps that remain:**
  - **The gap between the two layers.** Offers can still fill until the revoke lands. In the red-team run the revoke followed 40 seconds later, and an accomplice took 10 of 50 RBK in between. `demo.sh` sends the revoke straight after the freeze.
  - **Claimable balances the holder created before the freeze** can still be claimed by an authorized claimant. `revoke.sh` lists them, so the officer can freeze those claimants under the same case. In the red-team run, a claim was refused after its claimant was frozen. Taking these balances back needs a medium-threshold operation, which the revoke signers deliberately can't do.
  - **The revoke signers act outside `case_freeze`.** Setting a trustline's authorization takes the same issuer threshold as clearing it, so the two revoke signers together can also re-authorize a frozen account. The red-team run did this and then revoked the account again. `revoke.sh` only clears flags, and only on accounts the case froze (`frozen_by`). The watcher doesn't index token events yet, so neither kind of change made outside the script is flagged.
  - **The admin can hand the token's admin role out of Rulebook** with `set_token_admin`, now with two signatures. The dashboard flags this in red.
- **Escrow.** `seize` burns one escrowed trade's amount under a case whose authority permits clawback, and leaves other trades whole. Officers must not freeze the escrow contract itself, because that would block every trade.
- **P2P attester.** The attester is a mock: it signs after checking nothing. A real one would confirm the payment came from an account matching the rule set's identity fields, as specified in the selected policy. The signature covers a purpose tag, the network, the escrow contract, the trade, the buyer and the expiry, so it can't be replayed on another trade, contract or network.
- **Watcher.** The watcher keeps its own state in `data/watcher-state.json`. A notice's deadline and recipients are fixed when it is first drafted. Stellar RPC keeps events for about a week, so [`deployments/testnet-feed.json`](deployments/testnet-feed.json) keeps a copy of the last run.

More detail is in [`docs/design.md`](docs/design.md).

## Team

- **David Dada**: solo builder covering smart contracts, frontend, backend and design ([GitHub](https://github.com/dadadave80) · [X](https://x.com/dadadave80))

## Disclaimer

Rulebook provides technical controls that help teams implement regulatory requirements. It is not legal advice and does not make any operator compliant. Each rule set reflects its cited sources as of the date it was last checked. Testnet only.

## License

Apache-2.0
