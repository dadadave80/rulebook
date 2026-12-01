import { authorityName, explorer, short, units } from "@/lib/chain";
import { Icon } from "./mark";
import { Engraving } from "./engraving";

import freeze from "./recorded-case.json";

const due = new Date(freeze.deadline);
const day = due.toLocaleDateString("en-GB", { timeZone: "UTC", day: "numeric", month: "short", year: "numeric" });
const time = due.toLocaleTimeString("en-GB", { timeZone: "UTC", hourCycle: "h23" });

export function RecordedExhibit() {
  return <article className="exhibit" aria-labelledby="recorded-case">
    <div className="exhibit-ink">
      <header className="exhibit-head"><h2 id="recorded-case">Case <span className="num">{freeze.case_id}</span></h2><span>Recorded · Stellar Testnet</span></header>
      <p className="issuer-authority">Simulated {authorityName(freeze.authority)}</p>
      <div className="junction">
        <Engraving/>
        <div className="outcome confirmed">
          <h3>{units(freeze.balance)}&nbsp;RBK frozen</h3>
          <span>Ledger <span className="num">{freeze.ledger.toLocaleString("en-US")}</span></span>
          <a href={explorer.tx(freeze.tx)} aria-label={`Inspect freeze transaction ${freeze.tx}`}><code>{short(freeze.tx,6,4)}</code> <Icon name="external" size={14}/></a>
        </div>
        <div className="outcome denied">
          <h3>Clawback refused</h3><span>CLI simulation · error 5</span>
          <a href="/replay.html#burn"><code>AuthorityNotPermitted</code> <Icon name="arrow" size={14}/></a>
        </div>
      </div>
    </div>
    <div className="docket"><Icon name="clock" size={20}/><a href="/replay.html#notice"><span>Reporting deadline</span><time dateTime={freeze.deadline}>{day} · {time} UTC</time><small className="docket-state"><Icon name="source" size={14}/> Draft prepared</small></a>
    <a className="read-case evidence-link" href="/replay.html"><span>Read the recorded case</span><Icon name="arrow" size={16}/></a></div>
  </article>;
}
