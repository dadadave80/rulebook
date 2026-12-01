export type Source = { title: string; url: string } | null;
type Origin = {
  jurisdiction: string;
  network_epoch?: string;
  contract?: string;
  tx: string;
};
export type RuleSet = {
  jurisdiction: string;
  name: string;
  checked: string;
  deployed: boolean;
  policy_hash?: string;
  entries: Record<
    string,
    { value: unknown; ref: string | null; note: string; source: Source }
  >;
};
export type Case = Origin & {
  case_id: string;
  authority: string;
  reference_hash: string;
  officer: string;
  subjects?: string[];
  status: string;
  opened_at: string;
};
export type Action = Origin & {
  id: string;
  kind: string;
  case_id: string | null;
  account: string | null;
  amount: string | null;
  balance: string | null;
  authority: string | null;
  officer?: string;
  ledger: number;
  at: string;
};
export type Notice = Origin & {
  id: string;
  action: string;
  case_id: string | null;
  account: string | null;
  occurred_at: string;
  detected_at?: string;
  deadline: string | null;
  to: string[];
  to_if_relevant?: string[];
  without_delay?: boolean;
  rule_ref: string | null;
  rule_note: string;
  rule_source: Source;
  policy_hash?: string;
  status: string;
  body: string;
  submission?: {
    submitted_at: string;
    channel: string;
    receipt: string;
  } | null;
};
export type Trade = Origin & {
  trade_id: string;
  seller: string;
  buyer: string;
  token?: string;
  amount: string;
  expiry: string;
  status: string;
  updated_at: string;
};
export type Reserve = Origin & {
  token: string;
  policy_hash: string;
  min_reserve_bps: number | null;
  issued_upper: string | null;
  amount: string | null;
  observed_at: string | null;
  max_age_secs: number | null;
  status: string;
};
export type Checkpoint = {
  contract: string;
  epoch: string;
  ledger: number;
  hash: string;
  policy_hash: string;
  wasm_hash: string;
  creation_tx: string;
  constructor_digest: string;
};
export type LedgerEvent = {
  topics?: unknown[];
  data?: { officer?: string; authority?: string };
  id: string;
  network_epoch?: string;
  contract: string;
  name: string;
  ledger: number;
  tx: string;
  at: string;
};
export type Feed = {
  mode: "live" | "replay" | "error";
  problem: string | null;
  network: "testnet";
  network_epoch?: string;
  generated_at: string | null;
  read_at: number;
  last_ledger: number | null;
  watcher?: {
    verified_deployments?: Checkpoint[];
    last_ok_at: string | null;
    last_error: unknown;
    scanned_to: number;
    tip: number;
    gaps: { from_ledger?: number; to_ledger?: number }[];
    complete?: boolean;
  };
  rule_sets: RuleSet[];
  cases: Case[];
  actions: Action[];
  notices: Notice[];
  trades: Trade[];
  reserves: Reserve[];
  events: LedgerEvent[];
};
export const actionNames: Record<string, string> = {
  frozen: "Wallet freeze",
  unfrozen: "Hold release",
  clawed_back: "Clawback",
  seized: "Escrow seizure",
  case_opened: "Case opened",
  case_closed: "Case closed",
  trade_opened: "Trade opened",
  trade_released: "P2P release",
  trade_refunded: "Trade refund",
};
export function label(value: string) {
  return (
    actionNames[value] ??
    value
      .replaceAll("_", " ")
      .replace(/([a-z])([A-Z])/g, "$1 $2")
      .replace(/^./, (c) => c.toUpperCase())
  );
}
export function time(value?: string | number | null, short = false) {
  if (!value || !Number.isFinite(new Date(value).getTime()))
    return "Unavailable";
  const date = new Date(value);
  const day = date.toLocaleDateString("en-GB", {
    day: "2-digit",
    month: "short",
    ...(short ? {} : { year: "numeric" }),
    timeZone: "UTC",
  });
  const clock = date.toISOString().slice(11, short ? 16 : 19);
  return day + " · " + clock + (short ? "" : " UTC");
}
export function quarter(at: string | number) {
  const d = new Date(at);
  return d.getUTCFullYear() + "-Q" + (1 + Math.floor(d.getUTCMonth() / 3));
}
export function inQuarter(at: string, q: string) {
  return !q || quarter(at) === q;
}
export function stage(n: Notice, now: number) {
  if (n.status === "rule_pending") return "Rule pending";
  if (n.status === "not_required") return "No filing";
  if (n.submission)
    return n.deadline &&
      Date.parse(n.submission.submitted_at) > Date.parse(n.deadline)
      ? "Filed late"
      : "Filed";
  if (!n.deadline) return "No deadline";
  const left = Date.parse(n.deadline) - now;
  if (left < 0) return "Overdue";
  if (left <= 2 * 3600000) return "Due in 2h";
  if (left <= 12 * 3600000) return "Due in 12h";
  return "Draft";
}
export function noticeKey(n: Notice) {
  return [n.network_epoch ?? "", n.contract ?? "", n.id].join("/");
}
export function sourceEvent(f: Feed, n: Notice) {
  return f.events.find(
    (e) =>
      e.id === n.id &&
      e.tx === n.tx &&
      (!n.contract || e.contract === n.contract) &&
      (!n.network_epoch || e.network_epoch === n.network_epoch),
  );
}
export function caseFor(f: Feed, n: Notice) {
  const contract = n.contract ?? sourceEvent(f, n)?.contract;
  return f.cases.find(
    (c) =>
      c.case_id === n.case_id &&
      c.jurisdiction === n.jurisdiction &&
      (!contract || c.contract === contract) &&
      (!n.network_epoch || c.network_epoch === n.network_epoch),
  );
}
export function receipt(network: string, tx?: string | null) {
  return network === "testnet" && tx && /^[0-9a-f]{64}$/i.test(tx)
    ? "https://stellar.expert/explorer/testnet/tx/" + tx
    : undefined;
}
export function scope(f: Feed) {
  if (f.problem) return f.problem;
  if (f.mode === "replay") return "Recorded testnet snapshot";
  return (
    "Watcher history through ledger " +
    (f.last_ledger?.toLocaleString("en-GB") ?? "unavailable")
  );
}
export function shortHash(v: string) {
  return v.length > 22 ? v.slice(0, 10) + "…" + v.slice(-8) : v;
}
export function selectNotices(
  f: Feed,
  q: string,
  kind: string,
  from = "",
  to = "",
) {
  return f.notices
    .filter(
      (n) =>
        inQuarter(n.occurred_at, q) &&
        (!kind || n.action === kind) &&
        (!from || n.occurred_at.slice(0, 10) >= from) &&
        (!to || n.occurred_at.slice(0, 10) <= to),
    )
    .sort(
      (a, b) =>
        Number(!!a.submission) - Number(!!b.submission) ||
        (a.deadline ? Date.parse(a.deadline) : Infinity) -
          (b.deadline ? Date.parse(b.deadline) : Infinity) ||
        a.occurred_at.localeCompare(b.occurred_at) ||
        noticeKey(a).localeCompare(noticeKey(b)),
    );
}
export const freezeScope =
  "Transfers and onboarding are restricted. Existing classic offers may maintain liabilities. Pre-existing claimable balances retain their claimant rights.";
export function noticeFields(f: Feed, n: Notice): [string, string][] {
  const c = caseFor(f, n),
    event = sourceEvent(f, n),
    filing = n.submission;
  return Object.entries({
    Action: label(n.action),
    Case: n.case_id ?? "Unavailable",
    Jurisdiction: n.jurisdiction,
    "Occurred (UTC)": time(n.occurred_at),
    "Due (UTC)": n.deadline ? time(n.deadline) : "No verified deadline",
    Status: stage(n, f.read_at),
    "Required recipients": n.to.join(", ") || "Unavailable",
    "Conditional recipients": n.to_if_relevant?.join(", ") || "None recorded",
    "Filed (UTC)": filing
      ? time(filing.submitted_at)
      : "No recorded submission",
    Channel: filing?.channel ?? "—",
    Receipt: filing?.receipt ?? "—",
    Account: n.account ?? "Unavailable",
    Authority: c ? label(c.authority) : "Unavailable",
    "Order commitment": c?.reference_hash ?? "Unavailable",
    Contract: n.contract ?? event?.contract ?? "Unavailable",
    Ledger: String(event?.ledger ?? "Unavailable"),
    Transaction: n.tx,
    Explorer: receipt(f.network, n.tx) ?? "Unavailable",
    "Freeze scope":
      n.action === "frozen" && n.policy_hash
        ? freezeScope
        : "Not specified in source",
    "Rule reference": n.rule_ref ?? "Pending verification",
    "Rule source": n.rule_source?.url ?? "Unavailable",
    "Policy SHA-256": n.policy_hash ?? "Unavailable in source",
    "Event ID": n.id,
    "Network epoch": n.network_epoch ?? "Unavailable in source",
  });
}
