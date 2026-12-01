# Rulebook officer workspace

The public homepage at `/` includes a live Stellar testnet contract console. Choose Nigeria or Ghana to read a policy hash or look up a case. Connect Freighter on Testnet to review the network fee and sign a policy read. A confirmed call links to its transaction on Stellar Explorer.

The reporting workspace is at `/workspace`.

Run `npm ci`, then `npm run dev` from `apps/dashboard`. The reporting workspace reads the watcher's local projection. The default path is `../../data/feed.json`. If that path is absent, the workspace opens the committed `../../deployments/testnet-feed.json` replay at its original timestamp.

Set `RULEBOOK_FEED` to select a specific local projection. A missing or malformed configured file produces a visible error. Set `RULEBOOK_REPLAY=1` to view a recorded file at its original clock. Live feeds refresh every 30 seconds. The default freshness limit is 900 seconds. Override it with `RULEBOOK_STALE_SECONDS` to match the watcher's operating interval. The interface retains readable history when coverage is incomplete or stale and prints the coverage warning on exports.

Set `RULEBOOK_PUBLIC_ORIGIN` before building for another host so social preview links use its public origin.

## Filing records

Choose the period, UTC date range and action under **Filing register**. Register CSV and PDF carry the same action filters. **Export notice** produces the selected notice, including its independent filing status and receipt. The document includes the ledger receipt, authority, policy source and known order commitment. Historical data can contain unavailable fields. Replay exports are identified in the file. Generated PDF links open source documents and Stellar Explorer.

## Officer signing

Set `RULEBOOK_DEPLOYMENTS` to the v2 deployment manifest verified by the watcher. The app reads digest-addressed policy bytes from its sibling `rules/` directory or the manifest's repository-relative path. Configure the server RPC via `STELLAR_RPC_URL`. Wallet submissions use Stellar's public testnet RPC by default. An optional `RULEBOOK_PUBLIC_RPC_URL` is explicitly browser-visible and must be a public endpoint.

1. Select the deployment, authority and action. Supply the officer's public account, subject account and case number. For a new order, hash the redacted artifact with a fresh random nonce before entering its SHA-256 commitment.
2. Prepare the transaction. The server checks the current code, generated ABI, on-chain policy, verified constructor, testnet identity and officer status, then simulates the exact action. The verified rolling watcher checkpoint permits a deployment to outlive the RPC retention window.
3. Connect a Freighter signer or copy the prepared XDR to the officer's co-signers. Sign the same envelope with the required officer-account keys and collect both signatures. Paste the fully signed XDR.
4. Submit. The browser verifies the payload hash against the prepared transaction. A successful ledger receipt links to Stellar Explorer. The watcher indexes the source event and creates the notice. After a human files through the regulatory channel, an authorized operator records its timestamp, channel and opaque receipt in the watcher's local submission file. Restrict write access to that file. [Receipt format](../../packages/watcher/README.md)

The repository includes generated TypeScript bindings for the deployed case and escrow v2 contracts. The watcher supplies all read models, including settlement events and reserve observations. Browsing history and preparing reports work from local files with no RPC request.

Run `npm run lint`, `npm test`, and `npm run build` to check the app.
