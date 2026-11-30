import { connection } from "next/server";
import { Suspense } from "react";
import { getFeed } from "@/lib/feed";
import type { Entry, Feed, Source } from "@/lib/feed";

const STROOPS = BigInt(10_000_000);
const units = (v: string | null) => {
  if (v === null) return "";
  const n = BigInt(v);
  const frac = (n % STROOPS).toString().padStart(7, "0").replace(/0+$/, "");
  return `${n / STROOPS}${frac ? `.${frac}` : ""}`;
};
const short = (s: string | null) => (s && s.length > 12 ? `${s.slice(0, 6)}…${s.slice(-4)}` : (s ?? ""));
const when = (iso: string) => new Date(iso).toISOString().replace("T", " ").slice(0, 16) + " UTC";
const txLink = (tx: string) => `https://stellar.expert/explorer/testnet/tx/${tx}`;

function SourceLink({ source, section }: { source: Source; section: string | null }) {
  if (!source) return null;
  return (
    <a className="underline" href={source.url} target="_blank" rel="noreferrer">
      {source.title}
      {section ? `, s. ${section}` : ""}
    </a>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="space-y-3">
      <h2 className="text-lg font-semibold">{title}</h2>
      {children}
    </section>
  );
}

function ruleValue(e: Entry) {
  if (e.value === null) return <span className="text-amber-600 dark:text-amber-400">Pending: {e.note}</span>;
  return <code className="text-sm">{JSON.stringify(e.value)}</code>;
}

function Dashboard({ feed }: { feed: Feed }) {
  return (
    <>
      <Section title="Rule sets">
        {feed.rule_sets.map((rs) => (
          <div key={rs.jurisdiction} className="rounded border border-neutral-300 p-4 dark:border-neutral-700">
            <p className="font-medium">
              {rs.name} ({rs.jurisdiction}) · checked {rs.checked} ·{" "}
              {rs.deployed ? "deployed on testnet" : "not deployable until values are published"}
            </p>
            <dl className="mt-2 space-y-2 text-sm">
              {Object.entries(rs.entries).map(([k, e]) => (
                <div key={k}>
                  <dt className="font-mono">{k}</dt>
                  <dd className="ml-4">
                    {ruleValue(e)} <SourceLink source={e.source} section={e.ref} />
                  </dd>
                </div>
              ))}
            </dl>
          </div>
        ))}
      </Section>

      <Section title="Regulator notices (drafts)">
        {feed.notices.length === 0 && <p className="text-sm">No notices yet.</p>}
        {feed.notices.map((n) => {
          // Checked at read time, since the feed's stage may be stale; a submitted notice clears it.
          const overdue = !n.stage?.startsWith("submitted") && n.deadline !== null && Date.parse(n.deadline) < feed.read_at;
          return (
            <div key={n.id} className="rounded border border-neutral-300 p-4 text-sm dark:border-neutral-700">
              <p className="font-medium">
                {n.jurisdiction} · {n.action} · case {n.case_id} · {short(n.account)}
              </p>
              {n.status === "rule_pending" ? (
                <p className="text-amber-600 dark:text-amber-400">No reporting rule published yet. {n.rule_note}</p>
              ) : (
                <>
                  <p>
                    To: {n.to.join(", ")}
                    {n.to_if_relevant?.length ? `; also ${n.to_if_relevant.join(", ")} where relevant` : ""}{" "}
                    {overdue && <span className="rounded bg-red-600 px-1.5 text-white">overdue</span>}
                  </p>
                  <p>Deadline: {n.without_delay ? "without delay" : n.deadline && when(n.deadline)}</p>
                  <p className="text-neutral-600 dark:text-neutral-400">{n.rule_note}</p>
                </>
              )}
              <p>
                <SourceLink source={n.rule_source} section={n.rule_ref} />
              </p>
              <pre className="mt-2 overflow-x-auto whitespace-pre-wrap break-all rounded bg-neutral-100 p-2 dark:bg-neutral-900">
                {n.body}
              </pre>
            </div>
          );
        })}
      </Section>

      <Section title="Case log">
        <ul className="space-y-1 text-sm">
          {feed.cases.map((c) => (
            <li key={`${c.jurisdiction}-${c.case_id}`}>
              Case {c.case_id} · {c.authority} · {c.status} · opened {when(c.opened_at)}
            </li>
          ))}
          {feed.actions.map((a) => (
            <li key={a.id} className={a.kind === "token_admin_set" ? "font-semibold text-red-600" : ""}>
              <a className="underline" href={txLink(a.tx)} target="_blank" rel="noreferrer">
                {when(a.at)}
              </a>{" "}
              · {a.kind} · {a.case_id ? `case ${a.case_id} · ` : ""}
              {short(a.account)}
              {a.kind === "frozen" && ` · balance ${units(a.balance)}`}
              {(a.kind === "clawed_back" || a.kind === "seized") && ` · amount ${units(a.amount)}`}
            </li>
          ))}
        </ul>
      </Section>

      <Section title="P2P trades">
        {feed.trades.length === 0 && <p className="text-sm">No trades yet.</p>}
        <ul className="space-y-1 text-sm">
          {feed.trades.map((t) => (
            <li key={`${t.jurisdiction}-${t.trade_id}`}>
              Trade {t.trade_id} · {units(t.amount)} · {short(t.seller)} → {short(t.buyer)} · {t.status} ·{" "}
              <a className="underline" href={txLink(t.tx)} target="_blank" rel="noreferrer">
                tx
              </a>
            </li>
          ))}
        </ul>
      </Section>

      <p className="text-xs text-neutral-500">
        {feed.generated_at ? `Feed generated ${when(feed.generated_at)}, ledger ${feed.last_ledger}.` : "No feed found."}{" "}
        Testnet only.
      </p>
    </>
  );
}

async function Live() {
  await connection();
  const feed = await getFeed();
  return <Dashboard feed={feed} />;
}

export default function Page() {
  return (
    <main className="mx-auto w-full min-w-0 max-w-5xl space-y-8 px-4 py-8 [overflow-wrap:anywhere]">
      <header>
        <h1 className="text-2xl font-bold">Rulebook</h1>
        <p className="text-sm text-neutral-600 dark:text-neutral-400">
          Compliance controls as Soroban contracts, one rule set per jurisdiction.
        </p>
      </header>
      <Suspense fallback={<p>Loading feed…</p>}>
        <Live />
      </Suspense>
    </main>
  );
}
