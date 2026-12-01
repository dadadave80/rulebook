# Working on Rulebook

Rulebook is a testnet demonstration of technical controls. Read [the approved v2 interface specification](docs/SPEC.md) and its decision records before changing a module. The owner approved v2 on 1 December 2026. Treat it as the interface shared by every worktree. If it contradicts the source, another module or the network, **stop and report the exact conflict**. Do not work around it locally.

## Commands

Run from the repository root unless a different directory is named. CI uses Rust 1.100.0 with Clippy and the `wasm32v1-none` target, Stellar CLI 30.0.1, and Node 24.15.0. Testnet reported protocol 30 on 1 December 2026. The manifests resolve Soroban SDK 29.0.1, JS SDK 17.4.0 and Next 16.4.6. Before changing a pin, query the live testnet `getNetwork` method, check the package registry and published compatibility/release notes, then regenerate and test the lock. Major version numbers across these products use different numbering systems.

| Module | Build | Test | Lint or static check |
| --- | --- | --- | --- |
| `contracts/case_freeze` | `stellar contract build --locked --package case-freeze` | `cargo test --locked -p case-freeze` | `cargo clippy --locked -p case-freeze --all-targets -- -D warnings` |
| `contracts/p2p_escrow` | `stellar contract build --locked --package p2p-escrow` | `cargo test --locked -p p2p-escrow` | `cargo clippy --locked -p p2p-escrow --all-targets -- -D warnings` |
| `contracts/reserve_guard` | `stellar contract build --locked --package reserve-guard` | `cargo test --locked -p reserve-guard` | `cargo clippy --locked -p reserve-guard --all-targets -- -D warnings` |
| `packages/watcher` | Run `npm ci` there. Node executes the erasable TypeScript directly. | `npm test` there runs all watcher, projection and signing tests. | In that directory, `for file in src/*.ts; do node --check "$file"; done` checks syntax. There is no independent type-check or lint configuration. |
| `apps/dashboard` | In that directory run `npm ci` then `npm run build`. Next includes the TypeScript check. Brand fonts are served locally. | Run `npm test` there. CI also starts the production server and checks a transaction link from the committed feed. | `npm run lint` there. Follow the dashboard's own AGENTS.md before editing. |
| `rules/` | Data only. The v2 document format is in [the schema](docs/rule-set.schema.json). | In a Python virtual environment install `'jsonschema[format]==4.25.1'` with pip. Run `python .github/ci/test_rules.py` from root. | The same check validates types, dates, required citations, pointers and source resolution. Verification of what a regulator actually published requires opening the cited document. |
| `scripts/` and `deployments/` | Shell and JSON inputs. | PR checks parse the manifests and run `make demo-local` against fresh standalone Stellar infrastructure. `make demo` creates disposable identities, issues fixed test assets, publishes the Nigeria/Ghana manifest and records the public testnet transactions. | `for file in scripts/*.sh; do bash -n "$file"; done`. |

For all contracts at once, run `cargo clippy --workspace --all-targets --locked -- -D warnings`, `cargo test --workspace --locked` and `stellar contract build --locked`. The CLI supplies the spec-generation settings the SDK needs. The PR workflow is the executable reference for the dashboard smoke test and the remaining checks. [PR workflow](.github/workflows/ci.yml)

## Rules for every module

- **Testnet only.** Verify the testnet passphrase returned by RPC before sending or accepting a signature. CI runs local tests, recorded fixtures and the isolated loopback version of the same demo. Never supply wallet secrets to PR jobs.
- **No personal data on chain or in logs.** This includes names, BVNs, bank account numbers, payment references containing identifiers, and hashes of any of them. Keep them out of contract arguments, events, CLI output, error messages, fixtures, receipts and exports. Record only the approved order commitment, public wallet addresses and the minimum audit fields. Human filing metadata stays off chain.
- **All jurisdiction-specific policy values live in `rules/`.** Derive deployment configuration, UI text, signer checks, notice timing/recipients and reserve ratios from the selected document. Archived facts may record the policy as it applied when the event occurred. Never use an archived feed as a policy source. Use mock jurisdictions or read the real fixture from `rules/` in tests.
- **An unverified value is `null`.** Record the primary source, section or search scope, check date and an explanation. Do not infer another country's values or turn an adjacent obligation into a rule for this action.
- **Label every mock and replay** at the point where an operator sees the result. A mock KYC provider has verified no identity. A mock custodian is not bank evidence. A draft is not a sent notice. Keep keys out of the repository and logs.
- Describe the action the software enforces and the evidence it records. Never say Rulebook makes anyone compliant.
- Stay in your assigned module directory. Coordinate shared schema, manifest and interface changes with the owner. Preserve old deployments, signature formats and audit events when adding a new version.
- Specifications and implementation/design plans belong under `/Users/dadadave/.codex/specs/` outside Git, unless the owner explicitly names a particular in-repo document as an exception. This prompt names `docs/SPEC.md`. Use descriptive conventional branch names.
