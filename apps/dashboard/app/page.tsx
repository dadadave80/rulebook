import Link from "next/link";
import { connection } from "next/server";
import { Suspense, type ReactNode } from "react";
import { getFeed } from "@/lib/feed";
import type { Feed } from "@/lib/feed";
import { authorityName, explorer, short } from "@/lib/chain";
import { Checker } from "./check";
import type { CheckSet } from "./check";
import { CaseRecord, Status } from "./record";
import { Mark, Icon } from "./mark";
import { SectionsMenu } from "./ui";

import recordedHolds from "./recorded-holds.json";
import { RecordedExhibit } from "./exhibit";

type AccountHold = { case_id: string; authority: string; live: boolean; id: string };

// Prefer the account with the most active holds, then the most recorded cases.
function accountActivity(feed: Feed) {
  const auth = new Map(feed.cases.map((c) => [c.case_id, c.authority]));
  const byAccount = new Map<string, Map<string, AccountHold>>();
  for (const a of [...feed.actions].sort((x, y) => (x.id < y.id ? -1 : 1))) {
    if (!a.account || !a.case_id || !["frozen", "hold_released", "unfrozen"].includes(a.kind)) continue;
    const m = byAccount.get(a.account) ?? new Map<string, AccountHold>();
    byAccount.set(a.account, m);
    m.set(a.case_id, { case_id: a.case_id, authority: a.authority ?? auth.get(a.case_id) ?? "", live: a.kind === "frozen", id: a.id });
  }
  let best: { account: string; holds: AccountHold[]; live: number; score: string } | null = null;
  for (const [account, m] of byAccount) {
    const holds = [...m.values()];
    const live = holds.filter((s) => s.live).length;
    const score = `${String(live).padStart(3, "0")}${String(holds.length).padStart(3, "0")}${holds.map((s) => s.id).sort().at(-1)}`;
    if (!best || score > best.score) best = { account, holds, live, score };
  }
  if (!best) return null;
  best.holds.sort((x, y) => Number(y.live) - Number(x.live) || (x.id < y.id ? 1 : -1));
  return { ...best, holds: best.holds.slice(0, 3) };
}

function checkSets(feed: Feed): CheckSet[] {
  return feed.rule_sets.map((r) => {
    const e = r.entries.case_authorities;
    const v = e?.value as { freeze?: string[]; clawback?: string[] } | null;
    return {
      id: r.jurisdiction,
      name: r.name,
      deployed: r.deployed,
      checked: r.checked,
      freeze: v?.freeze ?? null,
      clawback: v?.clawback ?? null,
      url: e?.source?.url ?? null,
      source: e?.source?.title ?? null,
      section: e?.ref ?? null,
    };
  });
}

const sections = [["#check", "Authority check"], ["#case", "How a case runs"], ["#rules", "Rule sets"], ["#chain", "Contracts"]];

function Strip() {
  const links = sections.map(([url, label]) => <a key={url} href={url}>{label}</a>);
  return <header className="landing-head"><nav className="wrap" aria-label="Main">
    <a href="#content" className="skip-link">Skip to content</a>
    <Link href="/" className="mark"><Mark/>Rulebook</Link>
    <div className="landing-links">{links}</div>
    <SectionsMenu>{links}</SectionsMenu>
    <Link href="/app" className="btn ink">Open the app <Icon name="arrow" size={16}/></Link>
  </nav></header>;
}

function WorkspacePreview({ feed }: { feed: Feed }) {
  const activity = accountActivity(feed);
  const stale = feed.source !== "empty" && (!feed.generated_at || feed.read_at - Date.parse(feed.generated_at) > 120_000);
  const cf = feed.deployments[0]?.contracts.case_freeze;
  const byId = new Map(feed.actions.map((a) => [a.id, a]));
  return <section className="workspace-preview" aria-label="Issuer workspace preview">
    <div className="preview-heading"><h2>Account activity</h2>{activity && <a className="mono" href={explorer.address(activity.account)} title={activity.account}>{short(activity.account)} <Icon name="external" size={14}/></a>}</div>
    <div className="preview-rows">
      {activity?.holds.map((s) => {
        const event = byId.get(s.id);
        return <CaseRecord key={s.case_id}
          state={<Status tone={s.live ? "frozen" : "released"}>{s.live ? "Hold in force" : "Hold released"}</Status>}
          title={<>Case <span className="num">{s.case_id}</span></>} authority={authorityName(s.authority)}
          source={<><span>Ledger event</span>{event?.tx && <a className="mono" href={explorer.tx(event.tx)} title={event.tx}><span className="tx-token">tx {short(event.tx, 6, 4)}</span><Icon name="external" size={12}/></a>}</>}
        />;
      })}
      {!activity && <p className="empty">No account activity in the available feed.</p>}
    </div>
    {activity && <p className="preview-summary"><Icon name={activity.live ? "hold" : "check"} size={15}/>{activity.live === 0 ? "All recorded holds released." : `${activity.live}\u00a0${activity.live === 1 ? "hold" : "holds"} in force.`}</p>}
    <div className="preview-meta"><span>{feed.source === "snapshot" ? "Saved snapshot" : feed.source === "empty" ? "No watcher feed" : "Watcher feed"}{feed.generated_at && <> · Generated <time dateTime={feed.generated_at}>{feed.generated_at.slice(0,10)} {feed.generated_at.slice(11,19)} UTC</time></>}{stale && <> · Feed stale</>}{feed.last_ledger ? <> · Ledger <span className="num">{feed.last_ledger.toLocaleString("en-US")}</span></> : null}</span>
      {cf && <a href={explorer.address(cf)}>Inspect <code>case_freeze</code> <Icon name="external" size={12}/></a>}
    </div>
  </section>;
}

function Hero() {
  return <section className="landing-hero" aria-labelledby="hero-title"><div className="wrap hero-grid">
    <div className="hero-copy">
      <h1 id="hero-title"><span>Tie asset freezes</span>{" "}<span>to <span className="claim-end">case authority.</span></span></h1>
      <p>Check whether an authority permits a clawback or escrow seizure, then trace the reporting deadline to its ledger event.</p>
      <div className="hero-actions"><Link href="/app" className="btn">Open the testnet app <Icon name="arrow"/></Link><span className="hero-wallet"><Icon name="wallet" size={15}/> Freighter on Stellar Testnet</span></div>
    </div>
    <RecordedExhibit/>
  </div></section>;
}

function Governance() {
  return <section className="governance wrap" aria-labelledby="issuer-controls">
    <h2 id="issuer-controls">Issuer controls</h2>
    <dl>
      <div><dt>Authority on file</dt><dd>Each rule set names its legal sources and when they were checked. Case-bound freezes, clawbacks and seizures name their authority.</dd></div>
      <div><dt>2-of-3 administration</dt><dd>The multisig admin allowlists officers and can transfer the asset-admin role. Two issuer signers complete the full revoke. They can also change trustline flags outside Rulebook, where the watcher cannot attribute their actions.</dd></div>
      <div><dt>Ledger-based reporting</dt><dd>Each confirmed action under a case is recorded with its case ID on the testnet ledger. The watcher calculates notice deadlines from the ledger timestamp.</dd></div>
    </dl>
  </section>;
}

const holdSteps = [
  ["Court-order hold opens", "The case and its Rulebook hold take effect in one transaction."],
  ["A second hold opens", "A regulatory directive places a separate hold on the same account."],
  ["Court-order hold released", "The regulatory hold remains in force after the first release."],
  ["Final hold released", "The contract restores prior authorization where it applied. The officer closed each case after releasing its own holds."],
];

const start = Date.parse(recordedHolds[0].at);
const elapsed = recordedHolds.map(event => (Date.parse(event.at) - start) / 1000);

const totalSeconds = elapsed[elapsed.length - 1];
const position = (seconds: number) => `${100 * seconds / totalSeconds}%`;
const intervals = recordedHolds.filter(event => event.kind === "frozen").map(open => {
  const opened = recordedHolds.indexOf(open);
  const released = recordedHolds.findIndex(event => event.case_id === open.case_id && event.kind !== "frozen");
  return { open, opened, released };
});
const overlapStart = Math.max(...intervals.map(i => elapsed[i.opened]));
const overlapEnd = Math.min(...intervals.map(i => elapsed[i.released]));

function HoldPlot({ step }: { step?: number }) {
  const overview = step === undefined;
  const until = overview ? totalSeconds : elapsed[step];
  return <svg className={overview ? "hold-axis" : "step-axis"} width="100%" height={overview ? 110 : 52} aria-hidden="true">
    {until > overlapStart && <rect className="hold-overlap" x={position(overlapStart)} y="20"
      width={position(Math.min(until, overlapEnd) - overlapStart)} height="28"/>}
    {elapsed.map((seconds, index) => {
      if (!overview && index !== step) return null;
      const x = position(seconds);
      const anchor = index === 0 ? "start" : index === elapsed.length - 1 ? "end" : "middle";
      return <g key={seconds}>
        <text x={x} y="13" textAnchor={anchor}>+{seconds}s</text>
        <line className="time-guide" x1={x} x2={x} y1="16" y2="49"/>
        {overview && <g className="caption-leader">
          <line x1={x} y1="49" x2={`${100 * index / elapsed.length}%`} y2="99"/>
          <line x1={`${100 * index / elapsed.length}%`} x2={`${100 * index / elapsed.length}%`} y1="99" y2="109"/>
        </g>}
      </g>;
    })}
    {intervals.map(({open, opened, released}, lane) => {
      const y = 26 + lane * 16;
      const x1 = position(elapsed[opened]);
      const x2 = position(Math.min(until, elapsed[released]));
      return <g key={open.tx} className={lane ? "hold-track regulatory" : "hold-track"}>
        {!overview && <line className="track-base" x1="0" x2="100%" y1={y} y2={y}/>}
        {until >= elapsed[opened] && <>
          <line x1={x1} x2={x2} y1={y} y2={y} strokeDasharray={lane ? "5 3" : undefined}/>
          <circle cx={x1} cy={y} r="4"/>
          {until >= elapsed[released] && <line x1={x2} x2={x2} y1={y-5} y2={y+5}/>}
        </>}
      </g>;
    })}
  </svg>;
}

function HoldTimeline() {
  return <div className="hold-history">
    <div className="hold-legend">{intervals.map(({open, opened, released}) =>
      <span className="hold-key" key={open.tx}><span>{authorityName(open.authority)}</span> <span className="hold-key-record">Case {open.case_id} · {elapsed[released] - elapsed[opened]}s</span></span>
    )}<span className="overlap-key">Both holds in force · +{overlapStart}s to +{overlapEnd}s</span></div>
    <div className="hold-chart">
      <HoldPlot/>
      <ol className="steps">
        {recordedHolds.map((event, index) => <li key={event.tx}>
          <span className="step-instant">+{elapsed[index]}s</span>
          <h3>{holdSteps[index][0]}</h3>
          <HoldPlot step={index}/>
          <p>{holdSteps[index][1]}</p>
          <code>{event.kind === "frozen" ? "open_case_and_freeze" : "unfreeze"}</code>
          <div className="step-receipt"><time dateTime={event.at}>{event.at.slice(11,19)} UTC</time>
            <a href={explorer.tx(event.tx)} className="evidence-link"><span>Ledger {event.ledger.toLocaleString("en-US")}</span><Icon name="external"/></a></div>
        </li>)}
      </ol>
    </div>
  </div>;
}

const TRADE_STATES: [string, string, ReactNode][] = [
  ["Open", "Seller", "Amount above zero, expiry within 7\u00a0days"],
  ["Released", "Attester signs, anyone submits", <>Signature over <code>release_message</code>, seller authorized to hold RBK, before expiry</>],
  ["Refunded", "Anyone, after expiry", "Pays the stored seller only"],
  ["Seized", "Officer, under a case", "Case authority permits clawback; burns this trade only"],
];

function RuleSets({ feed }: { feed: Feed }) {
  const deployed = feed.rule_sets.find((r) => r.deployed);
  return (
    <section id="rules" tabIndex={-1} className="band wrap">
      <div className="split">
        <div className="lede">
          <h2 className="h2">Countries are data, not code.</h2>
          <p>
            Each jurisdiction supplies the authorities for each action, the notice recipients and deadlines, and the identity checks for escrow release. Each entry cites its legal source. Where a rule isn&rsquo;t published yet, the rule set says
            pending and the app shows it.
          </p>
          {deployed && (
            <details className="rule-data"><summary>Inspect rule-set JSON <Icon name="chevron" size={16}/></summary><pre className="code">{`"case_authorities": ${JSON.stringify(deployed.entries.case_authorities?.value, null, 2)}`}</pre></details>
          )}
        </div>
        <div className="work sets">
          {feed.rule_sets.map((r) => {
            const auth = r.entries.case_authorities?.value as { freeze?: string[]; clawback?: string[] } | null;
            const notice = r.entries.freeze_notice?.value as { within_hours?: number } | null;
            return (
              <div className="set" key={r.jurisdiction}>
                <span className="cond">
                  {r.name} <span className="mono" style={{ fontWeight: 400, fontSize: 13 }}>{r.jurisdiction}</span>
                </span>
                <span className={`pill${r.deployed ? " live" : ""}`}>{r.deployed ? "Deployed on testnet" : "Pending operating rules"}</span>
                <p>
                  {auth
                    ? `${auth.freeze?.length ?? 0}\u00a0authorities may freeze, ${auth.clawback?.length ?? 0} may claw back.`
                    : `Sources checked ${r.checked}. Authorities stay pending until the regulator publishes them.`}
                  {notice?.within_hours ? ` Freeze notices are due within ${notice.within_hours}\u00a0hours.` : ""}
                </p>
                {auth && <small className="muted">Sources checked {r.checked}</small>}
              </div>
            );
          })}
          <div className="set">
            <span className="cond" style={{ color: "var(--muted)" }}>Your jurisdiction</span>
            <p>Jurisdictions that fit the four supported authority types can deploy the same contracts with a sourced rule set.</p>
          </div>
        </div>
      </div>
    </section>
  );
}

function Contracts({ feed }: { feed: Feed }) {
  const d = feed.deployments[0];
  if (!d) return null;
  const rows: [string, string, string | undefined][] = [
    ["case_freeze", "Cases, holds, clawback and seizure. Holds the token's admin role.", d.contracts.case_freeze],
    ["p2p_escrow", "Trades with attested release, refund and seizure.", d.contracts.p2p_escrow],
    [`${d.asset.split(":")[0]} token`, "Stellar asset contract. Holders need authorization.", d.token],
    ["admin", "2-of-3 multisig account. Allowlists officers.", d.admin],
  ];
  return (
    <section id="chain" tabIndex={-1} className="band sunk">
      <div className="wrap deployment-split">
        <div className="lede"><h2 className="h2">Inspect the testnet deployment.</h2><p>Expand an address to read the full identifier and inspect the deployed contract or multisig account.</p></div>
        <div className="scroll-x">
          <table className="table">
            <thead>
              <tr><th>Deployment item</th><th>Role</th><th>Address</th></tr>
            </thead>
            <tbody>
              {rows.filter(([, , id]) => id).map(([name, role, id]) => (
                <tr key={name}>
                  <td data-label="Deployment item">{name.includes("_") ? <code>{name}</code> : name}</td>
                  <td className="d" data-label="Role">{role}</td>
                  <td data-label="Address"><details className="address-inspect"><summary><code>{short(id!)}</code> <Icon name="chevron" size={14}/></summary><a href={explorer.address(id!)}><code>{id}</code> <Icon name="external" size={14}/></a></details></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </section>
  );
}

async function Live() {
  await connection();
  let feed: Feed;
  try {
    feed = await getFeed();
  } catch {
    return <section id="check" className="wrap band section-stack" aria-labelledby="read-issue">
      <h2 className="h2" id="read-issue">Rule data unavailable</h2>
      <p>The watcher feed could not be read. The recorded case above remains available.</p>
      <form action="/" method="get"><button className="btn secondary" type="submit">Reload the feed <Icon name="arrow" size={16}/></button></form>
    </section>;
  }

  return (
    <>

        <section id="check" tabIndex={-1} className="band sunk" aria-labelledby="check-title">
          <div className="wrap">
            <Checker sets={checkSets(feed)} />
          </div>
        </section>
        <Body feed={feed} />
        <RuleSets feed={feed} />
        <Contracts feed={feed} />

    </>
  );
}

function Body({ feed }: { feed: Feed }) {
  return (
    <>
      <section id="case" tabIndex={-1} className="band wrap section-stack">
        <div className="split" style={{ alignItems: "end" }}>
          <div className="lede"><h2 className="h2">Two orders can hold one account.</h2></div>
          <p className="work case-intro">
            On 30 November 2026, two cases placed holds on the same account. Releasing one case leaves the other case’s hold in force. The watcher drafts notices from reportable ledger events.
          </p>
        </div>
        <HoldTimeline/>
        <p className="separate-case">After these holds were released, a separate FIU case tested the limit on clawback. <a className="evidence-link" href="/replay.html#burn"><span>Inspect the refused clawback</span><Icon name="arrow" size={14}/></a></p>
        <details className="feed-disclosure"><summary>Inspect recorded account activity <Icon name="chevron" size={16}/></summary><WorkspacePreview feed={feed}/></details>
      </section>
      <section className="band inset">
        <div className="wrap split">
          <div className="lede">
            <h2 className="h2">A case can reach a single trade.</h2>
            <p>
              A seller locks tokens in <code>p2p_escrow</code>. Release needs an attester&rsquo;s signature over the trade, buyer and expiry, given after the demo simulates the rule set&rsquo;s identity checks. A case can seize one trade and leave every other trade whole.
            </p>
          </div>
          <div className="work scroll-x">
            <table className="table">
              <thead>
                <tr><th>State</th><th>Who signs</th><th>What the contract checks</th></tr>
              </thead>
              <tbody>
                {TRADE_STATES.map(([state, who, what]) => (
                  <tr key={state}>
                    <td className="state-word" data-label="State">{state}</td>
                    <td data-label="Who signs">{who}</td>
                    <td className="d" data-label="Contract check">{what}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </section>
    </>
  );
}

function Honest() {
  return (
    <div className="wrap honest-wrap">
      <section className="honest" aria-label="What works and what isn't built">
        <div>
          <h2 className="cond">Available on testnet</h2>
          <ul>
            <li>Officer actions from your own wallet: open, freeze, release, claw back, seize, close</li>
            <li>Holder onboarding: trustline, authorization, test RBK</li>
            <li>Escrow trades: open, attested release, refund after expiry</li>
            <li>Drafts notices for reportable events and applies the configured deadline</li>
          </ul>
        </div>
        <div>
          <h2 className="cond">Not built</h2>
          <ul>
            <li>Filing with regulators. Notices are drafts an officer files.</li>
            <li>Real identity checks. The demo attester mocks them.</li>
            <li>Production key custody, audits and mainnet.</li>
            <li>The demo grants your wallet the officer role, standing in for the issuer&rsquo;s admin.</li>
          </ul>
        </div>
      </section>
      <div className="closing-row">
        <p>The watcher stores drafts locally. Filing, regulator acknowledgment and production retention require an operator workflow.</p>
        <div className="closing-actions">
          <Link href="/app" className="btn">Open the testnet workspace <Icon name="arrow" size={16}/></Link>
          <a href="/replay.html" className="evidence-link"><span>Read the recorded case</span><Icon name="arrow" size={16}/></a>
        </div>
      </div>
      <footer className="landing-foot"><span>Testnet demo. Nothing here is production-ready.</span><a className="evidence-link" href="https://github.com/dadadave80/rulebook"><span>Source on GitHub</span><Icon name="external"/></a></footer>
    </div>
  );
}

export default function Home() {
  return <><Strip/><main id="content" className="landing">
    <Hero/><Governance/>
    <Suspense fallback={<section className="wrap band" aria-busy="true"><h2 className="h2">Check an authority before you act.</h2><p role="status">Reading the rule sets and ledger activity…</p></section>}>
      <Live/>
    </Suspense>
    <Honest/>
  </main></>;
}
