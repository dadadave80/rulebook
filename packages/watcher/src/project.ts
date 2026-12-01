// Folds normalised contract events into the feed the dashboard reads. Pure.
import { draft } from "./notice.ts";
import type { Action, Notice, Rule, RuleSet } from "./notice.ts";

export type Ev = {
  id: string;
  contract: string;
  name: string;
  topics: unknown[];
  data: Record<string, unknown>;
  ledger: number;
  at: string;
  tx: string;
};

export type Deployment = {
  jurisdiction: string;
  rules: string;
  ledger: number;
  asset: string;
  issuer: string;
  token: string;
  contracts: Record<string, string | null>;
};

type Entry = { value: unknown; ref: string | null; note: string; source: { title: string; url: string } | null };

export type Feed = {
  rule_sets: { jurisdiction: string; name: string; checked: string; deployed: boolean; entries: Record<string, Entry> }[];
  cases: Record<string, unknown>[];
  actions: Action[];
  notices: Notice[];
  trades: Record<string, unknown>[];
  events: Ev[];
};

const RULE_KEYS = ["case_authorities", "freeze_notice", "p2p_identity_check", "min_reserve_bps"] as const;
const str = (v: unknown) => (v === undefined || v === null ? null : String(v));

export function project(events: Ev[], deps: Deployment[], rules: RuleSet[]): Feed {
  const byContract = new Map<string, Deployment>();
  for (const d of deps) for (const c of Object.values(d.contracts)) if (c) byContract.set(c, d);
  const rulesFor = new Map(rules.map((r) => [r.jurisdiction, r]));

  const seen = new Set<string>();
  const kept = events
    .filter((e) => byContract.has(e.contract) && !seen.has(e.id) && seen.add(e.id))
    .sort((a, b) => (a.id < b.id ? -1 : 1));

  const cases = new Map<string, Record<string, unknown>>();
  const trades = new Map<string, Record<string, unknown>>();
  const actions: Action[] = [];
  const notices: Notice[] = [];

  for (const e of kept) {
    const j = byContract.get(e.contract)!.jurisdiction;
    const d = e.data;
    const key = `${e.contract}:${str(e.topics[0])}`;
    switch (e.name) {
      case "case_opened":
        cases.set(key, {
          jurisdiction: j, contract: e.contract, case_id: str(e.topics[0]), authority: d.authority,
          reference_hash: d.reference_hash, officer: d.officer, status: "open", opened_at: e.at, tx: e.tx,
        });
        break;
      case "case_closed": {
        const c = cases.get(key);
        if (c) c.status = "closed";
        break;
      }
      case "seized":
        // Only an escrow listed in the same deployment counts; any other contract could report anything.
        if (!d.escrow || d.escrow !== byContract.get(e.contract)!.contracts.p2p_escrow) break;
      // falls through
      case "frozen":
      case "unfrozen":
      case "hold_released":
      case "clawed_back":
      case "authorized":
      case "token_admin_set": {
        const a: Action = {
          id: e.id, jurisdiction: j, kind: e.name,
          case_id: e.name === "token_admin_set" || e.name === "authorized" ? null : str(e.topics[0]),
          account: e.name === "token_admin_set" ? str(d.new_admin) : e.name === "authorized" ? str(e.topics[0]) : str(e.topics[1]),
          trade_id: str(d.trade_id),
          amount: str(d.amount), balance: str(d.balance), authority: str(d.authority),
          reference_hash: str(d.reference_hash), officer: str(d.officer),
          ledger: e.ledger, at: e.at, tx: e.tx,
        };
        if (e.name === "hold_released" && typeof d.remaining === "number") a.remaining_holds = d.remaining;
        actions.push(a);
        const rs = rulesFor.get(j);
        const n = rs && draft(a, rs);
        if (n) notices.push(n);
        break;
      }
      case "trade_opened":
        trades.set(key, {
          jurisdiction: j, contract: e.contract, trade_id: str(e.topics[0]), seller: d.seller, buyer: d.buyer,
          amount: str(d.amount), expiry: str(d.expiry), status: "open", updated_at: e.at, tx: e.tx,
        });
        break;
      case "trade_released":
      case "trade_refunded":
      case "trade_seized": {
        const t = trades.get(key);
        if (t) Object.assign(t, { status: e.name.slice("trade_".length), updated_at: e.at, tx: e.tx });
        break;
      }
    }
  }

  const deployed = new Set(deps.map((d) => d.jurisdiction));
  const rule_sets = rules.map((rs) => ({
    jurisdiction: rs.jurisdiction,
    name: rs.name,
    checked: rs.checked,
    deployed: deployed.has(rs.jurisdiction),
    entries: Object.fromEntries(
      RULE_KEYS.map((k) => {
        const r: Rule = rs[k];
        return [k, { value: r.value, ref: r.ref ?? null, note: r.note, source: rs.sources[r.source] ?? null }];
      }),
    ),
  }));

  return { rule_sets, cases: [...cases.values()], actions, notices, trades: [...trades.values()], events: kept };
}
