import { Suspense } from "react";
import Link from "next/link";
import { connection } from "next/server";
import { deployments } from "../lib/deployments";
import ContractConsole from "./contract-console";
import { WalletButton } from "./wallet";
import "./landing.css";

async function LiveContracts() {
  await connection();
  return <ContractConsole choices={await deployments()} />;
}

export default function Page() {
  return (
    <div className="landing">
      <header className="landing-header">
        <div className="landing-width">
          <Link className="brand" href="/" aria-label="Rulebook home">
            <span className="logo" aria-hidden="true" /> Rulebook
          </Link>
          <nav aria-label="Main navigation">
            <Link href="/workspace">Workspace</Link>
            <Link href="/pitch">Pitch</Link>
            <a href="https://github.com/dadadave80/rulebook">GitHub ↗</a>
            <WalletButton />
          </nav>
        </div>
      </header>
      <main>
        <div className="landing-hero">
          <div className="landing-width landing-grid">
            <section className="landing-intro" aria-labelledby="landing-title">
              <p className="landing-network">Stellar testnet</p>
              <h1 id="landing-title">Regulatory controls<br /><em>for digital assets.</em></h1>
              <p className="landing-lede">Manage wallet holds, trace escrow settlements, and verify the rules behind each action on Stellar.</p>
              <div className="landing-actions">
                <Link href="/workspace">Open workspace <span aria-hidden="true">→</span></Link>
                <a href="#contracts">Try a contract <span aria-hidden="true">↓</span></a>
              </div>
            </section>
            <div className="landing-console">
              <Suspense fallback={<p className="console-loading" role="status">Loading testnet contracts…</p>}>
                <LiveContracts />
              </Suspense>
            </div>
          </div>
        </div>
        <section className="landing-evidence landing-width" aria-labelledby="evidence-title">
          <h2 id="evidence-title">Explore the evidence</h2>
          <div className="landing-links">
            <Link href="/workspace#cases"><strong>Wallet holds <span aria-hidden="true">↗</span></strong><span>Follow a freeze from the original order to its release.</span></Link>
            <Link href="/workspace#trades"><strong>Escrow settlements <span aria-hidden="true">↗</span></strong><span>Inspect a matched payment and a timed refund.</span></Link>
            <Link href="/pitch"><strong>Pitch <span aria-hidden="true">↗</span></strong><span>Read the Rulebook story and what the testnet demo shows.</span></Link>
            <a href="https://github.com/dadadave80/rulebook/tree/main/contracts/reserve_guard#readme"><strong>Reserve coverage <span aria-hidden="true">↗</span></strong><span>Review a reserve-backed mint and two rejected requests.</span></a>
          </div>
        </section>
      </main>
    </div>
  );
}
