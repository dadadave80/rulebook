# Rulebook

![Rulebook — Regulatory controls for digital assets](brand/workspace/identity/readme-banner.webp)

[![CI status on main](https://github.com/dadadave80/rulebook/actions/workflows/ci.yml/badge.svg?branch=main&event=push)](https://github.com/dadadave80/rulebook/actions/workflows/ci.yml?query=branch%3Amain+event%3Apush)
[![Stellar Testnet](https://img.shields.io/badge/Stellar-Testnet-454cbd?labelColor=172033)](docs/GETTING_STARTED.md)
[![License: Apache 2.0](https://img.shields.io/badge/License-Apache_2.0-454cbd?labelColor=172033)](LICENSE)

Rulebook lets a fintech officer freeze a Stellar wallet under a recorded order and trace the resulting notice through to a filing receipt. Its payment escrow releases tokens to the stored buyer after a trusted provider signs a match. Operators deploy the same case and escrow binaries for each jurisdiction with settings from its cited rule set.

> **Testnet only.** These are technical controls. They do not constitute legal advice or make an operator compliant. Test orders and the identity provider are mocks. A human decides whether an order applies, submits any required filing and records its receipt.

[Open Rulebook](https://rulebook-stellar.vercel.app) to connect a Freighter wallet and query the deployed contracts on Stellar testnet. The [reporting workspace](https://rulebook-stellar.vercel.app/workspace) contains recorded cases and downloadable filing notices.

[Run the demo](docs/GETTING_STARTED.md) · [Integrate Rulebook in an afternoon](docs/INTEGRATION.md) · [Architecture](docs/ARCHITECTURE.md) · [Contract specification](docs/SPEC.md) · [Threat model](docs/THREAT_MODEL.md)

## What works on testnet

Evidence recorded 1 December 2026. The links below identify the transactions used for each claim. Testnet resets can remove live state. The repository retains the corresponding public records.

| Control | Observed result | Evidence |
| --- | --- | --- |
| Case freeze and release | An officer opened case 1001, a classic payment to its frozen buyer failed, and the same payment succeeded after a valid delisting case lifted the hold. A separate court case clawed back part of the held balance. | [Freeze, failed payment, clawback, release and resumed payment](contracts/p2p_escrow/evidence/testnet-v2/README.md) |
| P2P settlement | A signed mock match released trade 1. A valid release to a frozen buyer failed on chain. Trade 2 refunded its seller at timeout. The corrected escrow also refused its own custody address as buyer before moving funds or allocating a trade ID. | [Release](https://stellar.expert/explorer/testnet/tx/1ca60e5ca0f210f6c270d88090dc01b7c3d8256f354d3cf04ad9c19181b2e646) · [Timeout refund](https://stellar.expert/explorer/testnet/tx/8a51669185b0c3e76c9fcce68c0ee8e1042ae6a6d51863f43771f497d9d4031e) · [Corrected custody check](contracts/p2p_escrow/evidence/self-buyer-guard/README.md) |
| Officer workspace and watcher | Two test keys signed the dashboard freeze for case 2001. The watcher calculated its deadline from ledger close. The one-page notice and quarter register both show that submission was still pending at capture. | [Freeze receipt](https://stellar.expert/explorer/testnet/tx/e359fb01b5466651567c5192f2a52515ed3b96dca0c96e8b7dfb00932a475c0e) · [Notice PDF](apps/dashboard/evidence/testnet-v2/case-2001-notice.pdf) · [Quarter CSV](apps/dashboard/evidence/testnet-v2/2026-Q4-freezes.csv) |
| Nigeria and Ghana | Each policy records its sources, checked dates and unresolved values. Both testnet deployments use the same case and escrow binaries. Ghana’s unpublished bank-field matching rule leaves P2P opening disabled there. | [Nigeria officer brief](rules/ng.md) · [Ghana officer brief](rules/gh.md) · [Cross-jurisdiction check](contracts/case_freeze/examples/check_policies.rs) |
| Upgrades | All three v2 application contracts support an exact Wasm hash, a 2-of-3 governor in the recorded deployment and a 48-hour schedule. Native tests exercise state preservation across execution. | [Governor configuration receipt](https://stellar.expert/explorer/testnet/tx/f0404969dd2af4dd8a1bbe9b980afd193ee1b0ded6b87f7a668f175ffd613477) · [Case tests](contracts/case_freeze/src/test.rs) · [Escrow tests](contracts/p2p_escrow/src/test.rs) · [Reserve tests](contracts/reserve_guard/src/test.rs) |
| Reserves | A separate zero-supply test asset uses a mock custodian and a governed reserve guard. Run `make demo-reserves` to issue against a fresh report and verify both mint refusals. The fixed-stock installations retain their original issuance model. | [Guard, deployment and testnet receipts](contracts/reserve_guard/README.md) |

### Repeatable demo deployments

Both countries below use the same corrected case and escrow Wasm. The Nigerian installation also deployed the disconnected reserve scaffold with a published policy floor. Ghana has no verified numeric floor. Neither case instance gives mint authority to a guard. [Demo manifest](deployments/testnet.json) · [Two public run transcripts and local CI](deployments/demo-runs/README.md)

| Jurisdiction | Contract | Stellar testnet address |
| --- | --- | --- |
| Nigeria | Case freeze | [CC4G7O6H3LDMMGV75CKTHBKGKIGX5NYU6WQAJJHUFF77XTVLBVFICDNY](https://stellar.expert/explorer/testnet/contract/CC4G7O6H3LDMMGV75CKTHBKGKIGX5NYU6WQAJJHUFF77XTVLBVFICDNY) |
| Nigeria | P2P escrow | [CAH7WW2KYL332AKF342IMM5KGENLNWJ2O65AQ56NVV6VX527FLJMMPGS](https://stellar.expert/explorer/testnet/contract/CAH7WW2KYL332AKF342IMM5KGENLNWJ2O65AQ56NVV6VX527FLJMMPGS) |
| Ghana | Case freeze | [CCPDD7XDAWAATQMO4XOHAXEOZIOXFHQ4WVOOTVLIOXE7IIGL745HMGY2](https://stellar.expert/explorer/testnet/contract/CCPDD7XDAWAATQMO4XOHAXEOZIOXFHQ4WVOOTVLIOXE7IIGL745HMGY2) |
| Ghana | P2P escrow | [CA4YAVRJGPC5JXUCRGAWFOOUHEJ4PY37HEVSQPEEXSRLZ3QSBUWUUIFA](https://stellar.expert/explorer/testnet/contract/CA4YAVRJGPC5JXUCRGAWFOOUHEJ4PY37HEVSQPEEXSRLZ3QSBUWUUIFA) |

### Earlier officer and escrow evidence

| Recorded installation | Contract | Stellar testnet address |
| --- | --- | --- |
| Nigerian fixed-stock demonstration and officer case 2001 | Case freeze | [CAMDNUPRFH2D3AS4PAT3A5EJLHIIAJVDMGR6GW5O5N4EVWUTP3F524HO](https://stellar.expert/explorer/testnet/contract/CAMDNUPRFH2D3AS4PAT3A5EJLHIIAJVDMGR6GW5O5N4EVWUTP3F524HO) |
| Same installation | P2P escrow, before the self-buyer fix | [CCBFX62X4ON6BZSQJX22RPNJKEKHSSBATM7FRUNASLFOFQX5CLFN34QO](https://stellar.expert/explorer/testnet/contract/CCBFX62X4ON6BZSQJX22RPNJKEKHSSBATM7FRUNASLFOFQX5CLFN34QO) |
| Same installation | Stellar Asset Contract (SAC) | [CBTZZEBUHY5AP6ALUHDELMESOSJVJNJVWE4ZR2EXYSNUCHZX26JKMIZJ](https://stellar.expert/explorer/testnet/contract/CBTZZEBUHY5AP6ALUHDELMESOSJVJNJVWE4ZR2EXYSNUCHZX26JKMIZJ) |
| Separate one-token test asset | Corrected P2P escrow | [CBQJXJ4Y24K4ED3Y5KOIANYZWVNB52SKYGO3MYHEJQE6GSDQ4ATS3R23](https://stellar.expert/explorer/testnet/contract/CBQJXJ4Y24K4ED3Y5KOIANYZWVNB52SKYGO3MYHEJQE6GSDQ4ATS3R23) |

Use the manifest for **your run** when configuring a client. The November build-week replay uses earlier v1 addresses and event formats. [December deployment manifest](contracts/p2p_escrow/evidence/testnet-v2/manifest.json) · [November recorded feed](deployments/testnet-feed.json)

## Where to look

- An officer investigating a filing can open the actual Q4 export or follow the case from a wallet signature to its indexed notice. [Officer evidence](apps/dashboard/evidence/testnet-v2/README.md)
- A developer wiring a bank-match provider into escrow can compare its signed bytes with the Rust and JavaScript vector. [Mock signer](contracts/p2p_escrow/README.md) · [Signing format](docs/SPEC.md#signing-bytes)
- An operator restoring a watcher can recover the SQLite archive and inspect the last complete ledger. A retention gap suspends that stream. [Watcher operations](packages/watcher/README.md)
- To propose a change, run the relevant checks and open a pull request, start with the [contributing guide](CONTRIBUTING.md).

The [original design notes](docs/design.md) describe the build-week prototype. Use the v2 specification and integration guide above for current behavior.

## Team and license

David Dada built Rulebook across smart contracts, backend, frontend and design. [GitHub](https://github.com/dadadave80) · [X](https://x.com/dadadave80) · [Apache 2.0 license](LICENSE)

[Code of conduct](CODE_OF_CONDUCT.md) · [Report a security vulnerability](SECURITY.md)
