import { createContext, useContext, useLayoutEffect, useRef, useMemo, useState } from "react";
import type { ButtonHTMLAttributes, ReactNode } from "react";
import { explorer, noticeState, short, span } from "@/lib/chain";
import type { Feed, Notice } from "@/lib/feed";
import type { Stage } from "@/lib/stellar";
import { Icon } from "../mark";
import { Copy } from "../ui";
import { actionScope, awaitsReconciliation, FAILED_ON_CHAIN, latestForAction } from "./receipt-state";

const dayFormat = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });
const timeFormat = new Intl.DateTimeFormat("en-GB", { hour: "2-digit", minute: "2-digit", second: "2-digit", timeZone: "UTC", hourCycle: "h23" });
export function dayUTC(value: string | number) {
  const d = new Date(value);
  return Number.isFinite(d.valueOf()) ? dayFormat.format(d) : "Date unavailable";
}
export function timeUTC(value: string | number) {
  const d = new Date(value);
  return Number.isFinite(d.valueOf()) ? timeFormat.format(d) + "\u00a0UTC" : "Time unavailable";
}
export function fullUTC(value: string | number) {
  return dayUTC(value) + " · " + timeUTC(value);
}

function DeadlineTime({ iso }: { iso: string }) {
  const [hour, minute, second] = timeUTC(iso).replace(/\sUTC$/, "").split(":");
  return <time dateTime={iso}>{dayUTC(iso)} · <span className="measure">{hour}<span className="time-colon">:</span>{minute}<span className="time-colon">:</span>{second}&nbsp;UTC</span></time>;
}

export function SourceLink({ href, children }: { href: string; children: string }) {
  const split = children.lastIndexOf(" ") + 1;
  return <a className="workspace-citation" href={href} target="_blank" rel="noreferrer">
    {split > 0 && <span className="link-text">{children.slice(0, split)}</span>}<span className="link-end"><span className="link-text">{children.slice(split)}</span><Icon name="external" size={14} /></span>
  </a>;
}

export function Tx({ hash, label, prefix }: { hash?: string; label?: string; prefix?: string }) {
  if (!hash) return null;
  return <a className="tx-link" href={explorer.tx(hash)} title={hash} target="_blank" rel="noreferrer">
    {label ? <span className="link-end"><span className="link-text">{label}</span><Icon name="external" size={14} /></span> : <>{prefix ? <span className="link-text">{prefix}</span> : <span className="sr-only">Inspect transaction </span>}<span className="link-end"><code className="link-text">{short(hash, 6, 4)}</code><Icon name="external" size={14} /></span></>}
  </a>;
}

export function Addr({ id, me, subject }: { id: string | null | undefined; me?: string; subject?: boolean }) {
  if (!id) return <span>unknown account</span>;
  return <a className={id === me ? "addr-self" : "mono"} href={explorer.address(id)} target="_blank" rel="noreferrer" title={id}>
    {id === me ? subject ? "Your account" : "you" : short(id)}
  </a>;
}

export type Act = {
  id: number; origin: string; signer: string; server: boolean; what: string;
  stage: Stage | "server" | "done" | "void" | "failed" | "declined" | "status_unknown";
  checking?: boolean; allowNew?: boolean; lookupNote?: string;
  hash?: string; ledger?: number; error?: string; code?: number; refreshError?: boolean; policyRefusal?: boolean; detail?: ReactNode;
};
export const Operations = createContext<{
  acts: Act[]; signer: string; scope: (origin: string) => string;
  registerDraft: (signer: string, origin: string, clear: () => void) => () => void;
  check: (id: number) => Promise<boolean>;
  startNew: (id: number) => void;
} | null>(null);

export function useReceiptDraft(origin: string | null, clear: () => void) {
  const operations = useContext(Operations);
  const signer = operations?.signer, register = operations?.registerDraft;
  useLayoutEffect(() => {
    if (signer && origin && register) return register(signer, origin, clear);
  }, [signer, origin, register, clear]);
}

export function useSubmittedAction(origin: string) {
  const operations = useContext(Operations);
  return !!operations && awaitsReconciliation(latestForAction(operations.acts, operations.signer, origin, operations.scope));
}

export function SigningControl({ origin, ...props }: ButtonHTMLAttributes<HTMLButtonElement> & { origin: string }) {
  const operations = useContext(Operations);
  if (operations && awaitsReconciliation(latestForAction(operations.acts, operations.signer, origin, operations.scope))) return null;
  return <button {...props} data-sign-origin={actionScope(origin)} data-action-key={operations?.scope(origin)} />;
}

function newActionLabel(origin: string) {
  const kind = origin.includes(":") ? origin.slice(origin.lastIndexOf(":") + 1) : origin;
  const actions: Record<string, string> = {
    "ledger-case": "case", "escrow-open": "trade", "ledger-holder": "holder authorization",
    "ledger-fund": "funding request", "ledger-officer": "role request", "escrow-token": "token request",
    "escrow-trust": "trustline request", freeze: "freeze", clawback: "clawback", release: "release",
    close: "case closure", refund: "refund", seize: "seizure",
  };
  return "Start a new " + (actions[actionScope(kind)] ?? "action");
}
export const actLabel: Record<Act["stage"], string> = {
  server: "Demo service signing", simulating: "Checking the contract", signing: "Awaiting your signature in Freighter",
  submitting: "Submitting to Stellar Testnet", confirming: "Awaiting ledger confirmation", done: "Confirmed",
  void: "Refused in simulation", failed: "Failed", declined: "Signature declined", status_unknown: "Submitted · confirmation unknown",
};

function OperationReceipt({ act, local = false }: { act: Act; local?: boolean }) {
  const operations = useContext(Operations);
  const heading = useRef<HTMLElement>(null);
  const problem = act.stage === "failed" || act.stage === "declined";
  const unknown = act.stage === "status_unknown";
  const tone = problem ? "error" : act.stage === "void" ? "refused" : act.stage === "done" ? "done" : "pending";
  const ownsReceipt = operations?.signer === act.signer;
  const latest = operations && latestForAction(operations.acts, act.signer, act.origin, operations.scope);
  const needsDecision = ownsReceipt && latest?.id === act.id && awaitsReconciliation(act);
  function restoreFocus(toAction: boolean) {
    requestAnimationFrame(() => {
      if (document.activeElement !== document.body) return;
      const key = operations?.scope(act.origin) ?? actionScope(act.origin);
      const signing = document.querySelector<HTMLButtonElement>(`[data-action-key="${CSS.escape(key)}"]:not(:disabled)`);
      (toAction ? signing ?? heading.current : heading.current ?? signing)?.focus();
    });
  }
  return <div className="op-receipt" data-tone={tone} data-origin={act.origin} data-unknown={unknown || undefined}>
    <div className="op-verdict"><Icon name={act.stage === "void" ? "refused" : problem ? "alert" : act.stage === "done" ? "check" : "clock"} size={16} />
      <strong ref={heading} tabIndex={-1}>{act.stage === "failed" && act.error === FAILED_ON_CHAIN ? "Failed on chain" : actLabel[act.stage]}</strong>
    </div>
    <p>{act.what}</p>
    <small className="receipt-signer">{act.server ? <>Signer · Demo service · For <Addr id={act.signer} /></> : <>Signer · <Addr id={act.signer} /></>}</small>
    {act.error && !unknown && <p>{act.error}</p>}
    {act.refreshError && <p>Workspace data could not be refreshed after confirmation.</p>}
    {act.stage === "void" && <p>Never signed. {act.policyRefusal && <code>AuthorityNotPermitted · </code>}<code>Error(Contract, #{act.code})</code></p>}
    {act.detail && <p>{act.detail}</p>}
    {act.ledger != null && <small>Ledger {act.ledger.toLocaleString("en-US")}</small>}
    <Tx hash={act.hash} prefix={unknown ? "Inspect transaction" : undefined} />
    {unknown && ownsReceipt && act.hash && <div className="receipt-recovery">
      <button type="button" className={local && needsDecision ? "btn wide" : "btn secondary"} aria-disabled={!!act.checking} onClick={async () => {
        if (!act.checking && await operations.check(act.id)) restoreFocus(false);
      }}>{act.checking ? "Checking transaction status…" : "Check transaction status"}</button>
      {needsDecision && local && <button type="button" className="btn ghost" onClick={() => {
        operations.startNew(act.id); restoreFocus(true);
      }}>{newActionLabel(act.origin)}</button>}
      <span className="lookup-note">{act.lookupNote}</span>
    </div>}
  </div>;
}
export function LocalOperation({ origin, reserve = false }: { origin: string; reserve?: boolean }) {
  const operations = useContext(Operations);
  const act = operations && latestForAction(operations.acts, operations.signer, origin, operations.scope);
  if (!act && !reserve) return null;
  return <div className="local-operation" data-slot={origin}>{act && <OperationReceipt act={act} local />}</div>;
}
export function ActRow({ a }: { a: Act }) {
  return <li className="operation-row"><OperationReceipt act={a} /></li>;
}

export function NoticeRecipients({ notice }: { notice: Notice }) {
  const conditional = notice.to_if_relevant?.filter((recipient) => !notice.to.includes(recipient));
  if (!notice.to.length && !conditional?.length) return <>Recipients pending</>;
  return <>{notice.to.join(", ")}{conditional?.length ? <>{notice.to.length ? " · " : ""}{conditional.join(", ")} if relevant</> : null}</>;
}

export function NoticeTiming({ notice, at }: { notice: Notice; at: number }) {
  const invalid = !!notice.deadline && !Number.isFinite(Date.parse(notice.deadline));
  if (invalid) return <>{notice.without_delay && "Without delay · "}Deadline unavailable</>;
  const state = noticeState(notice, at);
  const showDue = !!notice.deadline || !notice.without_delay || notice.stage?.startsWith("submitted");
  return <>{notice.without_delay && "Without delay"}{notice.without_delay && showDue && " · "}{showDue && <span className="measure">{state.due}</span>}</>;
}

function ruleWindow(notice: Notice) {
  if (notice.status === "rule_pending" || notice.stage === "rule_pending" || !notice.deadline || !notice.occurred_at) return null;
  const from = Date.parse(notice.occurred_at);
  const to = Date.parse(notice.deadline);
  if (!Number.isFinite(from) || !Number.isFinite(to) || to <= from) return null;
  const hours = (to - from) / 3_600_000;
  const label = hours > 48 ? `${Number((hours / 24).toFixed(3))}d` : Number.isInteger(hours) ? hours + "h" : span(to - from);
  return { from, to, label };
}

function ClockScale({ notice, generated }: { notice: Notice; generated: string | null }) {
  const interval = ruleWindow(notice);
  if (!interval) return null;
  const { from, to, label } = interval;
  const feed = generated ? Date.parse(generated) : NaN;
  const point = (feed - from) / (to - from);
  const hasPoint = Number.isFinite(point) && point >= 0 && point <= 1;
  return <div className="clock-scale">
    <span className="sr-only">Ledger event {fullUTC(from)}. {hasPoint && <>Feed generated {fullUTC(feed)}. </>}Deadline {fullUTC(to)}.</span>
    <div className="clock-track" aria-hidden="true"><svg viewBox="0 0 240 14" preserveAspectRatio="none">
      <path d="M0 6.5H240" fill="none" stroke="currentColor" vectorEffect="non-scaling-stroke" />
      {Array.from({ length: 23 }, (_, i) => <path key={i} d={`M${(i + 1) * 10} 7v4`} stroke="currentColor" vectorEffect="non-scaling-stroke" />)}
    </svg>{hasPoint && <i data-position={Number((point * 100).toFixed(2))} style={{ left: (point * 100) + "%" }} />}</div>
    <div className="clock-labels" aria-hidden="true" data-near-edge={hasPoint && (point < .3 || point > .72) || undefined}><span>Ledger event</span>
      {hasPoint && <span className="scale-feed" style={{ left: `clamp(3.7em, ${point * 100}%, calc(100% - 3.7em))` }}>Feed generated</span>}
      <span className="measure">{label} deadline</span>
    </div>
  </div>;
}

function deadlineStamp(notice: Notice) {
  if (notice.status === "rule_pending" || notice.stage === "rule_pending" || !notice.deadline) return Infinity;
  const stamp = Date.parse(notice.deadline);
  return Number.isFinite(stamp) ? stamp : Infinity;
}

function unknownDeadline(notice: Notice) {
  if (notice.status === "rule_pending" || notice.stage === "rule_pending") return "Rule pending";
  if (!notice.deadline && notice.without_delay) return "Without delay";
  return "Deadline unavailable";
}

function ruleWindowText(notice: Notice) {
  if (notice.without_delay && notice.status !== "rule_pending" && notice.stage !== "rule_pending") {
    const eventTime = Date.parse(notice.occurred_at);
    return Number.isFinite(eventTime)
      ? `Without delay from the ledger event · ${fullUTC(eventTime)}`
      : "Without delay · Ledger event time unavailable";
  }
  const interval = ruleWindow(notice);
  if (interval) return `${interval.label} from the ledger event · ${fullUTC(interval.from)}`;
  return Number.isFinite(deadlineStamp(notice)) ? "Rule window unavailable" : unknownDeadline(notice);
}

function DraftReview({ notice }: { notice: Notice }) {
  return <details className="draft-review">
    <summary>Review draft<Icon name="chevron" size={14} /><span className="sr-only"> for {notice.action.replaceAll("_", " ")}{notice.case_id && ` under case ${notice.case_id}`}{notice.account && ` for account ${notice.account}`}</span></summary>
    <div className="draft-sheet">
      <div className="draft-sheet-head"><h4>Original watcher draft</h4><Copy value={notice.body} label="Copy original watcher draft" text="Copy draft" /></div>
      <textarea id={`draft-body-${notice.id}`} name={`draft-body-${notice.id}`} aria-label="Original watcher draft" className="input draft-text" readOnly rows={6} value={notice.body} />
      <dl className="draft-provenance"><div><dt>Source transaction</dt><dd>{notice.tx ? <Tx hash={notice.tx} /> : "Receipt unavailable"}</dd></div>
        <div><dt>Rule window</dt><dd>{ruleWindowText(notice)}</dd></div>
        {notice.rule_source || notice.rule_ref ? <div><dt>Legal source</dt><dd>{notice.rule_source ? <SourceLink href={notice.rule_source.url}>{notice.rule_ref || notice.rule_source.title}</SourceLink> : notice.rule_ref}</dd></div> : null}
      </dl>
    </div>
  </details>;
}

export function NoticeBand({ feed, me, stale }: { feed: Feed; me: string; stale: boolean }) {
  const [open, setOpen] = useState(false);
  const [all, setAll] = useState(false);
  const notices = useMemo(() => feed.notices.filter((n) => n.stage !== "submitted" && n.stage !== "submitted_late")
    .sort((a, b) => {
      const aDeadline = deadlineStamp(a), bDeadline = deadlineStamp(b);
      return aDeadline === bDeadline ? 0 : aDeadline - bDeadline;
    }), [feed.notices]);
  const next = notices[0];
  const overdue = notices.filter((n) => deadlineStamp(n) < feed.read_at).length;
  return <section className="notice-queue" aria-labelledby="notices-heading">
    <div className="notice-band">
      <div className="clock-head">
        <h2 id="notices-heading"><Icon name="clock" size={16} />Deployment notices</h2>
        {next && <button className="clock-toggle" type="button" aria-expanded={open} aria-controls="notice-list" aria-describedby="earliest-notice-timing" aria-label={`${open ? "Hide" : "Show"} ${notices.length} deployment notices`} onClick={() => setOpen(!open)}>
          <span>{notices.length}&nbsp;{notices.length === 1 ? "notice" : "notices"}</span><Icon name="chevron" size={16} />
        </button>}
      </div>
      {next ? <>
        <span className="sr-only" id="earliest-notice-timing">Earliest reporting deadline · {Number.isFinite(deadlineStamp(next)) ? <NoticeTiming notice={next} at={feed.read_at} /> : unknownDeadline(next)}</span>
        <div className="clock-record"><div className="clock-due"><span>Earliest reporting deadline</span>
          <strong>{Number.isFinite(deadlineStamp(next)) ? <DeadlineTime iso={next.deadline!} /> : unknownDeadline(next)}</strong></div>
          <div className="clock-case"><div>{next.case_id && <b>Case {next.case_id}</b>}{next.status === "draft" && <span className="clock-draft"><Icon name="source" size={14} />Draft prepared</span>}</div><span><NoticeRecipients notice={next} /></span>{next.without_delay && next.deadline && <span>Without delay</span>}</div>
        </div>
        <ClockScale notice={next} generated={feed.generated_at} />
        {overdue > 0 && <div className="queue-late"><b className="record-status status-overdue"><Icon name="clock" size={14} />{overdue} overdue</b>{stale && <span>No submission recorded in this feed.</span>}</div>}
      </> : <p className="clock-empty">{feed.source === "empty" ? "Notice feed unavailable" : "No notices open"}</p>}
    </div>
    <div className="notice-list" id="notice-list" hidden={!open || !next}>
      {notices.length > 5 && <div className="queue-tools"><p className="hint">Showing <span className="measure">{all ? notices.length : 5} of {notices.length}</span>, earliest first.</p>
        <button type="button" className="btn secondary" aria-expanded={all} aria-controls="notice-items" onClick={() => setAll(!all)}>{all ? "Show earliest five" : `Show all ${notices.length}`}</button></div>}
      <div id="notice-items">{(all ? notices : notices.slice(0, 5)).map((n) => {
        const deadline = deadlineStamp(n), hasDeadline = Number.isFinite(deadline);
        const delta = deadline - feed.read_at;
        const action = n.action.replaceAll("_", " ");
        return <article key={n.id} className="notice-item">
          <div className="notice-identity"><h3>{action.charAt(0).toUpperCase() + action.slice(1)}{n.case_id && <> · Case {n.case_id}</>}</h3>
            {n.account && <p className="notice-account">Account <Addr id={n.account} me={me} /></p>}
            <p>{(n.to.length > 0 || !!n.to_if_relevant?.length) && "To "}<NoticeRecipients notice={n} /></p>
          </div>
          <div className="notice-time"><b className={delta < 0 ? "record-status status-overdue" : undefined}>{hasDeadline ? delta < 0 ? `${span(delta)} overdue` : `Due in ${span(delta)}` : unknownDeadline(n)}</b>
            {hasDeadline && <DeadlineTime iso={n.deadline!} />}
            {hasDeadline && n.without_delay && <span>Without delay</span>}
            {n.status === "draft" && <span>Draft prepared</span>}
          </div>
          <DraftReview notice={n} />
        </article>;
      })}</div>
    </div>
  </section>;
}
