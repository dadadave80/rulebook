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
  to: string[];
  rule_ref: string | null;
  rule_note: string;
  rule_source: { title: string; url: string } | null;
  status: "draft" | "rule_pending";
  body: string;
  tx: string;
};

// Actions that get a notice. A neutral default, not a claim about any one jurisdiction.
export const NOTICE_ACTIONS = ["frozen", "clawed_back"];

export function draft(a: Action, rs: RuleSet): Notice | null {
  if (!NOTICE_ACTIONS.includes(a.kind)) return null;
  const rule = rs.freeze_notice;
  const value = rule.value as { within_hours: number; to: string[] } | null;
  const ref = rule.ref ?? null;
  const detail = a.kind === "clawed_back" ? `, amount ${a.amount}` : `, balance ${a.balance}`;
  return {
    id: a.id,
    jurisdiction: a.jurisdiction,
    action: a.kind,
    case_id: a.case_id,
    account: a.account,
    occurred_at: a.at,
    deadline: value
      ? new Date(Date.parse(a.at) + value.within_hours * 3_600_000).toISOString()
      : null,
    to: value ? value.to : [],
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
