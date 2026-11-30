# Rulebook

**Virtual-asset compliance rules, as Soroban smart contracts.**

Rulebook is an open-source toolkit that turns the compliance controls virtual-asset regulators require into onchain checks. Each jurisdiction's requirements live in its own rule set, starting with Nigeria and Ghana. Stellar-based fintechs, anchors and stablecoin issuers can plug them in instead of building them from scratch.

> Built for the **Stellar Buildathon 2026** (Nigeria & Ghana). **Status: testnet demo.** `case_freeze`, `p2p_escrow`, the watcher and the dashboard run end to end on Stellar testnet. Nothing here is production-ready.

## The problem

Virtual-asset rules keep coming back to the same few controls: freezing and deny-listing wallets on lawful orders and reporting each use quickly, checking identity before tokens are released, and backing stablecoins in full. What changes between jurisdictions is the detail: who can order a freeze, how fast the regulator must hear about it, which identifiers count and how much reserve is enough.

Stellar-based fintechs need controls like these in every market they serve, and today each team builds them alone. Rulebook gives them a shared, open-source implementation, with each jurisdiction's details kept in a rule set.

### Nigeria

On 5 November 2026, the CBN's [*Regulations for the Operations of Non-Security Virtual Assets in Nigeria*](https://www.cbn.gov.ng/Out/2026/CCD/REGULATIONS%20FOR%20THE%20OPERATIONS%20OF%20NON-SECURITY%20VIRTUAL%20ASSETS%20IN%20NIGERIA.pdf) came into force. Among other things:

- Stablecoin issuers must build freeze and deny-list controls into their tokens and report each use to the CBN within 24 hours.
- P2P platforms must confirm that the name and BVN on the paying bank account match the verified customer before releasing tokens.
- Stablecoins must be backed 1:1, with at least a 2% buffer.
- Existing operators must register with the CBN by 5 December 2026 and file a complete licence application by 4 May 2027.

### Ghana

Ghana's Parliament passed the *Virtual Asset Service Providers Act, 2025* (Act 1154) on 19 December 2025. The Bank of Ghana and the Securities and Exchange Commission (SEC) regulate under it, depending on the activity. So far:

- Exchanges, custodial wallet providers, brokers and similar intermediaries serving the public must be licensed or registered ([Bank of Ghana FAQ](https://www.bog.gov.gh/wp-content/uploads/2026/03/VASP-Act-FAQs.pdf)). Existing operators get transitional arrangements once the regime is operational ([joint notice, 20 February 2026](https://www.bog.gov.gh/wp-content/uploads/2026/02/PRESS-RELEASE-PUBLIC-NOTICE-ON-UNAUTHORISED-ADVERTISING-OF-VIRTUAL-ASSET-AND-STABLECOIN-PRODUCTS-200226.pdf)).
- Platforms must verify customer identity, and providers must comply with the Anti-Money Laundering Act, 2020 (Act 1044) ([Bank of Ghana FAQ](https://www.bog.gov.gh/wp-content/uploads/2026/03/VASP-Act-FAQs.pdf), [virtual assets page](https://www.bog.gov.gh/virtual-assets/)).
- The SEC's sandbox guidelines require virtual-asset applicants to have policies for KYC, transaction monitoring, suspicious transaction reporting and the travel rule, and require sandbox firms to report material incidents to the SEC within 24 hours ([SEC/GUI/001/03/2026](https://sec.gov.gh/wp-content/uploads/Final-Regulatory-Laws/Guidelines/Guidelines_Regulatory_Sandbox%20Licensing_2026.pdf)).
- The detailed operating rules are still being written. In August 2026 the Bank of Ghana's Governor said the regulators aim to fully operationalise the Act by 2027 ([remarks, 25 August 2026](https://www.bog.gov.gh/wp-content/uploads/2026/08/Opening-Remarks-by-Governor-Dr-Johnson-Pandit-Asiama-at-the-Inauguration-of-the-Virtual-Assets-Coordinating-Committee-.pdf)).

Ghana's rule set leaves its freeze-reporting, P2P identity and reserve values open until those rules are published.

## Modules

| Module | What it enforces | Status |
| --- | --- | --- |
| `case_freeze` | Freezes, unfreezes, claws back or seizes escrowed funds only against an open case (court order, regulatory directive, financial intelligence unit instruction or sanctions designation). The jurisdiction's rule set decides which authority can order which action. Every action emits an event for the regulator notice the jurisdiction requires (Nigeria: the CBN within 24 hours). | Testnet demo |
| `p2p_escrow` | Releases escrowed tokens only after a KYC provider's signed identity-match attestation (Nigeria: name and BVN on the paying bank account) is verified onchain. Refunds the seller after a timeout. | Testnet demo |
| `reserve_guard` | Blocks minting unless the latest custodian attestation shows reserves at or above the jurisdiction's required ratio (Nigeria: 102% of supply). | Stretch goal (stub) |
| `watcher` | Reads contract events from Stellar RPC and drafts the regulator notice each jurisdiction requires. | Testnet demo |
| `dashboard` | Rule sets, draft notices with deadlines, case log and P2P trades for compliance officers. Reserve ratio and report exports come later. | Testnet demo |
| `rules` | One rule set per jurisdiction, starting with Nigeria and Ghana: who can order each action, notice deadlines, identity checks and reserve ratios, each linked to its source. | Nigeria filled; Ghana pending |

Adding a jurisdiction for these controls is meant to take a new rule set, not new contracts.

## How it works

```
KYC provider (mocked) ── signs identity-match attestation ──▶ P2P app
P2P app ── release(trade, attestation) ──▶ p2p_escrow ── verifies attester signature ──▶ token transfer

Compliance officer ── open_case_and_freeze(accounts) ──▶ case_freeze ──▶ token admin (authorization / clawback)
                   │                                        └── events ──▶ watcher ──▶ draft regulator notice
                   └── revoke.sh (two issuer revoke signers) ──▶ full trustline revoke: pulls offers, redeems pool shares

Custodian (mocked) ── signs reserve attestation ──▶ reserve_guard ── mints only if reserves ≥ required ratio × supply

Rule set (NG, GH, …) ── authorities, deadlines, identity checks, ratios ──▶ contracts and watcher
```

## Why Stellar

- **Rules live in the asset.** Soroban contracts enforce controls at the token level, so an app backend can't skip them. Stellar's own issuer flags do the rest: with authorization required, a new or re-added balance starts frozen until an officer onboards it (see the known limits below for the gaps that remain).
- **Issuer controls are built in.** The Stellar Asset Contract gives its admin authorization, clawback and minting, so Rulebook's contracts can hold that role and enforce the rules on every use.
- **Every action is auditable.** Contract events give auditors and regulators a verifiable record of each freeze, release and mint.
- **Checks are cheap.** Sub-cent fees and fast settlement make a compliance check on every trade affordable.

## Tech stack

- Contracts: Rust, `soroban-sdk` 29, Stellar Asset Contract
- Watcher: TypeScript, `@stellar/stellar-sdk`
- Dashboard: Next.js
- Network: Stellar testnet only

## Roadmap

- **Build week (Nov 25–30):** `case_freeze` and `p2p_escrow` on testnet, the watcher, and a demo dashboard, driven by the Nigeria and Ghana rule sets.
- **30 days after the buildathon:** pilot with two Stellar-based Nigerian startups, ship `reserve_guard`, and add docs, test coverage and a threat model.
- **Later:** rule sets for more jurisdictions, Form M matching for stablecoin import payments (Nigeria), redemption operations tooling, and zero-knowledge attestations that let apps confirm an identity match, such as a BVN, without ever seeing the identifier.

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
scripts/        deploy.sh, demo.sh
deployments/    public testnet addresses and the last demo's feed
docs/           design notes and the build plan
```

## Getting started

You need Rust, Stellar CLI 30, Node.js 22.12 or later, `jq`, `curl` and `shasum`. Everything runs on testnet.

```sh
cargo test                                  # contract unit tests
stellar contract build                      # builds the contracts to wasm

scripts/deploy.sh rules/ng.json             # issues a demo asset and deploys the contracts
scripts/demo.sh rules/ng.json               # three cases: freeze and revoke, a refused clawback, an escrow seizure

npm --prefix packages/watcher install
npm --prefix packages/watcher run once      # writes data/feed.json from contract events

npm --prefix apps/dashboard install
npm --prefix apps/dashboard run build && npm --prefix apps/dashboard start
```

`scripts/deploy.sh rules/gh.json` stops before any network call, because Ghana's case authorities are not published yet.

The scripts create Stellar CLI identities prefixed `rb-` in your CLI config, and new `rb-issuer-*` and `rb-admin-*` identities on every deploy, because both end up multisig. Remove old ones with `stellar keys rm`. Keys never go in this repository.

The current testnet addresses are in [`deployments/testnet.json`](deployments/testnet.json). Testnet resets every few months; rerun the deploy afterwards.

## Security model and known limits

- **Admin.** The `case_freeze` admin is a 2-of-3 multisig account, so allowlisting officers and `set_token_admin` each need two signatures. On testnet, one signature was refused with `TxBadAuth`.
- **Officers.** Officers open cases and act on them. The contract checks the case's authority against the rule set for each action. Officers are trusted to record the right authority and target, and a case is not bound to one account.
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
- **P2P attester.** The attester is a mock: it signs after checking nothing. A real one would confirm the payment came from an account matching the rule set's identity fields, such as name and BVN in Nigeria. The signature covers a purpose tag, the network, the escrow contract, the trade, the buyer and the expiry, so it can't be replayed on another trade, contract or network.
- **Watcher.** The watcher keeps its own state in `data/watcher-state.json`. A notice's deadline and recipients are fixed when it is first drafted. Stellar RPC keeps events for about a week, so [`deployments/testnet-feed.json`](deployments/testnet-feed.json) keeps a copy of the last run.

More detail is in [`docs/design.md`](docs/design.md).

## Team

- **David Dada**: solo builder covering smart contracts, frontend, backend and design ([GitHub](https://github.com/dadadave80) · [X](https://x.com/dadadave80))

## Disclaimer

Rulebook provides technical controls that help teams implement regulatory requirements. It is not legal advice and does not make any operator compliant. Each rule set reflects its cited sources as of the date it was last checked. Testnet only.

## License

Apache-2.0
