import { readFile } from "node:fs/promises";
import path from "node:path";

export type Source = { title: string; url: string } | null;
export type Entry = { value: unknown; ref: string | null; note: string; source: Source };

export type RuleSet = {
  jurisdiction: string;
  name: string;
  checked: string;
  deployed: boolean;
  entries: Record<string, Entry>;
};

export type Case = {
  jurisdiction: string;
  case_id: string;
  authority: string;
  reference_hash: string;
  officer: string;
  contract?: string;
  status: "open" | "closed";
  opened_at: string;
  tx: string;
};

export type Action = {
  id: string;
  jurisdiction: string;
  kind: string;
  case_id: string | null;
  account: string | null;
  amount: string | null;
  balance: string | null;
  remaining_holds?: number | null;
  trade_id?: string | null;
  authority: string | null;
  officer?: string | null;
  ledger?: number;
  at: string;
  tx: string;
};

export type Notice = {
  id: string;
  jurisdiction: string;
  action: string;
  case_id: string | null;
  account: string | null;
  occurred_at: string;
  deadline: string | null;
  without_delay?: boolean;
  to: string[];
  to_if_relevant?: string[];
  rule_ref: string | null;
  rule_note: string;
  rule_source: Source;
  status: "draft" | "rule_pending";
  stage?: string; // from the watcher: open, T-12h, T-2h, overdue, submitted, submitted_late, rule_pending
  body: string;
  tx: string;
};

export type Trade = {
  jurisdiction: string;
  trade_id: string;
  seller: string;
  buyer: string;
  amount: string;
  expiry: string;
  status: "open" | "released" | "refunded" | "seized";
  updated_at: string;
  tx: string;
};

export type Deployment = {
  jurisdiction: string;
  asset: string; // CODE:ISSUER
  issuer: string;
  admin?: string;
  token: string;
  contracts: Record<string, string>;
};

export type Feed = {
  read_at: number; // when this request read the feed, for overdue checks
  source: "snapshot" | "watcher" | "empty";
  network?: string;
  deployments: Deployment[];
  watcher?: { consecutive_failures: number; lag_ledgers: number; gaps: unknown[]; last_error?: string | null };
  generated_at: string | null;
  last_ledger: number | null;
  rule_sets: RuleSet[];
  cases: Case[];
  actions: Action[];
  notices: Notice[];
  trades: Trade[];
};

const EMPTY: Omit<Feed, "read_at" | "deployments"> = { source: "empty", generated_at: null, last_ledger: null, rule_sets: [], cases: [], actions: [], notices: [], trades: [] };

export async function getDeployments(): Promise<Deployment[]> {
  try {
    return JSON.parse(await readFile(/*turbopackIgnore: true*/ path.resolve("../../deployments/testnet.json"), "utf8"));
  } catch {
    return [];
  }
}

// Watcher output, falling back to the committed snapshot of the last demo run.
export async function getFeed(): Promise<Feed> {
  const deployments = await getDeployments();
  const snapshot = path.resolve("../../deployments/testnet-feed.json");
  const candidates = [
    process.env.RULEBOOK_FEED,
    path.join(process.cwd(), "../../data/feed.json"),
    snapshot,
  ].filter((p): p is string => !!p);
  for (const p of candidates) {
    try {
      const data = JSON.parse(await readFile(/*turbopackIgnore: true*/ p, "utf8"));
      return { ...EMPTY, ...data, deployments, source: path.resolve(p) === snapshot ? "snapshot" : "watcher", read_at: Date.now() };
    } catch (err) {
      if ((err as NodeJS.ErrnoException).code !== "ENOENT") throw err;
    }
  }
  return { ...EMPTY, deployments, read_at: Date.now() };
}
