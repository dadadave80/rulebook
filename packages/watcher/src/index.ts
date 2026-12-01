// Atomically checkpoint each page. Rebuild the dashboard feed from committed rows.
import { dirname, join } from "node:path";
import { setTimeout as delay } from "node:timers/promises";
import { Networks } from "@stellar/stellar-sdk";
import { ROOT, loadConfig, requireFact, WatchError } from "./config.ts";
import type { Config } from "./config.ts";
import { CursorRejected, Stellar } from "./stellar.ts";
import type { Chain } from "./stellar.ts";
import { now, Store, streamKey } from "./store.ts";
import type { Stream } from "./store.ts";

type Paths = { feed: string; legacy: string; submissions: string };
async function scan(store: Store, chain: Chain, s: Stream) {
  let health = await chain.health();
  let checked = false,
    replay = false;
  for (;;) {
    const from = s.through + 1;
    s.tip = checked ? Math.max(health.latestLedger, s.through) : health.latestLedger;
    if (!s.gaps.length && from < health.oldestLedger) {
      s.gaps.push({ from_ledger: from, to_ledger: health.oldestLedger - 1, detected_at: now() });
    }
    if (s.gaps.length) {
      store.put("streams", s.key, s);
      throw new WatchError("retention gap at deployment stream");
    }
    requireFact(s.tip >= s.through && s.tip >= s.d.ledger, "network reset at deployment stream");
    if (!checked) {
      if (s.hash) {
        const anchor = s.anchor_ledger ?? s.through;
        // The oldest retained header also authenticates its immediate predecessor.
        const predecessor = anchor === health.oldestLedger - 1;
        requireFact(anchor >= health.oldestLedger || predecessor, "checkpoint outside retained ancestry");
        requireFact(
          (await chain.hash(anchor + Number(predecessor), predecessor)) === s.hash,
          "ledger reset at checkpoint",
        );
      }
      if (s.d.abi_version !== 2 && !s.verified && s.d.network_epoch) {
        requireFact(
          (await chain.hash(s.d.ledger)) === s.d.network_epoch,
          "legacy deployment anchor mismatch",
        );
      }
      if (!s.verified) {
        if (s.d.ledger_hash)
          requireFact((await chain.hash(s.d.ledger)) === s.d.ledger_hash, "deployment ledger mismatch");
        if (s.d.epoch_ledger && s.d.epoch_ledger >= health.oldestLedger) {
          requireFact((await chain.hash(s.d.epoch_ledger)) === s.d.network_epoch, "network epoch mismatch");
        }
        const abis = await chain.verify(s.d);
        s.verified = true;
        store.transaction(() => {
          for (const [hash, abi] of Object.entries(abis)) store.put("abis", hash, abi, true);
          store.put("streams", s.key, s);
        });
      }
      checked = true;
    }
    if (s.through >= health.latestLedger) {
      store.put("streams", s.key, s);
      return;
    }
    const cursor = replay ? null : s.cursor;
    let page;
    try {
      page = await chain.page(s.d, from, cursor);
    } catch (e) {
      if (!(e instanceof CursorRejected) || !cursor) throw e;
      health = await chain.health();
      replay = true;
      continue;
    }
    requireFact(page.through >= s.through && (page.cursor !== s.cursor || replay), "invalid page progress");
    const anchor = Math.max(page.through, page.events.at(-1)?.ledger ?? 0);
    const hash = anchor >= s.d.ledger ? await chain.hash(anchor) : null;
    const abis = new Map<string, string[]>();
    for (const event of page.events) {
      requireFact(event.ledger >= from && event.ledger <= page.through + 1, "event outside covered page");
      if (s.d.abi_version === 2 && event.name === "upgrade_executed") {
        const replacement = String(event.topics[0]);
        requireFact(/^[0-9a-f]{64}$/.test(replacement), "invalid upgrade digest");
        if (!store.get("abis", replacement)) abis.set(replacement, await chain.abi(replacement));
      }
    }
    s = { ...s, cursor: page.cursor, through: page.through, anchor_ledger: anchor, hash };
    store.transaction(() => {
      for (const [key, abi] of abis) store.put("abis", key, abi, true);
      store.page(s, page.events, now());
    });
    replay = false;
  }
}

export async function tick(store: Store, chain: Chain, config: Config, paths: Paths, local = false) {
  requireFact((await chain.network()) === (local ? Networks.STANDALONE : Networks.TESTNET), "unexpected network at RPC");
  // Legacy manifests predate the explicit reset identifier.
  for (const d of config.deployments) {
    if (d.network_epoch || d.abi_version === 2) continue;
    const cached = store
      .rows<Stream>("streams")
      .find((s) => s.d.contracts.case_freeze === d.contracts.case_freeze && s.d.abi_version !== 2);
    if (cached?.d.network_epoch) d.network_epoch = cached.d.network_epoch;
    else {
      const h = await chain.health();
      if (d.ledger >= h.oldestLedger && d.ledger <= h.latestLedger)
        d.network_epoch = await chain.hash(d.ledger);
    }
  }
  store.configure(config);
  store.migrate(paths.legacy, paths.feed);
  let error: unknown;
  for (const d of config.deployments) {
    try {
      await scan(store, chain, store.get<Stream>("streams", streamKey(d))!);
    } catch (e) {
      error ??= e;
    }
  }
  if (error) throw error;
  return store.feed(paths.feed, paths.submissions, "healthy", local ? "local" : "testnet");
}

export function reportFailure(store: Store, e: unknown, paths: Paths) {
  const message = e instanceof WatchError ? e.message : "read or persistence failure at watcher";
  const status = store.status();
  store.put("meta", "status", {
    ...status,
    last_error: message,
    consecutive_failures: status.consecutive_failures + 1,
  });
  console.error(message);
  store.feed(paths.feed, paths.submissions, "failure");
}

async function main() {
  const root = process.env.RULEBOOK_ROOT ?? ROOT;
  const manifest = process.env.DEPLOYMENTS ?? join(root, "deployments/testnet.json");
  const feed = process.env.RULEBOOK_FEED ?? join(root, "data/feed.json");
  const paths = {
    feed,
    legacy: process.env.RULEBOOK_STATE ?? join(dirname(feed), "watcher-state.json"),
    submissions: process.env.RULEBOOK_SUBMISSIONS ?? join(dirname(feed), "submissions.json"),
  };
  const store = new Store(process.env.RULEBOOK_DB ?? join(dirname(feed), "watcher.sqlite"));
  const chain = new Stellar(process.env.RULEBOOK_RPC_URL ?? "https://soroban-testnet.stellar.org");
  const once = process.argv.includes("--once");
  try {
    do {
      try {
        const config = loadConfig(manifest, root, process.env.RULEBOOK_RULES_DIR ?? join(root, "rules"));
        const view = await tick(store, chain, config, paths);
        console.log(
          view.events.length +
            " events, " +
            view.notices.length +
            " decisions, scanned through " +
            view.last_ledger,
        );
      } catch (e) {
        reportFailure(store, e, paths);
        if (once) {
          process.exitCode = 1;
          break;
        }
      }
      if (!once)
        await delay(Math.min(300_000, 5_000 * 2 ** Math.min(store.status().consecutive_failures, 6)));
    } while (!once);
  } finally {
    store.close();
  }
}
if (import.meta.main) {
  try {
    await main();
  } catch {
    console.error("unable to open or publish watcher state");
    process.exitCode = 1;
  }
}
