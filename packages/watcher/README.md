# Rulebook watcher

Run from the repository root with Node 24.15 or newer. The watcher uses the Stellar JavaScript SDK pinned in the lockfile and Node's SQLite driver.

```sh
npm ci --prefix packages/watcher
DEPLOYMENTS="$PWD/contracts/p2p_escrow/evidence/testnet-v2/manifest.json" \
  RULEBOOK_FEED="$PWD/data/v2/feed.json" npm --prefix packages/watcher run once
```

Use `npm --prefix packages/watcher start` with the same environment to follow new ledgers. Point the dashboard's `RULEBOOK_FEED` at the same absolute file. The default deployment list is `deployments/testnet.json`. A successful `make demo` publishes the fresh Nigeria and Ghana deployments there and keeps the preceding manifest in `deployments/archive/`. The original build-week replay lives in `deployments/testnet-feed.json`.

To keep indexing a completed public demo, use the run’s own ledger cursor and SQLite database. From the repository root:

```sh
run_id=$(node -p 'require("./data/demo/receipts.json").run')
run_dir="$PWD/data/demo/runs/$run_id"
DEPLOYMENTS="$run_dir/deployments.json" RULEBOOK_FEED="$run_dir/feed.json" \
  npm --prefix packages/watcher start
```

Point the live dashboard to that `$run_dir/feed.json` and its sibling manifest. The top-level `data/demo/feed.json` is the snapshot published when the demo completed.

The process owns one local `watcher.sqlite` beside the feed. Keep one writer running for each database and feed. Reuse this database across restarts and manifest revisions. Back up the database with SQLite's backup facility or while the writer is stopped. The feed can be regenerated from committed history. The watcher imports a previous `watcher-state.json` or legacy feed, preserves first-draft evidence, and rescans for trustworthy coverage. A legacy database or file cannot supply missing ledger evidence.

`RULEBOOK_ROOT` can designate a separate checkout containing the manifest's repository-relative policy paths. `RULEBOOK_RULES_DIR` overrides the directory of currently published jurisdiction files and their digest-addressed archive. `RULEBOOK_DB`, `RULEBOOK_STATE`, `RULEBOOK_SUBMISSIONS` and `RULEBOOK_RPC_URL` override the database, legacy import source, manual submission record and RPC endpoint respectively.

A retention gap persists its inclusive range and stops that stream. Once mode exits unsuccessfully. The dashboard feed retains previously committed evidence and reports incomplete coverage. Preserve the database while recovering missing evidence. An independently anchored reset deployment starts a new stream. Retired deployments remain in history.

For an actual filing, record the human submission in `submissions.json` beside the feed. Use the exact composite key formed by joining the notice's `network_epoch`, `contract`, and `id` with colons. Give it the fields `submitted_at` (RFC 3339 with timezone), `channel`, and `receipt` (an opaque identifier). Never put identity documents or signing keys in this file. A malformed submission file causes a visible watcher error and preserves previously validated receipts. If the file is absent, the watcher retains the last validated receipts. An explicitly empty file clears the manual submission list.

The [testnet freeze notice](evidence/testnet-freeze-notice.json) records the real ledger event, draft, statutory timing note and scan coverage. Run `npm --prefix packages/watcher test` for the offline fixtures and the process-kill recovery test.
