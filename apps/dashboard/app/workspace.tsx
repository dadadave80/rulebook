"use client";
import {
  useEffect,
  useState,
  useSyncExternalStore,
  type ReactNode,
} from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import {
  caseFor,
  freezeScope,
  inQuarter,
  label,
  noticeKey,
  quarter,
  receipt,
  scope,
  selectNotices,
  shortHash,
  sourceEvent,
  stage,
  time,
  type Feed,
  type Notice,
  type Reserve,
} from "../lib/records";
import type { DeploymentChoice } from "../lib/officer-types";
import Officer from "./officer";
import { WalletButton } from "./wallet";
const paths = {
  overview: "M3 3h7v7H3z M14 3h7v7h-7z M3 14h7v7H3z M14 14h7v7h-7z",
  queue: "M4 6h16M4 12h16M4 18h11",
  evidence: "M3 7h7l2 2h9v10H3z M3 7V5h7l2 2",
  report: "M6 3h8l4 4v14H6zM14 3v5h4M9 12h6M9 16h6",
  clock: "M12 3a9 9 0 1 0 .01 0 M12 6v6l4 2",
  export: "M12 3v12m-5-5 5 5 5-5M5 16v4h14v-4",
  action: "M4 19l4-1 11-11-3-3L5 15z",
  trade: "M3 8h17l-4-4M21 16H4l4 4",
  reserve: "M3 9l9-6 9 6zM5 20h14M7 10v7m5-7v7m5-7v7",
};
function Icon({ name }: { name: keyof typeof paths }) {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" className="ico">
      <path d={paths[name]} />
    </svg>
  );
}
function Brand() {
  return (
    <>
      <span aria-hidden="true" className="logo" />
      Rulebook
    </>
  );
}
function Tx({
  hash,
  children,
}: {
  hash?: string | null;
  children?: ReactNode;
}) {
  const url = receipt("testnet", hash);
  return url ? (
    <a href={url} target="_blank" rel="noreferrer">
      {children ?? "Transaction ↗"}
    </a>
  ) : (
    <span>Receipt unavailable</span>
  );
}
function Chip({ value }: { value: string }) {
  const tone =
    value === "Overdue" || value === "Filed late"
      ? "late"
      : value === "Filed"
        ? "filed"
        : value === "No filing" || value === "Rule pending"
          ? "neutral"
          : "";
  return <span className={"chip " + tone}>{value}</span>;
}
function Empty({ children }: { children: ReactNode }) {
  return <p className="empty">{children}</p>;
}
function ratio(r: Reserve) {
  if (
    r.amount == null ||
    r.issued_upper == null ||
    BigInt(r.issued_upper) <= 0n
  )
    return "Unavailable";
  const bps = (BigInt(r.amount) * 10000n) / BigInt(r.issued_upper);
  return bps / 100n + "." + (bps % 100n).toString().padStart(2, "0") + "%";
}
function row(key: string, val: ReactNode) {
  return (
    <div key={key}>
      <dt>{key}</dt>
      <dd>{val ?? "Unavailable"}</dd>
    </div>
  );
}
function Evidence({ f, n }: { f: Feed; n?: Notice }) {
  if (!n)
    return (
      <aside id="detail" className="paper-card">
        <div className="detail-head">
          <div className="micro">Selected notice</div>
        </div>
        <Empty>Choose a notice to inspect its evidence.</Empty>
      </aside>
    );
  const c = caseFor(f, n),
    event = sourceEvent(f, n),
    filing = n.submission;
  return (
    <aside className="paper-card" id="detail">
      <div className="detail-head">
        <div className="micro">Selected notice</div>
        <Chip value={stage(n, f.read_at)} />
      </div>
      <div className="detail-inner">
        <h2 className="detail-title">{label(n.action)}</h2>
        <p>
          Case {n.case_id ?? "unavailable"} · {n.jurisdiction}
        </p>
        <dl className="kv evidence">
          {row("Recipient", n.to.join(", ") || "Pending rule")}
          {!!n.to_if_relevant?.length &&
            row("If relevant", n.to_if_relevant.join(", "))}
          {row("Due", n.deadline ? time(n.deadline) : "No verified deadline")}
          {row("Authority", c ? label(c.authority) : "Unavailable")}
          {row("Ledger", event?.ledger.toLocaleString("en-GB"))}
          {row("Transaction", <Tx hash={n.tx}>{shortHash(n.tx)} ↗</Tx>)}
          {row(
            "Filing receipt",
            filing
              ? filing.receipt
              : n.status === "draft"
                ? "Awaiting submission"
                : "No recorded receipt",
          )}
          {filing &&
            row(
              "Submitted",
              time(filing.submitted_at) + " · " + filing.channel,
            )}
        </dl>
        <hr />
        <div className="detail-links">
          <a
            href={
              "/api/export?format=pdf&id=" + encodeURIComponent(noticeKey(n))
            }
          >
            Notice PDF ↓
          </a>
          {n.rule_source?.url && (
            <a href={n.rule_source.url} target="_blank" rel="noreferrer">
              Rule source ↗
            </a>
          )}
        </div>
        <details className="more">
          <summary>Full evidence record</summary>
          <dl className="kv evidence">
            {row("Occurred", time(n.occurred_at))}
            {row("Subject", n.account)}
            {row("Order commitment", c?.reference_hash)}
            {row("Policy digest", n.policy_hash ?? "Unavailable in archive")}
            {row("Rule reference", n.rule_ref)}
            {row("Event ID", n.id)}
          </dl>
          {n.action === "frozen" && n.policy_hash && <p>{freezeScope}</p>}
          <p>{n.body}</p>
        </details>
      </div>
    </aside>
  );
}
function History({
  f,
  q,
  from,
  to,
}: {
  f: Feed;
  q: string;
  from: string;
  to: string;
}) {
  const matches = (at: string) =>
    inQuarter(at, q) &&
    (!from || at.slice(0, 10) >= from) &&
    (!to || at.slice(0, 10) <= to);
  const lifecycle = f.events
    .filter((e) => e.name === "case_opened" || e.name === "case_closed")
    .map((e) => ({
      ...e,
      kind: e.name,
      case_id: String(e.topics?.[0] ?? "Unavailable"),
      officer: e.data?.officer,
      account: null,
      jurisdiction: f.cases.find((c) => c.contract === e.contract)?.jurisdiction,
    }));
  const actions = [...f.actions, ...lifecycle]
    .filter((a) => matches(a.at))
    .toSorted((a, b) => b.at.localeCompare(a.at));
  const trades = f.trades.filter((t) => matches(t.updated_at));
  return (
    <>
      <section id="cases" className="paper-card lower">
        <div className="section-title">
          <h2>Case log</h2>
          <span className="micro">{actions.length} events</span>
        </div>
        {!actions.length ? (
          <Empty>No case activity in this period.</Empty>
        ) : (
          <div className="scroll-table">
            <table>
              <thead>
                <tr>
                  <th>Action / case</th>
                  <th>Time UTC</th>
                  <th>Account / officer</th>
                  <th>Evidence</th>
                </tr>
              </thead>
              <tbody>
                {actions.map((a) => (
                  <tr key={[a.network_epoch, a.contract, a.id, a.tx].join("-")}>
                    <td>
                      <b>{label(a.kind)}</b>
                      <small>
                        {(a.case_id
                          ? "Case " + a.case_id
                          : "Account administration") +
                          (a.jurisdiction ? " · " + a.jurisdiction : "")}
                      </small>
                    </td>
                    <td>{time(a.at, true)}</td>
                    <td
                      className="mono"
                      title={a.account ?? a.officer ?? undefined}
                    >
                      {a.account
                        ? shortHash(a.account)
                        : a.officer
                          ? shortHash(a.officer)
                          : "—"}
                    </td>
                    <td>
                      <Tx hash={a.tx} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
      <section id="trades" className="paper-card lower">
        <div className="section-title">
          <h2>P2P settlements</h2>
          <span className="micro">{trades.length} trades</span>
        </div>
        {!trades.length ? (
          <Empty>No settlement records in this period.</Empty>
        ) : (
          <div className="scroll-table">
            <table>
              <thead>
                <tr>
                  <th>Trade / status</th>
                  <th>Last transition UTC</th>
                  <th>Amount, base units</th>
                  <th>Evidence</th>
                </tr>
              </thead>
              <tbody>
                {trades.map((t) => (
                  <tr
                    key={[t.network_epoch, t.contract, t.trade_id, t.tx].join(
                      "-",
                    )}
                  >
                    <td>
                      <b>{label(t.status)}</b>
                      <small>
                        Trade {t.trade_id} · {t.jurisdiction}
                      </small>
                    </td>
                    <td>{time(t.updated_at, true)}</td>
                    <td>{t.amount}</td>
                    <td>
                      <Tx hash={t.tx} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
      <section id="reserves" className="paper-card lower">
        <div className="section-title">
          <h2>Reserve coverage of cumulative issuance</h2>
          <span className="micro">Mock custodian · latest observation</span>
        </div>
        {!f.reserves.length ? (
          <Empty>No reserve attestation in this feed.</Empty>
        ) : (
          f.reserves.map((r) => (
            <dl
              key={[r.network_epoch, r.contract, r.token].join("-")}
              className="kv evidence"
            >
              {row(
                "Deployment",
                r.jurisdiction + " · " + shortHash(r.contract ?? ""),
              )}
              {row("Status", label(r.status))}
              {row("Coverage ratio", ratio(r))}
              {row(
                "Minimum",
                r.min_reserve_bps == null
                  ? "Rule pending"
                  : r.min_reserve_bps / 100 + "%",
              )}
              {row(
                "Observed",
                time(
                  r.observed_at && /^\d+$/.test(r.observed_at)
                    ? Number(r.observed_at) * 1000
                    : r.observed_at,
                ),
              )}
              {row("Reported reserve", r.amount)}
              {row("Cumulative issuance (base units)", r.issued_upper)}
              {row("Evidence", <Tx hash={r.tx} />)}
            </dl>
          ))
        )}
      </section>
    </>
  );
}
const onHash = (cb: () => void) => {
  addEventListener("hashchange", cb);
  return () => removeEventListener("hashchange", cb);
};
export default function Workspace({
  feed,
  deployments,
}: {
  feed: Feed;
  deployments: DeploymentChoice[];
}) {
  const router = useRouter(),
    [q, setQ] = useState(""),
    [kind, setKind] = useState(""),
    [from, setFrom] = useState(""),
    [to, setTo] = useState(""),
    [page, setPage] = useState(0),
    [selected, setSelected] = useState(""),
    [menu, setMenu] = useState(false);
  const [tick, setTick] = useState(0);
  const section = useSyncExternalStore(
    onHash,
    () => location.hash.slice(1) || "overview",
    () => "overview",
  );
  useEffect(() => {
    if (feed.mode !== "live") return;
    const timer = setInterval(() => {
      setTick(Date.now());
      router.refresh();
    }, 30000);
    return () => clearInterval(timer);
  }, [feed.mode, router]);
  const f =
    feed.mode === "live" && tick > feed.read_at
      ? { ...feed, read_at: tick }
      : feed;
  const filtered = selectNotices(f, q, kind, from, to),
    all = selectNotices(f, q, "", from, to),
    active = all.filter((n) => n.status === "draft" && !n.submission),
    next = active.find((n) => n.deadline),
    counts = Object.entries(
      active.reduce<Record<string, number>>(
        (res, n) => ({ ...res, [n.action]: (res[n.action] ?? 0) + 1 }),
        {},
      ),
    ).sort((a, b) => b[1] - a[1]);
  const selectedNotice =
      filtered.find((n) => noticeKey(n) === selected) ?? filtered[0],
    start = Math.min(page, Math.max(0, Math.ceil(filtered.length / 5) - 1)) * 5,
    visible = filtered.slice(start, start + 5);
  const actions = Array.from(new Set(all.map((n) => n.action))),
    quarters = [
      ...new Set([
        ...f.notices.map((n) => quarter(n.occurred_at)),
        ...f.actions.map((a) => quarter(a.at)),
        ...f.trades.map((t) => quarter(t.updated_at)),
        quarter(f.read_at),
      ]),
    ]
      .sort()
      .reverse();
  const reported = next?.deadline ? Date.parse(next.deadline) - f.read_at : 0,
    minutes = Math.floor(Math.abs(reported) / 60000),
    overdue = !!next && reported < 0,
    params = new URLSearchParams({ quarter: q, action: kind, from, to });
  const nav = (
    target: string,
    name: string,
    icon: keyof typeof paths,
  ) => (
    <a
      className={section === target ? "active" : ""}
      aria-current={section === target ? "location" : undefined}
      href={"#" + target}
      onClick={() => setMenu(false)}
    >
      <Icon name={icon} />
      {name}
    </a>
  );
  const navLinks = (
    <>
      {nav("overview", "Overview", "overview")}
      {nav("queue", "Notice queue", "queue")}
      {nav("cases", "Case log", "evidence")}
      {nav("trades", "P2P settlements", "trade")}
      {nav("reserves", "Reserve coverage", "reserve")}
      {nav("officer", "Officer actions", "action")}
      <Link href="/#contracts"><Icon name="trade" />Live contract console</Link>
    </>
  );
  const reset = () => {
    setPage(0);
    setSelected("");
  };
  const choose = (n: Notice) => {
    setSelected(noticeKey(n));
  };
  const jurisdictions = Array.from(
    new Set([
      ...all.map((n) => n.jurisdiction),
      ...f.cases.map((c) => c.jurisdiction),
    ]),
  )
    .map(
      (code) => f.rule_sets.find((r) => r.jurisdiction === code)?.name ?? code,
    )
    .join(" · ");
  return (
    <div className="shell" id="overview">
      <aside className="rail">
        <Link className="brand" href="/" aria-label="Rulebook home">
          <Brand />
        </Link>
        <div className="eyebrow">Workspace</div>
        <nav aria-label="Workspace">{navLinks}</nav>
        <hr />
        <div className="eyebrow">Reports</div>
        <a
          className={"export" + (section === "reports" ? " active" : "")}
          aria-current={section === "reports" ? "location" : undefined}
          href="#reports"
        >
          <Icon name="report" />
          Filing register
        </a>
        <div className="rail-bottom">
          <span className="avatar">{(q || quarter(f.read_at)).slice(-2)}</span>
          <div>
            <strong>{q || "All periods"}</strong>
            <br />
            Reporting period
          </div>
        </div>
      </aside>
      <div className="surface">
        <header className="top">
          <div className="crumb">
            Regulatory operations <span>/</span> <strong>Overview</strong>
          </div>
          <button
            className="brand compact-brand"
            aria-label="Toggle navigation"
            aria-expanded={menu}
            onClick={() => setMenu(!menu)}
          >
            <Brand />
            <span className="menu-glyph">⌄</span>
          </button>
          <div className="workspace-tools">
            <div className="aux">
              <span className="dot" />
              {f.mode === "replay"
                ? "Recorded testnet"
                : f.mode === "error"
                  ? "Feed disconnected"
                  : f.problem
                    ? "Testnet · degraded"
                    : "Live testnet"}
              {f.generated_at && <span className="workspace-date">· {f.generated_at.slice(0, 10)}</span>}
            </div>
            <WalletButton />
          </div>
        </header>
        {menu && (
          <nav className="mobile-nav" aria-label="Mobile workspace">
            {navLinks}
            {nav("reports", "Filing register", "report")}
          </nav>
        )}
        <main className="main">
          <div className="title-row">
            <div>
              <h1>Reporting overview</h1>
              <p>
                {jurisdictions && jurisdictions + " · "}
                {f.generated_at
                  ? (f.mode === "replay"
                      ? "Snapshot at "
                      : "Watcher updated ") + time(f.generated_at)
                  : "Watcher connection unavailable"}
              </p>
            </div>
            {selectedNotice && (
              <a
                className="control dark"
                href={
                  "/api/export?format=pdf&id=" +
                  encodeURIComponent(noticeKey(selectedNotice))
                }
              >
                <Icon name="export" />
                Export notice
              </a>
            )}
          </div>
          {f.problem && (
            <div role="alert" className="warning">
              <strong>{f.problem}</strong>
              <button onClick={() => router.refresh()}>Retry feed</button>
            </div>
          )}
          <div className="summary">
            <article className="plate">
              <div className="eyebrow">
                <Icon name="clock" />
                {overdue ? "Oldest overdue notice" : "Next filing deadline"}
              </div>
              {next ? (
                <>
                  <h2>
                    {Math.floor(minutes / 60)}
                    <small>h</small>
                    {minutes % 60}
                    <small>m</small>
                  </h2>
                  <p>
                    {overdue ? "Overdue since " : "Until "}
                    {time(next.deadline, true)} UTC · {next.to.join(", ")}
                  </p>
                  <div className="plate-foot">
                    <span>
                      {label(next.action)} · Case {next.case_id} · {next.jurisdiction}
                    </span>
                    <a
                      href="#detail"
                      onClick={() => {
                        setKind("");
                        choose(next);
                        setPage(0);
                      }}
                    >
                      View evidence ↗
                    </a>
                  </div>
                </>
              ) : (
                <>
                  <h2 className="quiet-title">
                    {f.mode === "error" ? "Unavailable" : "No deadline"}
                  </h2>
                  <p>
                    {f.mode === "error"
                      ? "Reconnect the watcher to check deadlines."
                      : "No outstanding notice with a verified due time in this period."}
                  </p>
                </>
              )}
            </article>
            <article className="paper-card summary-card">
              <h2 className="card-title">Notice composition</h2>
              <div className="total">
                <strong>{f.mode === "error" ? "—" : active.length}</strong>
                <span>awaiting filing</span>
              </div>
              <div className="bar" aria-hidden="true">
                {counts.map(([k, num]) => (
                  <i key={k} style={{ flex: num }} />
                ))}
              </div>
              <div className="legend">
                {counts.map(([k, num], i) => (
                  <div key={k}>
                    <i className={"sw " + ["one", "two", "three"][i % 3]} />
                    {label(k)}
                    <b>{num}</b>
                  </div>
                ))}
                {!counts.length && (
                  <span className="muted">
                    {f.mode === "error"
                      ? "Evidence unavailable"
                      : "No outstanding drafts"}
                  </span>
                )}
              </div>
            </article>
          </div>
          <div className="content">
            <section className="paper-card" id="queue">
              <div className="queue-head">
                <div className="section-title">
                  <h2>Notice queue</h2>
                  <div className="micro">Earliest deadline first</div>
                </div>
                <div className="tabset" role="group" aria-label="Filter notices">
                  {["", ...actions].map((a) => (
                    <button
                      key={a}
                      className={kind === a ? "on" : ""}
                      aria-pressed={kind === a}
                      onClick={() => {
                        setKind(a);
                        reset();
                      }}
                    >
                      {(
                        {
                          frozen: "Freezes",
                          unfrozen: "Releases",
                          clawed_back: "Clawbacks",
                          seized: "Seizures",
                        } as Record<string, string>
                      )[a] ?? (a ? label(a) : "All notices")}
                    </button>
                  ))}
                </div>
              </div>
              {visible.length ? (
                <table>
                  <thead>
                    <tr>
                      <th>Action / case</th>
                      <th>Deadline UTC</th>
                      <th>Status</th>
                    </tr>
                  </thead>
                  <tbody>
                    {visible.map((n) => (
                      <tr
                        key={noticeKey(n)}
                        className={n === selectedNotice ? "sel" : ""}
                      >
                        <td>
                          <button
                            aria-label={
                              label(n.action) +
                              " case " +
                              n.case_id +
                              " " +
                              n.jurisdiction +
                              " event " +
                              n.id
                            }
                            onClick={() => choose(n)}
                          >
                            {label(n.action)}
                          </button>
                          <small>
                            Case {n.case_id ?? "unavailable"} · {n.jurisdiction}
                          </small>
                        </td>
                        <td>
                          {n.deadline ? time(n.deadline, true) : "Unspecified"}
                        </td>
                        <td>
                          <Chip value={stage(n, f.read_at)} />
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              ) : (
                <Empty>
                  {f.mode === "error"
                    ? "Notice history unavailable."
                    : "No notices match this period and action."}
                </Empty>
              )}
              <div className="queue-footer">
                <span aria-live="polite">
                  {filtered.length
                    ? start +
                      1 +
                      "–" +
                      Math.min(start + 5, filtered.length) +
                      " of "
                    : ""}
                  {filtered.length} notices
                </span>
                <div className="paging">
                  <button
                    aria-label="Previous page"
                    disabled={!start}
                    onClick={() => setPage(Math.max(0, page - 1))}
                  >
                    ‹
                  </button>{" "}
                  <button
                    aria-label="Next page"
                    disabled={start + 5 >= filtered.length}
                    onClick={() => setPage(page + 1)}
                  >
                    ›
                  </button>
                </div>
              </div>
            </section>
            <Evidence f={f} n={selectedNotice} />
          </div>
          <div className="sample-foot">
            <span>
              {scope(f)}
              {f.mode === "replay" && f.last_ledger
                ? " · Ledger " + f.last_ledger.toLocaleString("en-GB")
                : ""}
            </span>
            <span>All times UTC</span>
          </div>
          <section className="paper-card lower" id="reports">
            <div className="section-title">
              <h2>Filing register</h2>
              <span className="micro">{filtered.length} notices</span>
            </div>
            <p className="card-intro">
              Filter by the date of the action. Exports include deadlines,
              filing times, receipts and evidence links.
            </p>
            <div className="form-grid filters">
              <label>
                Reporting period
                <select
                  value={q}
                  onChange={(e) => {
                    setQ(e.target.value);
                    reset();
                  }}
                >
                  <option value="">All periods</option>
                  {quarters.map((v) => (
                    <option value={v} key={v}>
                      {v}
                    </option>
                  ))}
                </select>
              </label>
              <label>
                From (UTC)
                <input
                  type="date"
                  value={from}
                  max={to || undefined}
                  onChange={(e) => {
                    setFrom(e.target.value);
                    reset();
                  }}
                />
              </label>
              <label>
                Through (UTC)
                <input
                  type="date"
                  value={to}
                  min={from || undefined}
                  onChange={(e) => {
                    setTo(e.target.value);
                    reset();
                  }}
                />
              </label>
              <label>
                Action
                <select
                  value={kind}
                  onChange={(e) => {
                    setKind(e.target.value);
                    reset();
                  }}
                >
                  <option value="">All notices</option>
                  {Array.from(new Set(f.notices.map((n) => n.action))).map(
                    (k) => (
                      <option value={k} key={k}>
                        {label(k)}
                      </option>
                    ),
                  )}
                </select>
              </label>
            </div>
            {filtered.length > 0 ? (
              <div className="actions">
                <a
                  className="control dark"
                  href={"/api/export?format=pdf&" + params}
                >
                  <Icon name="export" />
                  Register PDF
                </a>
                <a
                  className="control"
                  href={"/api/export?format=csv&" + params}
                >
                  Download CSV
                </a>
              </div>
            ) : (
              <Empty>
                {f.mode === "error"
                  ? "Export unavailable until the feed reconnects."
                  : "No reporting records match these filters."}
              </Empty>
            )}
          </section>
          <History f={f} q={q} from={from} to={to} />
          <Officer
            choices={deployments.filter(
              (d) =>
                f.watcher?.verified_deployments?.some(
                  (c) => c.contract === d.id && c.epoch === d.epoch,
                ) ?? d.epoch === f.network_epoch,
            )}
            enabled={f.mode === "live" && !f.problem}
          />
        </main>
      </div>
    </div>
  );
}
