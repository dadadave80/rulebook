// Reads Rulebook contract events from Stellar RPC and writes data/feed.json.
// Usage: node src/index.ts [--once]
import { readFileSync, readdirSync, writeFileSync, renameSync, mkdirSync, existsSync } from "node:fs";
import { dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { rpc, scValToNative } from "@stellar/stellar-sdk";
import type { RuleSet } from "./notice.ts";
import { project } from "./project.ts";
import type { Deployment, Ev } from "./project.ts";

const ROOT = fileURLToPath(new URL("../../../", import.meta.url));
const RPC_URL = process.env.RULEBOOK_RPC_URL ?? "https://soroban-testnet.stellar.org";
const DEPLOYMENTS = process.env.DEPLOYMENTS ?? `${ROOT}deployments/testnet.json`;
const FEED = process.env.RULEBOOK_FEED ?? `${ROOT}data/feed.json`;
const PAGE = 200;

const readJson = (p: string) => JSON.parse(readFileSync(p, "utf8"));

// Converts decoded ScVals to JSON-safe values: bigint → string, bytes → hex,
// single-variant unit enums (["CourtOrder"]) → "CourtOrder".
function plain(v: unknown): unknown {
  if (typeof v === "bigint") return v.toString();
  if (v instanceof Uint8Array) return Buffer.from(v).toString("hex");
  if (Array.isArray(v)) return v.length === 1 && typeof v[0] === "string" ? v[0] : v.map(plain);
  if (v && typeof v === "object") return Object.fromEntries(Object.entries(v).map(([k, x]) => [k, plain(x)]));
  return v;
}

function normalise(e: rpc.Api.EventResponse): Ev {
  const [name, ...topics] = e.topic.map((t) => plain(scValToNative(t)));
  return {
    id: e.id,
    contract: e.contractId?.contractId() ?? "",
    name: String(name),
    topics,
    data: (plain(scValToNative(e.value)) ?? {}) as Record<string, unknown>,
    ledger: e.ledger,
    at: e.ledgerClosedAt,
    tx: e.txHash,
  };
}

function writeFeed(feed: object) {
  mkdirSync(dirname(FEED), { recursive: true });
  writeFileSync(`${FEED}.tmp`, JSON.stringify(feed, null, 2));
  renameSync(`${FEED}.tmp`, FEED);
}

async function tick(server: rpc.Server, state: { cursor?: string; events: Ev[] }) {
  const deps: Deployment[] = readJson(DEPLOYMENTS);
  const rules: RuleSet[] = readdirSync(`${ROOT}rules`)
    .filter((f) => f.endsWith(".json"))
    .map((f) => readJson(`${ROOT}rules/${f}`));
  const ids = deps.flatMap((d) => Object.values(d.contracts).filter((c): c is string => !!c));
  const filters: rpc.Api.EventFilter[] = [];
  for (let i = 0; i < ids.length; i += 5) filters.push({ type: "contract", contractIds: ids.slice(i, i + 5) });

  let lastLedger = 0;
  for (;;) {
    let req: rpc.Server.GetEventsRequest;
    if (state.cursor) {
      req = { filters, cursor: state.cursor, limit: PAGE };
    } else {
      const health = await server.getHealth();
      const start = Math.max(Math.min(...deps.map((d) => d.ledger)), health.oldestLedger);
      req = { filters, startLedger: start, limit: PAGE };
    }
    let page: rpc.Api.GetEventsResponse;
    try {
      page = await server.getEvents(req);
    } catch (err) {
      // Cursor outside the RPC retention window: start over from the oldest available ledger.
      if (state.cursor && String(err).includes("-32600")) {
        state.cursor = undefined;
        continue;
      }
      throw err;
    }
    state.events.push(...page.events.map(normalise));
    state.cursor = page.cursor;
    lastLedger = page.latestLedger;
    if (page.events.length < PAGE) break;
  }

  const feed = project(state.events, deps, rules);
  state.events = feed.events;
  writeFeed({
    generated_at: new Date().toISOString(),
    network: "testnet",
    cursor: state.cursor,
    last_ledger: lastLedger,
    ...feed,
  });
  return feed;
}

async function main() {
  const server = new rpc.Server(RPC_URL);
  const prev = existsSync(FEED) ? readJson(FEED) : null;
  const state = { cursor: prev?.cursor as string | undefined, events: (prev?.events ?? []) as Ev[] };
  const once = process.argv.includes("--once");
  for (;;) {
    const feed = await tick(server, state);
    console.log(`${feed.events.length} events, ${feed.notices.length} notices, ${feed.trades.length} trades`);
    if (once) return;
    await new Promise((r) => setTimeout(r, 5000));
  }
}

if (import.meta.main) await main();
