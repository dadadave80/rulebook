# Reserve guard

The guarded test asset starts with zero issuance. Its dedicated issuer has no signing power after lock. The case contract holds SAC administration and accepts mint requests only from its pinned guard. The minter authorizes a request, the guard checks the latest mock custodian report and the case contract mints to an authorized holder. Issuance, holder balance and the guard event commit in the same transaction. [Asset and governance decisions](../../docs/SPEC.md#adr-2--governed-upgrades)

The denominator is **cumulative successful issuance** in token base units. A burn, redemption or clawback can reduce circulating supply. Those operations leave the cumulative counter intact. The guard uses widened integer products to check the proposed post-mint total against the published basis-point ratio. A one-unit shortfall blocks issuance. A later loss can leave outstanding tokens underbacked. The guard records an adverse report and blocks further mints until coverage recovers.

The governor can rotate or revoke the signing key. Each change invalidates the previous epoch for minting and preserves its report for inspection. Reports must have strictly increasing observation times. The maximum age is fixed at deployment, with the age limit itself accepted. A jurisdiction with an unpublished ratio can record reports, but every mint returns `RulePending`. The Ghana test uses its audited rule file. [Guard tests](src/test.rs) · [Custodian signing vector](mock-custodian.test.mjs)

## Public testnet evidence

On 1 December 2026, a fresh Nigerian test asset started with zero balances across trustlines, contracts, claimable balances and liquidity pools. The before-lock and at-lock checkpoints include issuer history from account creation. The 2-of-3 governor, separate minter, 90-second age limit and policy digest are recorded in the [deployment manifest](evidence/testnet-v2/deployments.json).

| Mint request | Inclusion result | Receipt |
| --- | --- | --- |
| 10,000,000 base units with 10,200,002 in reported reserves | Succeeded. The SAC credited the holder and the guard recorded 10,000,000 in cumulative issuance. | [Ledger 6,027,520](https://stellar.expert/explorer/testnet/tx/f19aaf447e5210bb9f71a9e096d9acf5218ee9c2fa46c914f4547025953d28ec) |
| 1 more base unit with 10,200,001 in reported reserves | Rejected with `InsufficientReserves` (7). The required post-mint reserve rounded up to 10,200,002. | [Ledger 6,027,524](https://stellar.expert/explorer/testnet/tx/0f9be1d4d051fae47f1248a7c5cac967211f8b27957c15d307f62a095918dd7d) |
| 1 more base unit with 10,200,002 in reported reserves | Rejected with `StaleReport` (6). The report was 100 seconds old at inclusion. | [Ledger 6,027,544](https://stellar.expert/explorer/testnet/tx/038af9d834ab8bad1b93061e30e77160b021e3f34feade2e8fda974f47eecffb) |

Both failed receipts contain a diagnostic emitted by the deployed guard. Both leave the holder balance and issuance at 10,000,000. The watcher indexed one mint and three attestations with zero gaps. The guard’s 48-hour code upgrade and state retention were exercised in the Soroban test host. [Receipts and XDR](evidence/testnet-v2/receipts.json) · [Recorded watcher feed](evidence/testnet-v2/feed.json)

## Repeat the public testnet check

Use the toolchain in the [getting-started guide](../../docs/GETTING_STARTED.md). Run the following target from the repository root.

```sh
make demo-reserves
```

Each run creates new keys in memory, checks Horizon’s issuer history and zero balances before and after issuer lock, then submits three mint transactions. For the two expected refusals, it prepares an eligible mint first. One request reaches the ledger after a lower mock report is accepted. The other reaches the ledger after a sufficient report expires. The runner checks the contract error in simulation, the included guard diagnostic, ledger close time, report amount, counter and holder balance. The watcher must index exactly one mint. Each run writes its public manifest, receipts and feed under `data/demo-reserves/runs/`.

The mock custodian takes its test key on standard input. It verifies the testnet deployment, immutable configuration, active signing epoch, age and canonical XDR before signing the supplied synthetic amount. The 90-second age in this demonstration is a test setting. A real custodian must independently reconcile asset existence, valuation and reporting time. [Mock custodian](mock-custodian.mjs)
