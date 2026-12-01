# Rulebook · Buildathon demo

**The question on stage:** An order covered this wallet. Did the transfer stop, who acted, and when did anyone tell the regulator?

Use [the three-minute cut](three-minutes.md) or [the five-minute cut](five-minutes.md). The [CTO brief](cto-brief.pdf) prints on one A4 page. Keep the [judge questions](questions.md) and [fallback film](rulebook-demo.mp4) available locally.

## Set the room up

The two tabs below use the same completed public testnet run. Its [watcher snapshot](recorded-feed.json) and [RPC receipts](recorded-receipts.json) are in this directory. The snapshot keeps the original deadline clock anchored to capture time. The workspace labels it as replay.

1. From the repository root, run the following before going on stage. A working Node 24.15 installation and the locked dashboard dependencies are required. The first installation needs internet access.
   ```sh
   npm ci --prefix apps/dashboard
   RULEBOOK_REPLAY=1 RULEBOOK_FEED="$PWD/docs/pitch/recorded-feed.json" \
     npm --prefix apps/dashboard run dev -- --hostname 127.0.0.1 --port 3330
   ```
2. In tab **Workspace**, open the [officer view](http://127.0.0.1:3330/workspace). In tab **Receipts**, open [the two evidence tables](receipts.html) from disk. Enlarge either tab for the projector. Open the individual explorer links before the session if you intend to show them. The external explorer needs a network connection.
3. Rehearse switching between the two tabs. If the app or projector computer loses its network, the saved tables, local replay, PDF and film all work offline once dependencies are installed. If the app itself is unavailable, play the MP4 full-screen. It includes narration and captions.

## Running fresh transactions

In a checkout containing Prompt 8, `make demo` creates new testnet assets and instances and executes the story. Run it before the slot. Its terminal output includes transaction links, and `data/demo/receipts.json` and `data/demo/feed.json` refer to that particular run. To inspect those new events, set `RULEBOOK_FEED` to the new feed. Use the links from that invocation when presenting it. The saved evidence tables in this kit belong to the recorded run.

The onstage cuts use confirmed transactions. The operator's mock order, the KYC match decision and fixed-stock assets are demonstration inputs. A human would review and submit a real notice through the required channel.
