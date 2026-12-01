import { draft } from "./notice.ts";
import type { RuleSet, Action, Notice } from "./notice.ts";

export type Ev = {
  id: string;
  contract: string;
  network_epoch?: string | null;
  name: string;
  topics: unknown[];
  data: Record<string, unknown>;
  ledger: number;
  at: string;
  tx: string;
  xdr?: { topics: string[]; data: string };
};
export type Deployment = {
  jurisdiction: string;
  rules: string;
  ledger: number;
  asset: string;
  issuer: string;
  admin?: string;
  token: string;
  contracts: Record<string, string | null>;
  network_epoch?: string;
  epoch_ledger?: number;
  ledger_hash?: string;
  network_passphrase?: string;
  abi_version?: number;
  policy_hash?: string;
  wasm_hashes?: Record<string, string>;
  constructors?: Record<string, Record<string, unknown>>;
  deployment_txs?: Record<string, string>;
};

const keys = [
  "case_authorities",
  "freeze_notice",
  "unfreeze_notice",
  "clawback_notice",
  "p2p_identity_check",
  "min_reserve_bps",
] as const;
export const eventKey = (epoch: string | null | undefined, contract: string, id: string) =>
  [epoch ?? "", contract, id].join(":");
const str = (v: unknown) => (v == null ? null : String(v));
type Row = Record<string, unknown>;

export function project(events: Ev[], deps: Deployment[], rules: RuleSet[], now = Date.now(), active = deps) {
  const byContract = new Map<string, Deployment>();
  const reserves = new Map<string, Row>();
  const policyFor = (d: Deployment) =>
    rules.find((r) => (d.policy_hash ? r.policy_hash === d.policy_hash : r.jurisdiction === d.jurisdiction));
  for (const d of deps) {
    for (const [module, c] of Object.entries(d.contracts)) {
      if (!c) continue;
      const k = eventKey(d.network_epoch, c, "");
      byContract.set(k, d);
      if (module === "reserve_guard")
        reserves.set(k, {
          network_epoch: d.network_epoch ?? null,
          jurisdiction: d.jurisdiction,
          contract: c,
          token: d.token,
          policy_hash: d.policy_hash ?? null,
          min_reserve_bps: policyFor(d)?.min_reserve_bps.value ?? null,
          custodian_label: "Mock custodian (testnet)",
          issued_upper: "0",
          amount: null,
          observed_at: null,
          max_age_secs: str(d.constructors?.reserve_guard?.max_age_secs),
          status: "unattested",
          tx: null,
          current_epoch: d.constructors?.reserve_guard?.custodian_key ? 1 : 0,
          report_epoch: null,
        });
    }
  }
  const cases = new Map<string, Row>(),
    trades = new Map<string, Row>();
  const seen = new Set<string>(),
    actions: Action[] = [],
    notices: Notice[] = [],
    kept: Ev[] = [];
  for (const e of [...events].sort((a, b) => a.ledger - b.ledger || a.id.localeCompare(b.id))) {
    const prefix = eventKey(e.network_epoch, e.contract, "");
    const d = byContract.get(prefix),
      id = prefix + e.id;
    if (!d || seen.has(id)) continue;
    seen.add(id);
    kept.push(e);
    const data = e.data,
      key = prefix + str(e.topics[0]);
    const origin = {
      jurisdiction: d.jurisdiction,
      network_epoch: d.network_epoch ?? null,
      contract: e.contract,
    };
    if (d.contracts.case_freeze === e.contract) {
      if (e.name === "case_opened") {
        cases.set(key, {
          ...origin,
          case_id: str(e.topics[0]),
          authority: data.authority,
          reference_hash: data.reference_hash,
          officer: data.officer,
          subjects: data.subjects ?? null,
          status: "open",
          opened_at: e.at,
          tx: e.tx,
        });
      } else if (e.name === "case_closed") {
        const c = cases.get(key);
        if (c) c.status = "closed";
      } else if (
        ["frozen", "unfrozen", "clawed_back", "authorized", "token_admin_set", "seized"].includes(e.name)
      ) {
        if (e.name === "seized" && (d.abi_version === 2 || data.escrow !== d.contracts.p2p_escrow)) continue;
        const noCase = e.name === "authorized" || e.name === "token_admin_set";
        const a: Action = {
          ...origin,
          id: e.id,
          kind: e.name,
          case_id: noCase ? null : str(e.topics[0]),
          account: str(e.name === "token_admin_set" ? data.new_admin : e.topics[noCase ? 0 : 1]),
          trade_id: str(data.trade_id),
          amount: str(data.amount),
          balance: str(data.balance),
          authority: str(data.authority),
          officer: str(data.officer),
          reference_hash: str(data.reference_hash),
          hold_case_id: str(data.hold_case_id),
          remaining_holds: typeof data.remaining_holds === "number" ? data.remaining_holds : null,
          ledger: e.ledger,
          at: e.at,
          tx: e.tx,
        };
        actions.push(a);
        const rule = policyFor(d);
        const n = rule && draft(a, rule);
        if (n) notices.push(n);
      }
    } else if (d.contracts.p2p_escrow === e.contract) {
      if (e.name === "trade_opened") {
        trades.set(key, {
          ...origin,
          trade_id: str(e.topics[0]),
          seller: data.seller,
          buyer: data.buyer,
          token: d.token,
          amount: str(data.amount),
          expiry: str(data.expiry),
          status: "open",
          updated_at: e.at,
          tx: e.tx,
        });
      } else if (
        ["trade_released", "trade_refunded", ...(d.abi_version === 2 ? [] : ["trade_seized"])].includes(
          e.name,
        )
      ) {
        const t = trades.get(key);
        if (t) Object.assign(t, { status: e.name.slice(6), updated_at: e.at, tx: e.tx });
      }
    } else if (d.contracts.reserve_guard === e.contract) {
      const r = reserves.get(prefix)!;
      if (e.name === "custodian_set") Object.assign(r, { current_epoch: e.topics[0], tx: e.tx });
      if (e.name === "reserves_attested")
        Object.assign(r, {
          amount: str(data.amount),
          observed_at: str(data.observed_at),
          report_epoch: e.topics[0],
          tx: e.tx,
        });
      if (e.name === "minted") Object.assign(r, { issued_upper: str(data.issued_upper), tx: e.tx });
    }
  }
  for (const r of reserves.values()) {
    r.status =
      r.min_reserve_bps === null
        ? "rule_pending"
        : r.amount === null || r.current_epoch !== r.report_epoch
          ? "unattested"
          : Math.floor(now / 1000) - Number(r.observed_at) > Number(r.max_age_secs)
            ? "stale"
            : BigInt(String(r.amount)) * 10000n <
                BigInt(String(r.issued_upper)) * BigInt(String(r.min_reserve_bps))
              ? "underbacked"
              : "covered";
    delete r.report_epoch;
    delete r.current_epoch;
  }
  const rule_sets = rules.map((rs) => ({
    jurisdiction: rs.jurisdiction,
    name: rs.name,
    checked: rs.checked,
    policy_hash: rs.policy_hash ?? null,
    deployed: active.some((d) =>
      d.policy_hash ? d.policy_hash === rs.policy_hash : d.jurisdiction === rs.jurisdiction,
    ),
    entries: Object.fromEntries(
      keys
        .filter((k) => rs[k])
        .map((k) => {
          const r = rs[k]!;
          return [
            k,
            {
              ...r,
              ref: r.ref ?? null,
              checked: r.checked ?? rs.checked,
              source: rs.sources[r.source] ?? null,
              citations: Object.fromEntries(
                Object.entries(r.citations ?? {}).map(([p, c]) => [
                  p,
                  { ...c, source: rs.sources[c.source] },
                ]),
              ),
            },
          ];
        }),
    ),
  }));
  return {
    rule_sets,
    cases: [...cases.values()],
    actions,
    notices,
    trades: [...trades.values()],
    reserves: [...reserves.values()],
    events: kept,
  };
}
