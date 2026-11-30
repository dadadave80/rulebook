# Rulebook compliance desk

Run these commands from this directory using Node.js 22.12 or later.

```sh
npm ci
npm run build
npm start
```

Open [the desk](http://localhost:3000) to review cases and draft notices. It reads the watcher output from `../../data/feed.json`, then falls back to the recorded testnet snapshot. Set `RULEBOOK_FEED` to supply another feed.

Open [the case replay](public/replay.html) directly in a browser for the three-step Nigeria walkthrough. It also works offline.
