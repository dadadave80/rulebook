import type { Metadata } from "next";
import Link from "next/link";
import "../landing.css";
import "./pitch.css";
import Keys from "./keys";

export const metadata: Metadata = {
  title: "Rulebook · Pitch",
  description:
    "Regulatory controls for digital assets on Stellar. The Buildathon pitch, with public testnet receipts.",
};

const repo = "https://github.com/dadadave80/rulebook";
const doc = (path: string) => repo + "/blob/main/" + path;
const tx = (hash: string) =>
  "https://stellar.expert/explorer/testnet/tx/" + hash;
const total = 9;

const controls = [
  [
    "Case freeze",
    "An officer opens a case and freezes the named wallet in one transaction. The asset contract then refuses transfers from any interface. Each hold belongs to its case, and releasing one leaves the others in place.",
  ],
  [
    "Filing clock",
    "A watcher reads ledger close time and the rule set pinned to that deployment. The officer sees the earliest deadline, the recipients and whether anyone has recorded a filing.",
  ],
  [
    "P2P escrow",
    "Tokens reach the stored buyer only after the trusted provider signs a match for that trade, amount and expiry. At expiry the seller can take the deposit back.",
  ],
  [
    "Reserve guard",
    "A mint goes through only when a fresh signed reserve report covers cumulative issuance after the mint. A short or expired report is refused.",
  ],
];

const steps = [
  [
    "Rule set",
    "Each jurisdiction is a cited JSON file. Its SHA-256 is pinned in the contracts at deployment.",
  ],
  [
    "Contracts",
    "A case action freezes, releases or claws back through the Stellar Asset Contract.",
  ],
  [
    "Watcher",
    "Events go into a SQLite archive. The deadline is computed from ledger close.",
  ],
  [
    "Workspace",
    "The officer sees the notice queue and exports the notice PDF and the quarterly register.",
  ],
  [
    "Human filing",
    "A person submits the notice and records the receipt. A ledger cannot prove a regulator received it.",
  ],
];

const receipts: [string, boolean, string][] = [
  [
    "Officer opens case 1 and freezes the wallet",
    true,
    "0e7d204df406fca9b9c50482673c82fbadd65d88019348266ad159807f9d0a01",
  ],
  [
    "Ordinary payment to the frozen wallet",
    false,
    "c31fb234a9ac1b23d294bb32a2b882175d8a8941839c14cd6a1e18b6f7b8f90a",
  ],
  [
    "Release case 2 lifts the hold from case 1",
    true,
    "f8daf632ac71eccea893101bd178ec497dc583b5d59cb90792821aa3083bf9a8",
  ],
  [
    "The same payment after the hold is lifted",
    true,
    "623d022c81a5b589d4a043a3358b34828047b24bd601c0b0a3a8fb4c1728c76d",
  ],
  [
    "Escrow pays the buyer on a mock provider match",
    true,
    "bf3789ff6bb645c26d41746422efa48af3f3f53e0dbe06c0d43b8d1b1d93fcd8",
  ],
  [
    "Release attempt with an untrusted signature",
    false,
    "12f5ab20c69060ec3d5cc10141baa2b2c47758cd1b0c6db6db5c8c16ca9781a4",
  ],
  [
    "Seller refunded at timeout",
    true,
    "44ccce245406d4dc49872f7867285cbb046e7a2304631bcc9a7877e4a79eaf67",
  ],
  [
    "Mint with reserves one base unit short",
    false,
    "0f9be1d4d051fae47f1248a7c5cac967211f8b27957c15d307f62a095918dd7d",
  ],
  [
    "Mint against an expired reserve report",
    false,
    "038af9d834ab8bad1b93061e30e77160b021e3f34feade2e8fda974f47eecffb",
  ],
];

const built = [
  ["3", "Soroban contracts, with 34 contract tests"],
  ["2", "jurisdictions running the same case and escrow Wasm"],
  ["48 h", "upgrade delay under a 2-of-3 governor account"],
  ["5 min", "for make demo to replay the story from a clean clone"],
];

const limits = [
  "Testnet only. These are technical controls. They are not legal advice and do not make an operator compliant.",
  "The identity provider and the reserve custodian are mocks. A trusted provider that lies can still sign a false match.",
  "A human decides whether an order applies, files the notice and records the receipt.",
  "Existing offers and earlier claimable balances sit outside the transfer freeze and need separate review.",
];

function Slide({
  n,
  id,
  title,
  tone,
  children,
}: {
  n: number;
  id: string;
  title: React.ReactNode;
  tone?: "alt";
  children: React.ReactNode;
}) {
  return (
    <section
      className={"slide" + (tone ? " " + tone : "")}
      aria-labelledby={id}
    >
      <div className="landing-width">
        <p className="num">
          {String(n).padStart(2, "0")} / {String(total).padStart(2, "0")}
        </p>
        <h2 id={id}>{title}</h2>
        {children}
      </div>
    </section>
  );
}

export default function Pitch() {
  return (
    <div className="landing pitch">
      <Keys />
      <header className="landing-header">
        <div className="landing-width">
          <Link className="brand" href="/" aria-label="Rulebook home">
            <span className="logo" aria-hidden="true" /> Rulebook
          </Link>
          <nav aria-label="Main navigation">
            <Link href="/workspace">Workspace</Link>
            <a href={repo}>GitHub ↗</a>
          </nav>
        </div>
      </header>
      <main id="main">
      <section
        className="slide cover landing-hero"
        aria-labelledby="pitch-title"
      >
        <div className="landing-width">
          <div className="landing-intro">
            <p className="landing-network">Stellar Buildathon 2026 · Pitch</p>
            <h1 id="pitch-title">
              Regulatory controls
              <br />
              <em>for digital assets.</em>
            </h1>
            <p className="landing-lede">
              An order covers a wallet. Rulebook stops the transfer, records
              who acted under which authority, and shows when the regulator has
              to be told.
            </p>
            <div className="landing-actions">
              <Link href="/workspace">
                Open the workspace <span aria-hidden="true">→</span>
              </Link>
              <a href={doc("docs/pitch/rulebook-demo.mp4")}>
                Watch the demo <span aria-hidden="true">↗</span>
              </a>
              <a href={repo}>
                Read the code <span aria-hidden="true">↗</span>
              </a>
            </div>
            <p className="cover-note">
              Stellar testnet · Orders, identity provider and custodian are
              mocks
            </p>
            <p className="cover-note keys-hint">
              Use ← and → to move between slides
            </p>
          </div>
        </div>
      </section>

      <Slide
        n={2}
        id="problem"
        title={
          <>
            A sanctions order arrives. Tomorrow a regulator asks{" "}
            <em>three questions.</em>
          </>
        }
      >
        <ol className="grid c3 questions">
          <li>Did the payment stop?</li>
          <li>Who authorized the freeze?</li>
          <li>When did you report it?</li>
        </ol>
        <p className="lede">
          Legal can show the order and the backend can show a ticket. The
          operator still has to stop the asset moving, record which authority
          it relied on, and meet a reporting deadline.
        </p>
      </Slide>

      <Slide n={3} id="controls" tone="alt" title="What Rulebook does">
        <div className="grid c4">
          {controls.map(([name, text]) => (
            <div className="card" key={name}>
              <h3>{name}</h3>
              <p>{text}</p>
            </div>
          ))}
        </div>
      </Slide>

      <Slide n={4} id="flow" title="How an action becomes evidence">
        <ol className="grid c5 steps">
          {steps.map(([name, text]) => (
            <li className="card" key={name}>
              <h3>{name}</h3>
              <p>{text}</p>
            </li>
          ))}
        </ol>
      </Slide>

      <Slide n={5} id="receipts" tone="alt" title="Receipts from Stellar testnet">
        <p className="lede">
          Recorded on 1 December 2026. Where a control refused an action, the
          failed transaction is the expected result.
        </p>
        <table className="receipts">
          <caption className="sr-only">
            Testnet transactions and their ledger results
          </caption>
          <thead>
            <tr>
              <th scope="col">Action</th>
              <th scope="col">Ledger result</th>
              <th scope="col">Transaction</th>
            </tr>
          </thead>
          <tbody>
            {receipts.map(([action, ok, hash]) => (
              <tr key={hash}>
                <td>{action}</td>
                <td className={ok ? "ok" : "no"}>{ok ? "Success" : "Failed"}</td>
                <td>
                  <a href={tx(hash)}>
                    {hash.slice(0, 9)}…{hash.slice(-6)} ↗
                  </a>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </Slide>

      <Slide n={6} id="rules" title="One binary, two rule sets">
        <div className="grid c2">
          <div className="card">
            <h3>Nigeria</h3>
            <p>
              The rule file names the instruments an officer may act on, who
              receives a report and how long the operator has to file it. It
              also sets the reserve floor and the bank-account match a
              payment provider must make off chain.
            </p>
            <a href={doc("rules/ng.md")}>Nigeria officer brief ↗</a>
          </div>
          <div className="card">
            <h3>Ghana</h3>
            <p>
              The rule file names the freeze and release authorities that
              were verified. Where no primary source was found, the value
              stays null. The contract then answers RulePending and the
              workspace shows the deadline as pending.
            </p>
            <a href={doc("rules/gh.md")}>Ghana officer brief ↗</a>
          </div>
        </div>
        <p className="lede">
          Both deployments run the same case and escrow Wasm. Adding a
          jurisdiction means adding a validated rule file and a deployment.
        </p>
      </Slide>

      <Slide n={7} id="built" tone="alt" title="What exists today">
        <div className="grid c4">
          {built.map(([figure, text]) => (
            <div className="card stat" key={text}>
              <b>{figure}</b>
              <p>{text}</p>
            </div>
          ))}
        </div>
        <p className="lede">
          The code deployed on testnet hashes to the same value as a fresh
          build of the repository. CI runs the full demo on an isolated
          ledger on every push.
        </p>
      </Slide>

      <Slide n={8} id="limits" title="What it does not do">
        <ul className="limits">
          {limits.map((text) => (
            <li key={text}>{text}</li>
          ))}
        </ul>
        <a href={doc("docs/THREAT_MODEL.md")}>Read the threat model ↗</a>
      </Slide>

      <Slide
        n={9}
        id="pilot"
        tone="alt"
        title={
          <>
            Can your operations team stop the transfer, and can another team{" "}
            <em>explain it from the evidence?</em>
          </>
        }
      >
        <p className="lede">
          A first pilot takes one issuance programme, one jurisdiction and a
          test asset. Operations get a mock order and two signing devices. A
          second team then reconstructs the freeze, the failed transfer, the
          notice and the filing status from the exported register.
        </p>
        <p className="lede">
          David Dada built Rulebook across smart contracts, backend, frontend
          and design.
        </p>
        <p className="closing-links">
          <Link href="/workspace">Open the workspace →</Link>
          <a href={doc("docs/pitch/cto-brief.pdf")}>One-page brief ↗</a>
          <a href={repo}>GitHub ↗</a>
          <a href="https://x.com/dadadave80">X ↗</a>
        </p>
      </Slide>
      </main>
    </div>
  );
}
