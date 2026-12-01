export type Source = { title: string; url: string; issuer?: string };
export type Citation = { source: string; ref: string; checked: string };
export type Rule = {
  value: unknown;
  source: string;
  ref?: string;
  checked?: string;
  note: string;
  citations?: Record<string, Citation>;
};
export type RuleSet = {
  schema_version?: number;
  policy_hash?: string;
  jurisdiction: string;
  name: string;
  checked: string;
  sources: Record<string, Source>;
  case_authorities: Rule;
  freeze_notice: Rule;
  unfreeze_notice?: Rule;
  clawback_notice?: Rule;
  p2p_identity_check: Rule;
  min_reserve_bps: Rule;
};

export type Action = {
  id: string;
  network_epoch?: string | null;
  contract?: string;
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
  hold_case_id?: string | null;
  remaining_holds?: number | null;
  ledger: number;
  at: string;
  tx: string;
};
export type Notice = ReturnType<typeof buildNotice>;
export type Submission = { submitted_at: string; channel: string; receipt: string };

export function units(value: string | null) {
  if (value === null) return "unknown";
  const n = BigInt(value),
    abs = n < 0n ? -n : n;
  const frac = (abs % 10_000_000n).toString().padStart(7, "0").replace(/0+$/, "");
  return (n < 0n ? "-" : "") + abs / 10_000_000n + (frac ? "." + frac : "");
}

type Timing = {
  within_hours?: number;
  without_delay?: boolean;
  to: string[];
  to_if_relevant?: string[];
  ref?: string;
};
type Terms = Timing & { by_authority?: Record<string, Timing> };

function buildNotice(a: Action, rs: RuleSet, rule: Rule) {
  const base = rule.value as Terms | null | false;
  const override = base && a.authority ? base.by_authority?.[a.authority] : undefined;
  const value = override || base;
  const withoutDelay = !!(
    value && (override?.within_hours ? false : (override?.without_delay ?? (base && base.without_delay)))
  );
  const hours = value && (override?.within_hours ?? (base && base.within_hours));
  const deadline = !value
    ? null
    : withoutDelay
      ? a.at
      : new Date(Date.parse(a.at) + Number(hours) * 3_600_000).toISOString();
  const citation = override
    ? (rule.citations?.["/by_authority/" + a.authority] ?? rule.citations?.["/by_authority"])
    : undefined;
  const ref = (override && override.ref) || citation?.ref || rule.ref || null;
  const status = base === null ? "rule_pending" : base === false ? "not_required" : "draft";
  const detail =
    a.kind === "frozen"
      ? ", balance " + units(a.balance)
      : a.kind === "unfrozen"
        ? a.hold_case_id
          ? ", hold case " + a.hold_case_id
          : ""
        : (a.kind === "seized" ? ", escrow trade " + a.trade_id : "") + ", amount " + units(a.amount);
  const label: Record<string, string> = {
    frozen: "Account freeze",
    unfrozen: "Hold release",
    clawed_back: "Clawback",
    seized: "Escrow seizure",
  };
  const filing =
    status === "rule_pending"
      ? "No verified filing rule is available."
      : status === "not_required"
        ? "No filing required under the cited rule."
        : "Draft for human review. Recipients are " +
          (value as Timing).to.join(", ") +
          ". Deadline " +
          deadline +
          ".";
  const body = [
    label[a.kind] + " under case " + a.case_id + " (" + a.authority + ").",
    "Account " + a.account + detail + ".",
    "Ledger close " + a.at + ". Transaction " + a.tx + ".",
    filing,
    rule.note,
  ].join(" ");
  return {
    id: a.id,
    network_epoch: a.network_epoch ?? null,
    contract: a.contract ?? null,
    jurisdiction: a.jurisdiction,
    action: a.kind,
    case_id: a.case_id,
    account: a.account,
    occurred_at: a.at,
    deadline,
    without_delay: withoutDelay,
    to: value ? value.to : [],
    to_if_relevant: value ? (value.to_if_relevant ?? []) : [],
    policy_hash: rs.policy_hash ?? null,
    rule_ref: ref,
    rule_note: rule.note,
    rule_source: rs.sources[citation?.source ?? rule.source] ?? null,
    body,
    status,
    tx: a.tx,
  };
}

export function draft(a: Action, rs: RuleSet): Notice | null {
  if (a.kind === "frozen") return buildNotice(a, rs, rs.freeze_notice);
  if (rs.schema_version === 2) {
    if (a.kind === "unfrozen") return buildNotice(a, rs, rs.unfreeze_notice!);
    if (a.kind === "clawed_back") return buildNotice(a, rs, rs.clawback_notice!);
  } else if (a.kind === "clawed_back" || a.kind === "seized") return buildNotice(a, rs, rs.freeze_notice);
  return null;
}

export function stage(n: Notice, submission: Submission | null, now: number) {
  if (n.status !== "draft") return n.status;
  if (submission)
    return Date.parse(submission.submitted_at) > Date.parse(n.deadline!) ? "submitted_late" : "submitted";
  const left = (Date.parse(n.deadline!) - now) / 3_600_000;
  return left < 0 ? "overdue" : left <= 2 ? "T-2h" : left <= 12 ? "T-12h" : "open";
}
