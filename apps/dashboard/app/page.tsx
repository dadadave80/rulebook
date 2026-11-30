import { connection } from "next/server";
import { Suspense } from "react";
import { getFeed } from "@/lib/feed";
import type { Feed, Notice } from "@/lib/feed";

const short = (s: string | null) => (s && s.length > 14 ? `${s.slice(0, 7)}…${s.slice(-5)}` : s);
const when = (s: string) => new Date(s).toISOString().slice(0, 19).replace("T", " ") + " UTC";
const txLink = (hash: string) => `https://stellar.expert/explorer/testnet/tx/${hash}`;
const words = (s: string) =>
  s
    .replaceAll("_", " ")
    .replace(/([a-z])([A-Z])/g, "$1 $2")
    .replace(/^Fiu /, "NFIU ");
const stroopsPerUnit = BigInt(10_000_000);
function units(value: string | null) {
  if (value === null) return "unknown";
  const n = BigInt(value);
  const frac = (n % stroopsPerUnit).toString().padStart(7, "0").replace(/0+$/, "");
  return String(n / stroopsPerUnit) + (frac ? "." + frac : "");
}

function noticeStage(n: Notice, at: number) {
  if (n.stage === "submitted_late") return "Submitted late";
  if (n.stage === "submitted") return "Submitted";
  if (!n.deadline) return "Reporting rule pending";
  if (Date.parse(n.deadline) < at) return "Overdue";
  return "Draft";
}

function Records({ feed }: { feed: Feed }) {
  const at = feed.source === "snapshot" && feed.generated_at ? Date.parse(feed.generated_at) : feed.read_at;
  return (
    <>
      <p className="feed-status">
        <strong>
          {feed.source === "snapshot"
            ? "Recorded snapshot"
            : feed.source === "watcher"
              ? "Watcher feed"
              : "No feed available"}
        </strong>
        {feed.generated_at && (
          <>
            {" "}
            · Updated {when(feed.generated_at)} · Ledger {feed.last_ledger?.toLocaleString("en-US")}
          </>
        )}
        {feed.source === "snapshot" && <> · Notice status at capture</>}
      </p>
      {feed.watcher &&
        (feed.watcher.consecutive_failures > 0 ||
          feed.watcher.gaps.length > 0 ||
          feed.watcher.lag_ledgers > 0) && (
          <p className="alert">
            Watcher coverage · {feed.watcher.consecutive_failures} consecutive read failures ·{" "}
            {feed.watcher.gaps.length} gaps · {feed.watcher.lag_ledgers} ledgers behind the last observed tip
          </p>
        )}
      <nav aria-label="Desk sections">
        <a href="#notices">Notices</a>
        <a href="#cases">Case log</a>
        <a href="#trades">P2P trades</a>
        <a href="#rules">Rule sets</a>
      </nav>
      <section id="notices">
        <h2>
          Regulator notices <small>{feed.notices.length}</small>
        </h2>
        {feed.notices.length === 0 && <p>No draft notices yet.</p>}
        {feed.notices
          .slice()
          .reverse()
          .map((n) => {
            const stage = noticeStage(n, at);
            return (
              <details className="notice" key={n.id}>
                <summary>
                  <span>
                    {n.jurisdiction} · {words(n.action)} · Case {n.case_id}
                  </span>
                  <strong className={stage === "Overdue" || stage === "Submitted late" ? "warn" : ""}>
                    {stage}
                  </strong>
                </summary>
                <dl>
                  <dt>Account</dt>
                  <dd>{n.account}</dd>
                  <dt>Recipients</dt>
                  <dd>
                    {n.to.join(", ") || "Pending"}
                    {n.to_if_relevant?.length ? ` · ${n.to_if_relevant.join(", ")} where relevant` : ""}
                  </dd>
                  <dt>Deadline</dt>
                  <dd>
                    {n.without_delay ? "Without delay · " : ""}
                    {n.deadline ? when(n.deadline) : "Pending"}
                  </dd>
                </dl>
                <p>{n.rule_note}</p>
                <pre>{n.body}</pre>
                <a href={txLink(n.tx)}>Source transaction ↗</a>
                {n.rule_source && (
                  <>
                    {" "}
                    · <a href={n.rule_source.url}>Reporting rule {n.rule_ref} ↗</a>
                  </>
                )}
              </details>
            );
          })}
      </section>
      <section id="cases">
        <h2>
          Case log <small>{feed.cases.length}</small>
        </h2>
        {feed.cases.length === 0 && <p>No cases recorded.</p>}
        <ul>
          {feed.cases
            .slice()
            .reverse()
            .map((c) => (
              <li key={c.tx + c.case_id}>
                <span>
                  Case {c.case_id} · {words(c.authority)} · {c.status}
                </span>
                <a href={txLink(c.tx)}>Opened {when(c.opened_at)} ↗</a>
              </li>
            ))}
        </ul>
        <details>
          <summary>Account actions ({feed.actions.length})</summary>
          <ul>
            {feed.actions
              .slice()
              .reverse()
              .map((a) => (
                <li key={a.id} className={a.kind === "token_admin_set" ? "alert" : ""}>
                  <span>
                    {words(a.kind)} · {short(a.account)}
                    {a.case_id && ` · Case ${a.case_id}`}
                    {a.remaining_holds !== undefined && ` · Active holds remaining: ${a.remaining_holds}`}
                    {a.balance !== null && ` · Balance ${units(a.balance)}`}
                    {a.amount !== null && ` · Amount ${units(a.amount)}`}
                  </span>
                  <a href={txLink(a.tx)}>{when(a.at)} ↗</a>
                </li>
              ))}
          </ul>
        </details>
      </section>
      <section id="trades">
        <h2>
          P2P trades <small>{feed.trades.length}</small>
        </h2>
        {feed.trades.length === 0 && <p>No trades recorded.</p>}
        <ul>
          {feed.trades
            .slice()
            .reverse()
            .map((t) => (
              <li key={t.tx + t.trade_id}>
                <span>
                  Trade {t.trade_id} · {units(t.amount)} · {t.status}
                  <br />
                  <small>
                    {short(t.seller)} → {short(t.buyer)}
                  </small>
                </span>
                <a href={txLink(t.tx)}>Transaction ↗</a>
              </li>
            ))}
        </ul>
      </section>
      <section id="rules">
        <h2>Jurisdiction rules</h2>
        {feed.rule_sets.map((rs) => (
          <details key={rs.jurisdiction}>
            <summary>
              {rs.name} · {rs.deployed ? "Deployed on testnet" : "Pending operating rules"}
            </summary>
            <p>Sources checked {rs.checked}</p>
            {Object.entries(rs.entries).map(([k, e]) => (
              <div className="rule" key={k}>
                <h3>{words(k)}</h3>
                <p>
                  {e.value === null && "Pending. "}
                  {e.note}
                </p>
                {e.value !== null && <pre>{JSON.stringify(e.value, null, 2)}</pre>}
                {e.source && (
                  <a href={e.source.url}>
                    {e.source.title}
                    {e.ref && ` · ${e.ref}`} ↗
                  </a>
                )}
              </div>
            ))}
          </details>
        ))}
      </section>
    </>
  );
}
async function Live() {
  await connection();
  return <Records feed={await getFeed()} />;
}
export default function Page() {
  return (
    <main>
      <header>
        <strong>Rulebook</strong>
        <span>Stellar testnet</span>
      </header>
      <h1>Compliance desk</h1>
      <p className="intro">Review an issuer’s case actions, escrow trades and reporting deadlines.</p>
      <p className="replay">
        <a href="/replay.html">Replay the Nigeria case →</a>
      </p>
      <Suspense fallback={<p>Reading the feed…</p>}>
        <Live />
      </Suspense>
    </main>
  );
}
