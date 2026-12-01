import type { Metadata } from "next";
import { connection } from "next/server";
import Link from "next/link";
import { Suspense } from "react";
import { getFeed } from "@/lib/feed";
import { AutoRefresh } from "../ui";
import { Console } from "./console";
import { Icon, Mark } from "../mark";
import "./console.css";

export const metadata: Metadata = { title: "App" };

function WorkspaceFrame({ unavailable = false }: { unavailable?: boolean }) {
  return <div className="issuer-app">
    <aside className="workspace-rail" aria-label="Issuer workspace"><Link className="workspace-brand" href="/"><Mark /><b>Rulebook</b></Link>
      <nav className="workspace-nav" aria-label="Workspace sections"><div className="workspace-tabs">
        <span className="loading-tab"><Icon name="ledger" />Ledger</span><span className="loading-tab"><Icon name="escrow" />Escrow</span><span className="loading-tab"><Icon name="rules" />Rule sets</span>
      </div></nav>
      <span className="env-badge workspace-env"><Icon name="network" size={16} />Stellar Testnet</span>
    </aside>
    <main className="workspace-main"><div className="workspace-top">Issuer workspace</div><div className="workspace-desk desk-ledger">
      <div className="workspace-intro"><header className="workspace-heading"><h1>Ledger</h1></header></div>
      <section className="workspace-placeholder" aria-label="Case activity"><h2>Case activity</h2><p role="status">{unavailable ? "The deployment feed could not be read." : "Reading case activity…"}</p></section>
      <aside className="workspace-action" aria-label="Wallet"><div className="operation-sticky"><h2>Wallet</h2><p>{unavailable ? "Workspace data unavailable." : "Waiting for workspace data…"}</p></div></aside>
    </div><footer className="workspace-footer">Testnet demo. Nothing here is production-ready.</footer></main>
  </div>;
}

async function Live() {
  await connection();
  let feed;
  try {
    feed = await getFeed();
  } catch {
    return <><WorkspaceFrame unavailable /><AutoRefresh every={5000} /></>;
  }
  return <><Console feed={feed} /><AutoRefresh every={5000} /></>;
}

export default function AppPage() {
  return <Suspense fallback={<WorkspaceFrame />}><Live /></Suspense>;
}
