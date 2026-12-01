import { readFile } from "node:fs/promises";
import path from "node:path";
import type { Feed } from "./records";
const arrays = [
  "rule_sets",
  "cases",
  "actions",
  "notices",
  "trades",
  "events",
  "reserves",
] as const;
function failure(message: string): Feed {
  return {
    mode: "error",
    problem: message,
    network: "testnet",
    generated_at: null,
    read_at: Date.now(),
    last_ledger: null,
    rule_sets: [],
    cases: [],
    actions: [],
    notices: [],
    trades: [],
    events: [],
    reserves: [],
  };
}
export async function getFeed(): Promise<Feed> {
  const base = path.resolve(process.cwd(), "../..");
  const configured = process.env.RULEBOOK_FEED;
  const paths = configured
    ? [configured]
    : [
        path.join(/*turbopackIgnore: true*/ base, "data/feed.json"),
        path.join(base, "deployments/testnet-feed.json"),
      ];
  for (const [index, file] of paths.entries()) {
    try {
      const data = JSON.parse(
        await readFile(/*turbopackIgnore: true*/ file, "utf8"),
      );
      if (
        data.network !== "testnet" ||
        !Number.isFinite(Date.parse(data.generated_at)) ||
        arrays.some(
          (k) =>
            !Array.isArray(data[k]) &&
            (k !== "reserves" || data.schema_version === 2),
        )
      )
        throw new Error("invalid projection");
      for (const n of data.notices)
        if (
          !n ||
          typeof n.id !== "string" ||
          !Number.isFinite(Date.parse(n.occurred_at)) ||
          !Array.isArray(n.to)
        )
          throw new Error("invalid notice");
      const replay = index === 1 || process.env.RULEBOOK_REPLAY === "1";
      const watcher = data.watcher;
      const freshness = Number(process.env.RULEBOOK_STALE_SECONDS ?? 900);
      const stale =
        !replay &&
        (!Number.isFinite(Date.parse(watcher?.last_ok_at)) ||
          Date.now() - Date.parse(watcher.last_ok_at) >
            1000 *
              (Number.isFinite(freshness) && freshness > 0 ? freshness : 900));
      const issues = [
        watcher?.last_error ? "Watcher error · last available history" : null,
        watcher?.complete === false || watcher?.gaps?.length
          ? "Incomplete history · coverage gaps"
          : null,
        !replay && typeof watcher?.complete !== "boolean"
          ? "Watcher coverage unverified"
          : null,
        stale ? "Watcher stale · last available snapshot" : null,
      ].filter(Boolean);
      const problem = issues.join(" / ") || null;
      return {
        ...data,
        reserves: data.reserves ?? [],
        mode: replay ? "replay" : "live",
        read_at: replay ? Date.parse(data.generated_at) : Date.now(),
        problem,
      };
    } catch (e) {
      if (
        (e as NodeJS.ErrnoException).code === "ENOENT" &&
        !configured &&
        index === 0
      )
        continue;
      return failure(
        (e as NodeJS.ErrnoException).code === "ENOENT"
          ? "Watcher disconnected · feed unavailable"
          : "Watcher feed unreadable · check the projection",
      );
    }
  }
  return failure("No watcher feed available");
}
