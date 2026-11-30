// Drafts a regulator notice from a contract action and the jurisdiction's rule set.

export type Rule = { value: unknown; source: string; ref?: string; note: string };

export type RuleSet = {
  jurisdiction: string;
  name: string;
  checked: string;
  sources: Record<string, { title: string; url: string }>;
  case_authorities: Rule;
  freeze_notice: Rule;
  p2p_identity_check: Rule;
  min_reserve_bps: Rule;
};

export type Action = {
  id: string;
  jurisdiction: string;
  kind: string;
  case_id: string | null;
  account: string | null;
  amount: string | null;
  balance: string | null;
  authority: string | null;
  reference_hash: string | null;
  officer: string | null;
  trade_id?: string | null;
  remaining_holds?: number;
  ledger: number;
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
  without_delay: boolean;
  to: string[];
  to_if_relevant: string[];
  rule_ref: string | null;
  rule_note: string;
  rule_source: { title: string; url: string } | null;
  status: "draft" | "rule_pending";
  body: string;
  tx: string;
};

// Actions that get a notice. A neutral default, not a claim about any one jurisdiction.
export const NOTICE_ACTIONS = ["frozen", "clawed_back", "seized"];

// Stellar amounts are integers with 7 decimal places.
export const units = (v: string | null) => {
  if (v === null) return "unknown";
  const n = BigInt(v), neg = n < 0n, a = neg ? -n : n;
  const frac = (a % 10_000_000n).toString().padStart(7, "0").replace(/0+$/, "");
  return `${neg ? "-" : ""}${a / 10_000_000n}${frac ? `.${frac}` : ""}`;
};

type Recipients = { within_hours?: number; without_delay?: boolean; to: string[]; to_if_relevant?: string[]; ref?: string };
type NoticeRule = Recipients & { within_hours: number; by_authority?: Record<string, Recipients> };

export function draft(a: Action, rs: RuleSet): Notice | null {
  if (!NOTICE_ACTIONS.includes(a.kind)) return null;
  const rule = rs.freeze_notice;
  const base = rule.value as NoticeRule | null;
  // A per-authority entry replaces the default recipients; it keeps the default deadline unless it sets its own.
  const override = base && a.authority ? base.by_authority?.[a.authority] : undefined;
  const value: Recipients | null = base && (override ?? base);
  const ref = value?.ref ?? rule.ref ?? null;
  const hours = value?.within_hours ?? base?.within_hours;
  const detail =
    a.kind === "frozen" ? `, balance ${units(a.balance)}`
    : a.kind === "seized" ? `, escrow trade ${a.trade_id}, amount ${units(a.amount)}`
    : `, amount ${units(a.amount)}`;
  return {
    id: a.id,
    jurisdiction: a.jurisdiction,
    action: a.kind,
    case_id: a.case_id,
    account: a.account,
    occurred_at: a.at,
    deadline: !value
      ? null
      : value.without_delay
        ? a.at
        : new Date(Date.parse(a.at) + (hours ?? 0) * 3_600_000).toISOString(),
    without_delay: !!value?.without_delay,
    to: value ? value.to : [],
    to_if_relevant: value?.to_if_relevant ?? [],
    rule_ref: ref,
    rule_note: rule.note,
    rule_source: rs.sources[rule.source] ?? null,
    status: value ? "draft" : "rule_pending",
    body:
      `${a.kind} of ${a.account} under case ${a.case_id} (${a.authority}; ref hash ${a.reference_hash})` +
      `${detail} at ${a.at}, tx ${a.tx}. Rule: ${rs.name} ${ref ?? "(none)"}.`,
    tx: a.tx,
  };
}
