"use client";

import { Icon } from "./mark";
import { useState } from "react";
import { AUTHORITIES, authorityName } from "@/lib/chain";

export type CheckSet = {
  id: string;
  name: string;
  deployed: boolean;
  checked: string;
  freeze: string[] | null;
  clawback: string[] | null;
  source: string | null;
  section: string | null;
  url: string | null;
};

const ACTIONS = [
  { id: "freeze", label: "Freeze an account", outcome: "freeze", call: "freeze", list: "freeze" },
  { id: "clawback", label: "Claw back funds", outcome: "clawback", call: "clawback", list: "clawback" },
  { id: "seize", label: "Seize an escrow trade", outcome: "escrow seizure", call: "seize", list: "clawback" },
] as const;

function checkAuthority(set: CheckSet | undefined, authority: string, action: typeof ACTIONS[number]) {
  const list = set?.[action.list];
  if (!list) return set?.source ? "pending" : "unavailable";
  return list.includes(authority) ? "ok" : "void";
}
export function Checker({ sets }: { sets: CheckSet[] }) {
  const [setId, setSet] = useState(sets.find((s) => s.deployed)?.id ?? sets[0]?.id);
  const [auth, setAuth] = useState<string>("FiuInstruction");
  const [act, setAct] = useState<(typeof ACTIONS)[number]["id"]>("clawback");
  const set = sets.find((s) => s.id === setId);
  const action = ACTIONS.find((a) => a.id === act)!;
  const verdict = checkAuthority(set, auth, action);

  const [settle, setSettle] = useState(0);
  function choose(detail: number, nextSet: CheckSet | undefined, nextAuth: string, nextAction: typeof action) {
    const result = checkAuthority(nextSet, nextAuth, nextAction);
    if (detail && result !== verdict) setSettle((count) => count + 1);
  }

  return <div className="check-layout">
      <header className="check-intro">
        <h2 className="h2" id="check-title">Check an authority before you act.</h2>
        <p>This check reads the selected rule-set file from the watcher feed. Escrow seizure uses its clawback list. The officer validates the order, authority and target before signing.</p>
      </header>
      <div className="checker">
      <div className="check-controls">
        <fieldset>
          <legend>Rule set</legend>
          <div className="choices">
            {sets.map((s) => (
              <button key={s.id} type="button" className="chip" aria-pressed={s.id === setId} onClick={(event) => { choose(event.detail, s, auth, action); setSet(s.id); }}>
                <Icon name="check" size={12}/>{s.name} · {s.deployed ? "deployed" : "pending"}
              </button>
            ))}
          </div>
        </fieldset>

        <fieldset>
          <legend>Authority on the case</legend>
          <div className="choices grid">
            {AUTHORITIES.map((a) => (
              <button key={a} type="button" className="chip" aria-pressed={a === auth} onClick={(event) => { choose(event.detail, set, a, action); setAuth(a); }}>
                <Icon name="check" size={12}/>{authorityName(a)}
              </button>
            ))}
          </div>
        </fieldset>
        <fieldset>
          <legend>Action</legend>
          <div className="choices">
            {ACTIONS.map((a) => (
              <button key={a.id} type="button" className="chip" aria-pressed={a.id === act} onClick={(event) => { choose(event.detail, set, auth, a); setAct(a.id); }}>
                <Icon name="check" size={12}/>{a.label}
              </button>
            ))}
          </div>
        </fieldset>
        </div>
        <div role="status" aria-live="polite" aria-atomic="true" className={`verdict ${verdict}`}>
          <div className="verdict-head"><h3>{verdict === "ok" ? `Rule permits ${action.outcome}` : verdict === "void" ? `Would refuse ${action.outcome}` : verdict === "pending" ? "Rule pending" : "Rule data unavailable"}</h3>
            <Icon name={verdict === "ok" ? "check" : verdict === "void" ? "refused" : verdict === "pending" ? "clock" : "alert"}/><span className="verdict-line" key={settle} data-settle={settle > 0} aria-hidden="true"/>
          </div>
          <p style={{ fontWeight: 500 }}>
            {verdict === "ok" && `The ${set!.name} rule set lists ${authorityName(auth)} on its ${action.list} list.${act === "seize" ? " Escrow seizure uses that list." : ""} A confirmed reportable event starts the notice clock.`}
            {verdict === "void" && `${authorityName(auth)} is outside the ${set!.name} rule set’s ${action.list} list.${act === "seize" ? " Escrow seizure uses that list." : ""}`}
            {verdict === "unavailable" && "The authority list is unavailable for this check."}
            {verdict === "pending" && `${set?.name ?? "This jurisdiction"} hasn't published who may order this, so the rule set lists no authority yet.`}
          </p>
          <div className="citation-margin">
            {set && <>
              {set.source && (set.url ? <a className="rule-source evidence-link" href={set.url}><span>{set.source}</span><Icon name="external"/></a> : <span>{set.source}</span>)}
              {set.section && <span>{set.section}</span>}
              <small>Sources checked <time dateTime={set.checked}>{set.checked}</time></small>
            </>}
          </div>
          {set && <details className="check-technical"><summary>Technical detail <Icon name="chevron" size={14}/></summary>
            <div><p>Rule file <code>rules/{set.id.toLowerCase()}.json</code> · <code>case_authorities.{action.list}</code></p>
              <p>Contract call <code>case_freeze.{action.call}</code></p>
              {verdict === "void" && <p>Expected error <code>AuthorityNotPermitted</code> · <code>Error(Contract, #5)</code></p>}
            </div></details>}
        </div>
      </div>
    </div>;
}
