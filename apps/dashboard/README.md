# Rulebook compliance desk

Run these commands from this directory using Node.js 24.2 or later (or 22.18+ on the 22.x line).

```sh
npm ci
npm run build
npm start
```

Open [the overview](http://localhost:3000), then [the app](http://localhost:3000/app) with the Freighter extension on Testnet to open cases, freeze and release accounts, and run escrow trades. Each action is a testnet transaction your wallet signs. The demo routes read testnet keys from `.env.local`; the repository README lists the names. Both pages read the watcher output from `../../data/feed.json`, then fall back to the recorded testnet snapshot. Set `RULEBOOK_FEED` to supply another feed. Contract addresses and asset codes come from `../../deployments/testnet.json`. The app re-reads the feed every 5 seconds.

Open [the case replay](public/replay.html) directly in a browser for the three-step Nigeria walkthrough. It also works offline.
