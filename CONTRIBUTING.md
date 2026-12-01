# Contributing to Rulebook

For a bug in the watcher, dashboard or a contract, include the commit, the network, what you expected and what you observed. A public testnet transaction hash or a small synthetic fixture often gives a reviewer enough context. Use the private reporting channel for a suspected vulnerability. [Open an issue](https://github.com/dadadave80/rulebook/issues/new) · [Security policy](SECURITY.md) · [Code of conduct](CODE_OF_CONDUCT.md)

## Make a change

1. Start from `main` in your fork and use a descriptive branch name such as `fix/notice-deadline`. The getting-started guide lists the pinned toolchain and walks through a testnet deployment. [Getting started](docs/GETTING_STARTED.md)
2. Read the relevant interface before changing a contract, signer or event consumer. If the proposed change alters a signed payload, stored data or event shape, explain how it affects existing deployments and readers. [V2 interfaces](docs/SPEC.md)
3. For a jurisdiction rule, put the value in the jurisdiction’s file under `rules/`. Cite the primary source, section and date checked. Use `null` and explain what is pending when a value cannot be verified. Use synthetic identities and orders in fixtures, screenshots and logs.
4. Open a pull request to `main`. Describe the behavior change and list the checks you ran. For a visible dashboard change, include a screenshot. For a policy change, link the source a reviewer should read.

## Run the relevant checks

| Changed area | Checks |
| --- | --- |
| Contracts, from the repository root | `cargo test --workspace --locked`, `cargo clippy --workspace --all-targets --locked -- -D warnings`, and `stellar contract build --locked` |
| Watcher, from `packages/watcher` | `npm ci` and `npm test`. For signing changes, also run `node --test ../../contracts/p2p_escrow/mock-signer.test.mjs ../../contracts/reserve_guard/mock-custodian.test.mjs`. |
| Dashboard, from `apps/dashboard` | `npm ci`, `npm test`, `npm run lint`, and `npm run build` |
| Policy files, from the repository root | In a Python virtual environment, install `'jsonschema[format]==4.25.1'` with pip, then run `python .github/ci/test_rules.py`. |

Hosted CI runs the full suite on pull requests and pushes to `main`, including the demo on an isolated Stellar ledger. Public demo runs use Stellar testnet and disposable keys. [Module commands](CLAUDE.md) · [CI workflow](.github/workflows/ci.yml)
