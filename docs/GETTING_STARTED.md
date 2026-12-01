# Getting started

Run this from a clean checkout to create test assets, see a transfer blocked, read the resulting notice and settle a P2P trade. All public transactions use Stellar **testnet**. The demo uses mock orders and a mock payment/identity provider. It never sends a notice to a regulator.

## Install the tools

Use a macOS or Linux shell with Git, Make, Rust 1.100.0, the `wasm32v1-none` target, Stellar CLI 30.0.1, and Node.js 24.15.0 with npm. The first run needs internet access to fetch locked dependencies, reach Stellar’s public RPC and obtain test funds. A personal wallet and production keys are unnecessary. [Rustup](https://rustup.rs/) · [Stellar CLI releases](https://github.com/stellar/stellar-cli/releases/tag/v30.0.1) · [Node.js 24.15.0](https://nodejs.org/dist/v24.15.0/)

From an empty working directory, clone the version you want to exercise. The optional `RULEBOOK_REPOSITORY` environment variable accepts a local checkout or fork URL containing the demo.

```sh
git clone "${RULEBOOK_REPOSITORY:-https://github.com/dadadave80/rulebook.git}" rulebook
cd rulebook
rustc --version
rustup target list --installed
stellar --version
node --version
npm --version
make --version
```

Check that the active compiler reports 1.100.0 and the target list includes `wasm32v1-none`. To install that toolchain for this checkout if either is missing, use the following commands.

```sh
rustup toolchain install 1.100.0 --profile minimal --target wasm32v1-none
rustup override set 1.100.0
```

## Run a fresh testnet demo

```sh
make demo
```

Keep the terminal output. Open a transaction link for the freeze, the blocked payment and the release. A confirmed negative transaction is an expected evidence item when its recorded reason matches the scenario. Look for the subsequent successful operation to see whether the trade or holder recovered. Repeat the same command to start a fresh run with new assets and contract addresses.

Inspect the output files from the repository root.

```sh
node -e 'for (const d of require("./deployments/testnet.json")) console.log(d.jurisdiction, d.contracts.case_freeze, d.contracts.p2p_escrow)'
node -e 'const f = require("./data/demo/feed.json"); console.log(f.watcher, f.notices.map(n => [n.jurisdiction, n.case_id, n.status, n.deadline]))'
```

The manifest identifies the deployed pair for each jurisdiction. The watcher feed carries the action, deadline, source and receipt status. The run’s public transaction evidence is in `data/demo/receipts.json`. A published filing rule creates its own draft. An unresolved rule stays pending. Use the reported step and transaction hash to diagnose an interrupted run. Public testnet resets can invalidate older addresses and the RPC event window is finite.

## Open the officer dashboard

From the same repository root, install the locked dashboard dependencies and serve the demo’s completed feed at its recorded time.

```sh
npm ci --prefix apps/dashboard
RULEBOOK_FEED="$PWD/data/demo/feed.json" \
  RULEBOOK_DEPLOYMENTS="$PWD/deployments/testnet.json" \
  RULEBOOK_REPLAY=1 \
  npm --prefix apps/dashboard run dev -- --hostname 127.0.0.1 --port 3000
```

Open [the local dashboard](http://127.0.0.1:3000). Select a freeze in the notice queue. Open **Full evidence record**, follow the transaction link and choose **Notice PDF**. In **Filing register**, select the quarter and freeze action, then export CSV. The snapshot preserves the time of the run. The demo creates disposable signers in memory and retains only public evidence. For continuous observation, point the watcher and dashboard at the same run directory and omit `RULEBOOK_REPLAY`. To sign further actions, use a deployment whose authorized officer keys your team holds. [Watcher operations](../packages/watcher/README.md) · [Officer signing](../apps/dashboard/README.md)

For an offline presentation with dependencies already installed, set `RULEBOOK_FEED` to the absolute path of `deployments/testnet-feed.json` and keep `RULEBOOK_REPLAY=1`. That committed replay is from the November build-week deployment. December’s [case 2001 PDF and quarter register](../apps/dashboard/evidence/testnet-v2/README.md) can be read directly without starting a server.
