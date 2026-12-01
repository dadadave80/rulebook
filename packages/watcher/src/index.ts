// Reads Rulebook contract events from Stellar RPC and writes data/feed.json.
// Usage: node src/index.ts [--once]
import { readFileSync, readdirSync, writeFileSync, renameSync, mkdirSync, existsSync } from "node:fs";
import { dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { rpc, scValToNative } from "@stellar/stellar-sdk";
import type { Notice, RuleSet } from "./notice.ts";
import { project } from "./project.ts";
import type { Deployment, Ev } from "./project.ts";

const ROOT = fileURLToPath(new URL("../../../", import.meta.url));
const RPC_URL = process.env.RULEBOOK_RPC_URL ?? "https://soroban-testnet.stellar.org";
const DEPLOYMENTS = process.env.DEPLOYMENTS ?? `${ROOT}deployments/testnet.json`;
const FEED = process.env.RULEBOOK_FEED ?? `${ROOT}data/feed.json`;
// Durable watcher state (events, cursor, gaps, drafted notices). The feed is derived from it,
// so deleting feed.json (scripts/deploy.sh does) loses nothing.
const STATE = process.env.RULEBOOK_STATE ?? `${dirname(FEED)}/watcher-state.json`;
// Kept by the reporting officer: { "<notice id>": { submitted_at, submitted_by, channel, receipt } }.
const SUBMISSIONS = process.env.RULEBOOK_SUBMISSIONS ?? `${dirname(FEED)}/submissions.json`;
const PAGE = 200;
const MAX_PAGES = 500;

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

// The SDK rethrows the JSON-RPC error object as is ({ code, message }), not an Error.
const outOfRange = (err: unknown) =>
  (err as { code?: number })?.code === -32600 && /ledger range/.test(String((err as { message?: string }).message));
// A cursor is a TOID; its high 32 bits are the last ledger the RPC scanned.
const cursorLedger = (c?: string) => (c ? Number(BigInt(c.split("-")[0]) >> 32n) : 0);

function writeAtomic(path: string, data: object) {
  mkdirSync(dirname(path), { recursive: true });
  const tmp = `${path}.${process.pid}.tmp`;
  writeFileSync(tmp, JSON.stringify(data, null, 2));
  renameSync(tmp, path);
}

type Gap = { from_ledger: number; to_ledger: number; detected_at: string };
type Drafted = Notice & { detected_at: string | null };
type State = {
  cursor?: string;
  indexed: string[];
  scanned_to: number;
  tip: number;
  last_ok_at: string | null;
  last_error: string | null;
  consecutive_failures: number;
  gaps: Gap[];
  notices: Record<string, Drafted>;
  events: Ev[];
};
type Submission = { submitted_at?: string; receipt?: string };

// Escalation stage for the reporting officer, from the deadline fixed at drafting and the submission log.
function stage(n: Drafted, s: Submission | undefined, now: number) {
  if (s?.submitted_at && s.receipt) {
    return n.deadline && Date.parse(s.submitted_at) > Date.parse(n.deadline) ? "submitted_late" : "submitted";
  }
  if (!n.deadline) return "rule_pending";
  const left = (Date.parse(n.deadline) - now) / 3_600_000;
  return left < 0 ? "overdue" : left <= 2 ? "T-2h" : left <= 12 ? "T-12h" : "open";
}

async function tick(server: rpc.Server, state: State) {
  const deps: Deployment[] = readJson(DEPLOYMENTS);
  const rules: RuleSet[] = readdirSync(`${ROOT}rules`)
    .filter((f) => f.endsWith(".json"))
    .map((f) => readJson(`${ROOT}rules/${f}`));
  const ids = deps.flatMap((d) => Object.values(d.contracts).filter((c): c is string => !!c));
  const filters: rpc.Api.EventFilter[] = [];
  for (let i = 0; i < ids.length; i += 5) filters.push({ type: "contract", contractIds: ids.slice(i, i + 5) });
  const deployedAt = Math.min(...deps.map((d) => d.ledger));
  // A newly listed contract may have events behind the cursor: rescan from the deployment ledgers.
  if (ids.some((id) => !state.indexed.includes(id))) state.cursor = undefined;

  // getEvents scans a bounded ledger window per call, so an empty page is not "caught up":
  // keep paging until the cursor reaches the tip.
  for (let pages = 0; pages < MAX_PAGES; pages++) {
    let req: rpc.Server.GetEventsRequest;
    let gap: Gap | null = null;
    if (state.cursor) {
      req = { filters, cursor: state.cursor, limit: PAGE };
    } else {
      const health = await server.getHealth();
      // Margin: the oldest ledger moves while we build the request.
      const start = Math.max(deployedAt, health.oldestLedger + 5);
      const from = Math.max(state.scanned_to + 1, deployedAt);
      if (start > from) gap = { from_ledger: from, to_ledger: start - 1, detected_at: new Date().toISOString() };
      req = { filters, startLedger: start, limit: PAGE };
    }
    let page: rpc.Api.GetEventsResponse;
    try {
      page = await server.getEvents(req);
    } catch (err) {
      // Cursor outside the retention window: restart at the oldest ledger; the gap is recorded on the next page.
      if (state.cursor && outOfRange(err)) {
        state.cursor = undefined;
        continue;
      }
      throw err;
    }
    if (gap) state.gaps.push(gap);
    state.events.push(...page.events.map(normalise));
    state.cursor = page.cursor;
    state.scanned_to = cursorLedger(page.cursor);
    state.tip = page.latestLedger;
    if (page.events.length < PAGE && state.scanned_to >= page.latestLedger) break;
  }
  state.indexed = [...new Set([...state.indexed, ...ids])];

  // Keep every event ever seen, even for contracts later removed from deployments.json.
  const seen = new Set<string>();
  state.events = state.events.filter((e) => !seen.has(e.id) && seen.add(e.id)).sort((a, b) => (a.id < b.id ? -1 : 1));
  const feed = project(state.events, deps, rules);

  // A notice's deadline, recipients and rule are fixed when it is first drafted, so later
  // rule-set edits do not move them. A rule_pending notice is redrafted once its rule is published.
  const now = new Date();
  for (const n of feed.notices) {
    const old = state.notices[n.id];
    if (!old) state.notices[n.id] = { ...n, detected_at: now.toISOString() };
    else if (old.status === "rule_pending" && n.status !== "rule_pending") state.notices[n.id] = { ...n, detected_at: old.detected_at };
  }
  const subs: Record<string, Submission> = existsSync(SUBMISSIONS) ? readJson(SUBMISSIONS) : {};
  // Drafts stay in state, but only the listed deployments' notices are published.
  const current = new Set(feed.notices.map((n) => n.id));
  const notices = Object.values(state.notices).filter((n) => current.has(n.id)).map((n) => ({
    ...n,
    submission: subs[n.id] ?? null,
    stage: stage(n, subs[n.id], now.getTime()),
  }));

  state.last_ok_at = now.toISOString();
  state.last_error = null;
  state.consecutive_failures = 0;
  writeAtomic(STATE, state);
  writeAtomic(FEED, {
    generated_at: now.toISOString(),
    network: "testnet",
    cursor: state.cursor,
    last_ledger: state.scanned_to,
    watcher: status(state),
    ...feed,
    notices,
  });
  return { ...feed, notices };
}

const status = (s: State) => ({
  last_ok_at: s.last_ok_at,
  last_error: s.last_error,
  consecutive_failures: s.consecutive_failures,
  scanned_to: s.scanned_to,
  tip: s.tip,
  lag_ledgers: s.tip - s.scanned_to,
  gaps: s.gaps,
});

function load(): State {
  if (existsSync(STATE)) return readJson(STATE);
  // First run with this code: migrate from an old feed.json if there is one.
  const prev = existsSync(FEED) ? readJson(FEED) : null;
  return {
    cursor: prev?.cursor,
    indexed: [...new Set(((prev?.events ?? []) as Ev[]).map((e) => e.contract))],
    scanned_to: cursorLedger(prev?.cursor),
    tip: prev?.last_ledger ?? 0,
    last_ok_at: null,
    last_error: null,
    consecutive_failures: 0,
    gaps: [],
    // Drafted before detection times were kept: unknown.
    notices: Object.fromEntries(((prev?.notices ?? []) as Notice[]).map((n) => [n.id, { ...n, detected_at: null }])),
    events: prev?.events ?? [],
  };
}

async function main() {
  const server = new rpc.Server(RPC_URL, { allowHttp: RPC_URL.startsWith("http://") });
  const state = load();
  const once = process.argv.includes("--once");
  for (;;) {
    try {
      const feed = await tick(server, state);
      console.log(`${state.events.length} events, ${feed.notices.length} notices, ${feed.trades.length} trades, scanned to ${state.scanned_to}/${state.tip}, gaps ${state.gaps.length}`);
      if (once) return;
      await new Promise((r) => setTimeout(r, 5000));
    } catch (err) {
      // Never die on a transient RPC failure: record it where the dashboard and alerting can see it.
      const e = err as { code?: unknown; message?: unknown };
      state.consecutive_failures++;
      state.last_error = `${new Date().toISOString()} ${e?.code ?? ""} ${String(e?.message ?? err)}`.slice(0, 300);
      writeAtomic(STATE, state);
      if (existsSync(FEED)) writeAtomic(FEED, { ...readJson(FEED), watcher: status(state) });
      console.error(`tick failed (${state.consecutive_failures}): ${state.last_error}`);
      if (once) process.exit(1);
      await new Promise((r) => setTimeout(r, Math.min(300_000, 5000 * 2 ** state.consecutive_failures)));
    }
  }
}

if (import.meta.main) await main();
