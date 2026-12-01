# Rulebook

**A Nigerian stablecoin issuer receives an instruction to freeze a wallet. Can its compliance officer also burn the funds?** Rulebook lets the officer freeze the balance, refuses the burn under that instruction, and prepares the regulator notice from the Stellar ledger event.

[Watch the walkthrough](apps/dashboard/public/rulebook-demo.mp4) · [Download the interactive replay](apps/dashboard/public/replay.html) · [Inspect the testnet feed](deployments/testnet-feed.json)

[![Rulebook case replay showing the testnet freeze receipt](apps/dashboard/public/replay-preview.png)](apps/dashboard/public/rulebook-demo.mp4)

### Follow the case

1. **Freeze.** The officer records a Nigerian Financial Intelligence Unit (NFIU) instruction and a hash of the underlying order. The case contract checks the authority and freezes a 900 RBK demonstration balance. The issuer’s two signers complete the trustline revocation. The order document stays off-chain. [Freeze receipt](https://stellar.expert/explorer/testnet/tx/85b4c4d4feb6b7287fa3dc9b0a147edfb1188206f2df46f899177f6986347225) · [Full revoke receipt](https://stellar.expert/explorer/testnet/tx/3b4695d73ee84a4bb45c2051bb0dcff1d2b009e21ea14f1e889c7ffea84ee031)
2. **Refuse the burn.** The same officer requests a clawback. This authority can order a freeze. Burning frozen funds requires a court order or regulatory directive under the Nigeria rule set. The CLI simulation returns `AuthorityNotPermitted` (error 5). A local regression test also verifies the balance is preserved. [CBN regulations, §37.3](https://www.cbn.gov.ng/Out/2026/CCD/REGULATIONS%20FOR%20THE%20OPERATIONS%20OF%20NON-SECURITY%20VIRTUAL%20ASSETS%20IN%20NIGERIA.pdf#page=123)
3. **Prepare the notice.** The watcher drafts a notice for the CBN and NFIU with the case, amount, wallet, order hash, transaction and deadline. The clock starts at the ledger timestamp. A reporting officer reviews and files the draft. [Nigeria reporting rule and sources](rules/ng.json)

The replay opens as a standalone HTML file. On GitHub, download the raw file and open it in a browser. The case evidence works offline. The transaction and legal-source links need a connection.

### Why build this on Stellar?

Stellar supplies issuer authorization and clawback. Rulebook puts a Soroban contract in the asset-admin role so the issuer can tie each exercise of those powers to a case, a permitted authority and an audit record. Independent orders can cover the same wallet. Releasing one order keeps the remaining holds in force. An escrow seizure settles one identified trade, preserving the balances owed on other trades. [Testnet receipt with one hold remaining](https://stellar.expert/explorer/testnet/tx/3b0b417b93dbd4527cb3e6d2599617960f4f81ca93094abb4275fb421c211c64)

### What runs today

| Component | Demonstrated scope |
| --- | --- |
| Case controls | Nigeria rule set on Stellar testnet. Batch freeze, independent holds, denial before a wallet opens a trustline, and case-authorized clawback. |
| P2P escrow | Release after a signed attestation, refund at expiry, and seizure of an individual trade. The demo signer simulates the identity match. A real bank or KYC provider must perform it. |
| Wallet app | At `/app`, a Freighter wallet on testnet signs each action: open a case and freeze accounts, release a hold, request a clawback, close a case, authorize a holder, and open, release, refund or seize an escrow trade. A refused action shows as a Refused row with the contract's reason. A demo route gives the connected wallet the officer role and 20 test RBK from a finite faucet. |
| Watcher and compliance desk | Cases, an account activity timeline, escrow trades and draft notices with deadline countdowns, each linked to its source transaction. Addresses and hashes copy or open in Stellar Expert. The desk labels a saved snapshot, shows how fresh the feed is and displays reported gaps in watcher coverage. |
| Ghana | Sourced rule file with unresolved operating parameters. Deployment waits for published authorities. [Ghana sources](rules/gh.json) |
| Reserve guard | Contract stub. Reserve attestations and mint enforcement are future work. |

**Next pilot:** ask a Nigerian issuer’s reporting officer to reconcile one testnet notice against their existing case file. Measure time to prepare the notice, missing fields and whether a second reviewer can independently verify the decision. Pilot recruitment is the next milestone.

### Run the desk

From the repository root, use Node.js 24.2 or later (or Node.js 22.18+ on the 22.x line).

```sh
npm --prefix apps/dashboard ci
npm --prefix apps/dashboard run build
npm --prefix apps/dashboard start
```

Open [localhost:3000](http://localhost:3000) for the overview and [localhost:3000/app](http://localhost:3000/app) for the wallet app. A fresh clone uses the recorded snapshot. With a watcher running, the desk reads its feed on reload. The interactive replay is also served at [localhost:3000/replay.html](http://localhost:3000/replay.html).

The app's demo routes sign with testnet keys from `apps/dashboard/.env.local`, which is gitignored: `RULEBOOK_ADMIN_SECRET` and `RULEBOOK_ADMIN_COSIGNER_SECRET` (the 2-of-3 case admin), `RULEBOOK_OFFICER_SECRET` (authorizes holders), `RULEBOOK_FAUCET_SECRET` (holds the test RBK) and `RULEBOOK_ATTESTER_SECRET` (signs escrow releases). Use testnet keys only.

### Reproduce the testnet run

Install Rust with the Stellar contract build target, Stellar CLI 30, Bash, Node.js as above, `jq`, `curl` and `shasum`. Use testnet demo identities. Deployment creates a fresh issuer, registers the escrow, sets multisignature thresholds, and permanently locks that demo issuer’s master key.

```sh
npm --prefix packages/watcher ci
cargo test --workspace --locked
npm --prefix packages/watcher test
bash scripts/test-revoke.sh
stellar contract build

scripts/deploy.sh rules/ng.json
scripts/demo.sh rules/ng.json
npm --prefix packages/watcher run once
```

Public addresses are in [the deployment manifest](deployments/testnet.json). The CLI keeps the `rb-*` identities in its local keystore. [Implementation and recorded testnet observations](docs/design.md)

### Limits that matter to an issuer

- The officer is responsible for validating the order, authority and target. A hash can tie the record to a document. It cannot establish that the document is lawful.
- The contract freeze and full issuer revoke are two transactions. Existing DEX offers can fill between them. The revoke aborts before building its batch if an account lookup is inconclusive.
- Previously created claimable balances can survive a freeze. The revocation script lists balances sponsored by each target. Sponsorship can differ from creation.
- The two issuer signers can jointly change trustline flags outside Rulebook. The watcher indexes Rulebook contracts and cannot attribute those outside changes. The multisig admin can also transfer the asset-admin role.
- The watcher drafts notices and stores them locally. Filing, regulator acknowledgment and production retention require an operator workflow.

Built by [David Dada](https://github.com/dadadave80) for the Nigeria and Ghana Stellar Buildathon 2026. Testnet demonstration. Apache-2.0. Rulebook implements selected technical controls. Operators remain responsible for legal review and regulatory compliance.
