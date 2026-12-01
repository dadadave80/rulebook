"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { Fragment, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import type { FormEvent, ReactNode } from "react";
import { StrKey } from "@stellar/stellar-sdk";
import type { Feed, Trade } from "@/lib/feed";
import { AUTHORITIES, authorityName, explorer, short, span, units } from "@/lib/chain";
import {
  ChainError,
  PASSPHRASE,
  accountExists,
  authority,
  errorsFor,
  explain,
  fromHex,
  invoke,
  read,
  sha256,
  submit,
  server as stellarServer,
  toHex,
  toStroops,
  trustlineXdr,
} from "@/lib/stellar";
import type { Sign, Stage } from "@/lib/stellar";
import { Icon, Mark } from "../mark";
import { Status } from "../record";
import { ActRow, Addr, LocalOperation, NoticeBand, NoticeRecipients, NoticeTiming, Operations, SigningControl, SourceLink, Tx, actLabel, dayUTC, fullUTC, timeUTC, useReceiptDraft, useSubmittedAction } from "./workspace-ui";
import type { Act } from "./workspace-ui";
import { useWallet } from "./wallet";
import { UNKNOWN_RBK_STEP, awaitsReconciliation, boundedLookup, demoTokenStep, holdActionScopes, latestForAction, receiptAfterError, receiptAfterLookup, restoreSubmitted, retainReceipts, submittedReceipts, trackSignedEnvelope, updateSubmitted, type ReceiptProgress } from "./receipt-state";

type Me = { exists: boolean; officer: boolean; trustline: boolean; authorized: boolean; balance: bigint; frozenBy: bigint | null };
type On = (s: Stage, hash?: string) => void;
type SubmitTask = (on: On, note: (message: ReactNode) => void, sign: Sign) => Promise<{ hash?: string; ledger?: number; what?: string } | void>;
type Run = (origin: string, what: string, task: SubmitTask, server?: boolean, cite?: ReactNode) => Promise<boolean>;
type OfficerCall = (origin: string, what: string, method: string, args: Record<string, unknown>, cite?: ReactNode) => Promise<boolean>;
type Tab = "ledger" | "escrow" | "rules";

const CF_ERR = errorsFor("case_freeze");

// The rule-set entry a refused operation cites, from the deployed jurisdiction's data.
function refusal(feed: Feed, caseId: string | null | undefined, verb: string, selectedAuthority?: string) {
  const dep = feed.deployments[0];
  const r = feed.rule_sets.find((x) => x.jurisdiction === dep?.jurisdiction);
  const auth = selectedAuthority ?? feed.cases.find((c) => c.case_id === caseId)?.authority;
  const ref = r?.entries.case_authorities?.ref;
  const source = r?.entries.case_authorities?.source;
  return <>{authorityName(auth)} may not {verb} under the {r?.name ?? "deployed"} rule set · <code>rules/{(dep?.jurisdiction ?? "").toLowerCase()}.json</code> · <code>case_authorities</code>{ref && <> · {source ? <SourceLink href={source.url}>{ref}</SourceLink> : ref}</>}</>;
}
const ESC_ERR = errorsFor("p2p_escrow");
const isAddress = (s: string) => StrKey.isValidEd25519PublicKey(s) || StrKey.isValidContract(s);

async function demo(action: string, address: string) {
  const r = await fetch("/api/demo", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ action, address }) });
  const j = await r.json().catch(() => ({ error: "The demo service didn't answer." }));
  if (!r.ok) throw new ChainError(j.error ?? "The demo service failed.", undefined, j.hash);
  return j;
}

async function loadMe(address: string, cf: string, token: string): Promise<Me> {
  const [exists, officer, frozenBy] = await Promise.all([
    accountExists(address),
    read<boolean>(cf, "is_officer", { officer: address }),
    read<bigint | undefined>(cf, "frozen_by", { account: address }),
  ]);
  try {
    const [authorized, balance] = await Promise.all([read<boolean>(token, "authorized", { id: address }), read<bigint>(token, "balance", { id: address })]);
    return { exists, officer, trustline: true, authorized, balance, frozenBy: frozenBy ?? null };
  } catch (e) {
    if (e instanceof ChainError && e.code === 13) return { exists, officer, trustline: false, authorized: false, balance: BigInt(0), frozenBy: frozenBy ?? null };
    throw e;
  }
}

const TABS = { ledger: "Ledger", escrow: "Escrow", rules: "Rule sets" } as const;
const tabKeys = Object.keys(TABS) as Tab[];
type LedgerFilters = { caseF: string; acctF: string; group: string };
const allActivity: LedgerFilters = { caseF: "", acctF: "", group: "all" };

export function Console({ feed }: { feed: Feed }) {
  const contracts = feed.deployments[0]?.contracts;
  const sessionKey = contracts ? `rulebook:submitted:${contracts.case_freeze}:${contracts.p2p_escrow}` : "";
  return <DeploymentWorkspace key={sessionKey} feed={feed} sessionKey={sessionKey} />;
}

function DeploymentWorkspace({ feed, sessionKey }: { feed: Feed; sessionKey: string }) {
  const router = useRouter();
  const { wallet, connect, sign, onTestnet } = useWallet();
  const dep = feed.deployments[0];
  const cf = dep?.contracts.case_freeze ?? "";
  const esc = dep?.contracts.p2p_escrow ?? "";
  const code = dep?.asset.split(":")[0] ?? "RBK";
  const rules = feed.rule_sets.find((r) => r.jurisdiction === dep?.jurisdiction);
  const perms = (rules?.entries.case_authorities?.value ?? null) as { freeze?: string[]; clawback?: string[] } | null;
  const me_ = wallet.state === "ready" ? wallet.address : "";

  const [tab, setTab] = useState<Tab>("ledger");
  const [filters, setFilters] = useState<LedgerFilters>(allActivity);
  function selectTab(next: Tab) {
    if (tab === "ledger" && next !== tab) setFilters(allActivity);
    setTab(next);
  }
  function viewCaseActivity(caseId: string) {
    setFilters({ ...allActivity, caseF: caseId });
    setTab("ledger");
    requestAnimationFrame(() => {
      const heading = document.getElementById("activity-heading");
      heading?.focus({ preventScroll: true });
      heading?.scrollIntoView({ block: "start" });
    });
  }
  const [mine, setMine] = useState<{ of: string; me: Me } | null>(null);
  const [meError, setMeError] = useState("");
  // The wallet starts in “checking”. Restore synchronously before any signer control can render.
  const [history, renderHistory] = useState<Act[]>(() => {
    try {
      return typeof window !== "undefined" && sessionKey ? restoreSubmitted(window.sessionStorage.getItem(sessionKey)) : [];
    } catch { return []; } // Storage may be disabled; the in-memory submission guard still works.
  });
  const historyRef = useRef(history);
  const writing = useRef(false);
  // History identifies the signer. Only that signer has recovery and signing controls.
  const acts = me_ ? history : [];
  const scope = useMemo(() => holdActionScopes(feed.actions), [feed.actions]);
  const drafts = useRef(new Map<string, () => void>());
  const registerDraft = useCallback((signer: string, origin: string, clear: () => void) => {
    const key = signer + "/" + scope(origin);
    drafts.current.set(key, clear);
    return () => { if (drafts.current.get(key) === clear) drafts.current.delete(key); };
  }, [scope]);
  const activeSigner = useRef(me_);
  useLayoutEffect(() => { activeSigner.current = me_; }, [me_]);
  // Clicks and form submissions can arrive before React paints the replacement control.
  const setActs = useCallback((change: Act[] | ((current: Act[]) => Act[])) => {
    const current = historyRef.current;
    const next = typeof change === "function" ? change(current) : change;
    historyRef.current = next;
    renderHistory(next);
    if (sessionKey) {
      try {
        updateSubmitted(window.sessionStorage, sessionKey, submittedReceipts(current), submittedReceipts(next));
      } catch { /* The in-memory guard remains active. */ }
    }
  }, [sessionKey]);
  const patchAct = useCallback((id: number, patch: Partial<Act>) => {
    setActs((current) => current.map((a) => a.id === id ? { ...a, ...patch } : a));
  }, [setActs]);
  const [busy, setBusy] = useState(false);
  const seq = useRef(history.reduce((max, a) => Math.max(max, a.id), 0));

  const me = mine && mine.of === me_ ? mine.me : null;
  const token = dep?.token ?? "";
  const refreshMe = useCallback(async () => {
    if (!me_ || !cf || !token) return;
    try {
      const fresh = await loadMe(me_, cf, token);
      if (activeSigner.current !== me_) return;
      setMine({ of: me_, me: fresh });
      setMeError("");
    } catch (e) {
      if (activeSigner.current === me_) setMeError(explain(e).message);
    }
  }, [me_, cf, token]);
  useEffect(() => {
    if (!me_ || !cf || !token) return;
    let live = true;
    loadMe(me_, cf, token).then(
      (fresh) => live && (setMine({ of: me_, me: fresh }), setMeError("")),
      (e) => live && setMeError(explain(e).message),
    );
    return () => {
      live = false;
    };
  }, [me_, cf, token]);

  const canWrite = wallet.state === "ready" && onTestnet && !!me?.exists && !busy;

  // Both confirmation paths settle the same receipt and refresh the account and ledger.
  const confirmed = useCallback(async (id: number, patch: Partial<Act>) => {
    const a = historyRef.current.find((r) => r.id === id);
    if (!a) return;
    const ownsDraft = activeSigner.current === a.signer && !a.allowNew && latestForAction(historyRef.current, a.signer, a.origin, scope)?.id === id;
    patchAct(id, { ...patch, stage: "done", checking: false });
    if (ownsDraft) drafts.current.get(a.signer + "/" + scope(a.origin))?.();
    try {
      if (activeSigner.current === a.signer) await refreshMe();
      router.refresh();
    } catch { patchAct(id, { refreshError: true }); }
  }, [patchAct, refreshMe, router, scope]);

  const run = useCallback<Run>(
    async (origin, what, fn, server = false, cite) => {
      if (activeSigner.current !== me_ || writing.current || awaitsReconciliation(latestForAction(historyRef.current, me_, origin, scope))) return false;
      writing.current = true;
      const id = ++seq.current;
      const progress: ReceiptProgress = { stage: server ? "server" : "simulating" };
      const patch = (p: Partial<Act>) => patchAct(id, p);
      setActs((all) => retainReceipts([{ id, origin, what, server, signer: me_, stage: server ? "server" : "simulating" } as Act, ...all], 12));
      setBusy(true);
      const trackSignature = trackSignedEnvelope(sign, PASSPHRASE, (digest) => {
        const hash = toHex(digest);
        progress.hash = hash;
        patch({ hash });
      });
      try {
        const r = await fn((stage, hash) => {
          progress.stage = stage;
          if (hash) progress.hash = hash;
          patch({ stage, ...(hash ? { hash } : {}) });
        }, (detail) => patch({ detail }), trackSignature);
        progress.stage = "done";
        await confirmed(id, { hash: r?.hash ?? progress.hash, ledger: r?.ledger, ...(r?.what ? { what: r.what } : {}) });
        return true;
      } catch (e) {
        const err = explain(e);
        const { stage, hash } = receiptAfterError(progress, err);
        patch({
          stage, error: err.message, code: err.code,
          ...(hash ? { hash } : {}),
          ...(hash && origin === "escrow-token" ? { what: UNKNOWN_RBK_STEP } : {}),
          ...(stage === "void" && err.code === 5 && cite ? { detail: cite, policyRefusal: true } : {}),
        });
        return false;
      } finally {
        writing.current = false;
        setBusy(false);
      }
    }, [confirmed, me_, patchAct, scope, setActs, sign],
  );

  async function check(id: number) {
    const a = historyRef.current.find((r) => r.id === id && r.signer === me_);
    if (!a?.hash || a.checking || a.stage !== "status_unknown") return false;
    const hash = a.hash;
    patchAct(id, { checking: true, lookupNote: undefined });
    const read = await boundedLookup(() => stellarServer.getTransaction(hash));
    const result = receiptAfterLookup(read);
    const step = a.origin === "escrow-token" && read && read.status !== "NOT_FOUND" ? { what: demoTokenStep(read.envelopeXdr, cf, token) } : {};
    if (result.stage === "done") await confirmed(id, { ...result, ...step });
    else patchAct(id, { ...result, ...step, checking: false });
    return result.stage !== "status_unknown";
  }

  function startNew(id: number) {
    const a = historyRef.current.find((r) => r.id === id && r.signer === me_);
    if (!a || !awaitsReconciliation(a) || latestForAction(historyRef.current, me_, a.origin, scope)?.id !== id) return;
    patchAct(id, { allowNew: true });
    drafts.current.get(me_ + "/" + scope(a.origin))?.();
  }

  const officerCall: OfficerCall = (origin, what, method, args, cite) =>
    run(origin, what, (on, _note, sign) => invoke(cf, method, { officer: me_, ...args }, me_, sign, CF_ERR, on), false, cite);

  if (!dep) return <main className="workspace-unconfigured"><Link href="/" className="mark"><Mark />Rulebook</Link><h1>Issuer workspace</h1><p>No testnet deployment is configured.</p><p className="hint">Testnet demo. Nothing here is production-ready.</p></main>;

  const role = me?.officer ? "Officer" : "Holder";
  const generated = feed.generated_at ? Date.parse(feed.generated_at) : NaN;
  const stale = !Number.isFinite(generated) || feed.read_at - generated > 120_000;

  return (
    <Operations.Provider value={{ acts, signer: me_, scope, registerDraft, check, startNew }}><div className="issuer-app">
      <a className="workspace-skip" href="#workspace">Skip to workspace</a>
      <aside className="workspace-rail" aria-label="Issuer workspace">
        <Link href="/" className="workspace-brand" aria-label="Rulebook home"><Mark /><b>Rulebook</b></Link>
        <div className="workspace-nav">
          <div className="workspace-tabs" role="tablist" aria-label="Workspace sections" onKeyDown={(event) => {
            const i = tabKeys.indexOf(tab);
            const next = { ArrowDown: (i + 1) % 3, ArrowRight: (i + 1) % 3, ArrowUp: (i + 2) % 3, ArrowLeft: (i + 2) % 3, Home: 0, End: 2 }[event.key];
            if (next === undefined) return;
            event.preventDefault();
            selectTab(tabKeys[next]);
            document.getElementById(`tab-${tabKeys[next]}`)?.focus();
          }}>
            {tabKeys.map((t) => <button key={t} type="button" role="tab" id={`tab-${t}`} aria-controls={`panel-${t}`} aria-selected={tab === t} tabIndex={tab === t ? 0 : -1} onClick={() => selectTab(t)}>
              <Icon name={t} /><span>{TABS[t]}</span>
            </button>)}
          </div>
        </div>
        <span className="env-badge workspace-env"><Icon name="network" size={16} />Stellar Testnet</span>
      </aside>
      <main className="workspace-main" id="workspace" tabIndex={-1}>
      <div className="workspace-top">
        <div className="workspace-source"><div className="source-identity"><b><Icon name="ledger" size={16} />{feed.last_ledger ? `Ledger ${feed.last_ledger.toLocaleString("en-US")}` : "No ledger yet"}</b>
          {stale && <strong className="stale-indicator"><Icon name="clock" size={14} />Feed stale</strong>}</div>
          <span>{feed.generated_at && Number.isFinite(generated) ? <><span className="feed-label">Feed generated </span><time dateTime={feed.generated_at} title={fullUTC(feed.generated_at)}>{dayUTC(feed.generated_at)} · {timeUTC(feed.generated_at)}</time></> : "Feed time unavailable"}</span>
          {(feed.source !== "watcher" || !!feed.watcher?.gaps?.length) && <small>{[feed.source === "snapshot" ? "Saved snapshot" : feed.source === "empty" ? "Watcher unavailable" : "", feed.watcher?.gaps?.length ? `${feed.watcher.gaps.length} coverage gaps` : ""].filter(Boolean).join(" · ")}</small>}
        </div>
        <span className="workspace-wallet"><Icon name="wallet" />
          {wallet.state === "ready" ? <><a className="mono" href={explorer.address(wallet.address)} target="_blank" rel="noreferrer" title={wallet.address}>{short(wallet.address)}</a>{me && <b>{role}</b>}{!onTestnet && <b>Wrong network</b>}</> :
          wallet.state === "checking" ? "Checking wallet" : wallet.state === "missing" ? "Freighter not found" : "Wallet disconnected"}
        </span>
      </div>
      <div className="workspace-content">
      <div className={`workspace-desk desk-${tab}`} role="tabpanel" id={`panel-${tab}`} aria-labelledby={`tab-${tab}`}>
      <div className="workspace-intro"><header className="workspace-heading">
        <div><h1>{TABS[tab]}</h1><p>{
          tab === "ledger" ? "Case activity and regulator notices on this deployment." :
          tab === "escrow" ? "Trades, balances and case-authorized seizures." :
          "Authority lists, reporting requirements and their legal sources."
        }</p></div>
        {wallet.state === "disconnected" ? <button className="btn" onClick={connect}><Icon name="wallet" />Connect Freighter</button> :
          wallet.state === "missing" ? <a className="btn" href="https://www.freighter.app" target="_blank" rel="noreferrer"><Icon name="wallet" />Get Freighter</a> : null}
      </header>
      <div className="sr-only" role="status" aria-atomic="true">{acts[0] && `${acts[0].what}. ${actLabel[acts[0].stage]}.${acts[0].stage === "status_unknown" ? ` Inspect transaction.${acts[0].lookupNote ? " " + acts[0].lookupNote : ""}` : acts[0].error ? " " + acts[0].error : ""}`}</div>
      {wallet.state === "ready" && !onTestnet && (
        <div className="banner bad" role="alert">
          Freighter is on {wallet.network || "another network"}. Switch it to Testnet; Rulebook won&rsquo;t build transactions for any other network.
        </div>
      )}
      <div className="sr-only" role="status" aria-atomic="true">{me?.frozenBy != null ? `Active ${code} hold · Case ${me.frozenBy}` : ""}</div>
      {me?.frozenBy != null && <AccountHold caseId={String(me.frozenBy)} account={me_} jurisdiction={dep.jurisdiction} code={code} actions={feed.actions} caseRecord={feed.cases.find((c) => c.case_id === String(me.frozenBy) && c.jurisdiction === dep.jurisdiction)} onView={viewCaseActivity} />}
      {meError && <div className="banner bad" role="alert">Couldn&rsquo;t read your account: {meError}</div>}

      </div>
        {tab === "ledger" && <NoticeBand feed={feed} me={me_} stale={stale || feed.source === "snapshot"} />}
        {tab !== "escrow" && <Dock key={`actions:${me_}`} {...{ feed, wallet, onTestnet, me, meError, me_, run, canWrite, perms, rules: rules?.name ?? dep.jurisdiction, officerCall, busy, cf }} />}
        {tab === "ledger" && <Ledger key={`ledger:${me_}`} {...{ feed, me, me_, acts, busy, canWrite, perms, code, scope, officerCall, filters, setFilters }} />}
        {tab === "escrow" && <Escrow key={`escrow:${me_}`} {...{ feed, me, me_, acts, canWrite, code, esc, cf, run, busy, wallet: wallet.state, onTestnet }} />}
        {tab === "rules" && <Rules feed={feed} acts={acts} activeJurisdiction={dep.jurisdiction} />}
      </div>
      </div>
      <footer className="workspace-footer">Testnet demo. Nothing here is production-ready.</footer>
      </main>
    </div></Operations.Provider>
  );
}

function AccountHold({ caseId, account, jurisdiction, code, actions, caseRecord, onView }: {
  caseId: string; account: string; jurisdiction: string; code: string; actions: Feed["actions"]; caseRecord?: Feed["cases"][number]; onView: (caseId: string) => void;
}) {
  const otherCases = new Set<string>();
  const events = actions.filter((a) => a.account === account && a.jurisdiction === jurisdiction && a.case_id !== caseId)
    .sort((a, b) => a.id.localeCompare(b.id));
  for (const event of events) {
    if (!event.case_id) continue;
    if (event.kind === "frozen") otherCases.add(event.case_id);
    else if (event.kind === "unfrozen" || event.kind === "hold_released") otherCases.delete(event.case_id);
  }
  const freeze = actions.filter((a) => a.kind === "frozen" && a.account === account && a.jurisdiction === jurisdiction && a.case_id === caseId)
    .sort((a, b) => b.id.localeCompare(a.id))[0];
  return <aside className="banner active-hold" aria-labelledby="hold-heading">
    <h2 id="hold-heading"><Icon name="hold" size={18} />Active {code} hold · Case {caseId}</h2>
    <p>The contract freeze revokes transfer authorization. The full issuer revoke is a separate transaction.</p>
    {otherCases.size > 0 && <p>Other holds recorded by the watcher · {Array.from(otherCases, (id) => `Case ${id}`).join(", ")}</p>}
    {freeze?.tx ? <div className="hold-receipt"><Tx hash={freeze.tx} prefix="Freeze receipt" /><span>{freeze.ledger ? `Ledger ${freeze.ledger.toLocaleString("en-US")}` : fullUTC(freeze.at)}</span></div>
      : caseRecord?.tx && <div className="hold-receipt"><Tx hash={caseRecord.tx} prefix="Opening receipt" /><span>Opened {fullUTC(caseRecord.opened_at)}</span></div>}
    <div className="hold-controls"><button type="button" className="btn secondary" onClick={() => onView(caseId)}>View case activity<Icon name="arrow" size={16} /></button>
      <details><summary>What can still move<Icon name="chevron" size={14} /></summary>
        <p>Existing DEX offers can fill between the freeze and full issuer revoke. Previously created claimable balances may survive a freeze.</p>
      </details>
    </div>
  </aside>;
}

/* ---------- Ledger ---------- */

type LedgerProps = {
  scope: (origin: string) => string;
  filters: LedgerFilters;
  setFilters: (filters: LedgerFilters) => void;
  feed: Feed;
  me: Me | null;
  me_: string;
  acts: Act[];
  busy: boolean;
  canWrite: boolean;
  perms: { freeze?: string[]; clawback?: string[] } | null;
  code: string;
  officerCall: OfficerCall;
};
type Row = { sourceTime: string; glyph: "source" | "ledger" | "hold" | "check" | "seize"; authority: ReactNode; state?: ReactNode; key: string; at: string; kind: string; group: string; caseId: string | null; account: string | null; tx?: string; live?: boolean; what: ReactNode; sub: ReactNode; notice?: ReactNode; evidence: ReactNode };

const GROUPS = [
  ["all", "All"],
  ["opened", "Opened"],
  ["frozen", "Frozen"],
  ["released", "Released"],
  ["clawed", "Clawed back"],
  ["seized", "Seized"],
] as const;

function Ledger({ feed, me, me_, acts, busy, canWrite, perms, code, scope, officerCall, filters, setFilters }: LedgerProps) {
  const { caseF, acctF, group } = filters;
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [inline, setInline] = useState<{ key: string; mode: "clawback" | "freeze"; value: string; error?: string } | null>(null);
  useReceiptDraft(inline ? `row:${inline.key}:${inline.mode}` : null, () => setInline(null));
  const inlineTrigger = useRef<HTMLButtonElement | null>(null);
  const officer = !!me?.officer && (canWrite || busy);
  const at = feed.read_at;

  const rows = useMemo(() => {
    const cases = new Map(feed.cases.map((c) => [c.case_id, c]));
    const ordered = [...feed.actions].sort((x, y) => (x.id < y.id ? -1 : 1));
    const holds = new Map<string, string>();
    for (const a of ordered) {
      if (a.kind === "frozen") holds.set(`${a.case_id}|${a.account}`, a.id);
      else if (a.kind === "unfrozen" || a.kind === "hold_released") holds.delete(`${a.case_id}|${a.account}`);
    }
    const noticeOf = new Map(feed.notices.map((n) => [n.id, n]));
    const out: Row[] = [];
    for (const c of feed.cases) {
      out.push({
        key: `case-${c.case_id}`, at: c.opened_at + "0", kind: c.status === "open" ? "Opened" : "Closed", group: "opened", caseId: c.case_id, account: null, tx: c.tx,
        what: <>Case {c.case_id}</>, authority: authorityName(c.authority), state: c.status === "open" ? "Open" : "Closed", glyph: "source", sourceTime: c.opened_at,
        sub: <>ref <code title={c.reference_hash}>{short(c.reference_hash, 6, 4)}</code> · by <Addr id={c.officer} me={me_} /></>,
        evidence: <><div className="evidence-meta"><time dateTime={c.opened_at} title={fullUTC(c.opened_at)}>Opened {timeUTC(c.opened_at)}</time></div><Tx hash={c.tx} prefix="Opening receipt" /></>,

      });
    }
    for (const a of ordered) {
      const c = a.case_id ? cases.get(a.case_id) : undefined;
      const auth = authorityName(a.authority ?? c?.authority);
      const n = noticeOf.get(a.id);
      const base = { key: a.id, at: a.at + "1", caseId: a.case_id, account: a.account, tx: a.tx };
      const notice = n && <>Notice to <NoticeRecipients notice={n} /> · <NoticeTiming notice={n} at={at} />{n.rule_source && <> · <SourceLink href={n.rule_source.url}>{n.rule_ref ?? n.rule_source.title}</SourceLink></>}</>;
      const evidence = <><div className="evidence-meta"><time dateTime={a.at} title={fullUTC(a.at)}>{timeUTC(a.at)}</time><span>{a.ledger ? `Ledger ${a.ledger.toLocaleString("en-US")}` : "Ledger event"}</span></div><Tx hash={a.tx} /></>;
      const amount = (v: string | null) => v ? `${units(v)}\u00a0${code}` : "";
      const row = (kind: string, group: string, glyph: Row["glyph"], what: ReactNode, authority: ReactNode, state?: ReactNode, extra?: ReactNode, live = false) =>
        out.push({ ...base, kind, group, glyph, what, authority, state, sub: extra, notice, evidence, live, sourceTime: a.at });
      const inForce = a.kind === "frozen" && holds.get(`${a.case_id}|${a.account}`) === a.id;
      const under = <>{auth} · Case {a.case_id}</>;
      if (a.kind === "frozen") row(inForce ? "Hold in force" : "Frozen", "frozen", "hold", <><Addr id={a.account} me={me_} subject /> frozen</>, under, inForce ? <Status tone="frozen">Hold in force</Status> : undefined, a.balance && `${amount(a.balance)} held`, inForce);
      else if (a.kind === "hold_released") row("Released", "released", "check", <><Addr id={a.account} me={me_} subject /> released</>, under, null, <><span className="measure">{a.remaining_holds ?? "other"} {a.remaining_holds === 1 ? "hold" : "holds"}</span> {a.remaining_holds === 1 ? "remains" : "remain"}</>);
      else if (a.kind === "unfrozen") row("Released", "released", "check", <><Addr id={a.account} me={me_} subject /> released</>, under, null, "Last hold released");
      else if (a.kind === "clawed_back") row("Clawed back", "clawed", "ledger", <>Clawback from <Addr id={a.account} me={me_} /></>, under, undefined, amount(a.amount));
      else if (a.kind === "seized") row("Seized", "seized", "seize", <>Trade {a.trade_id} seized</>, under, undefined, <>{a.amount && <>{amount(a.amount)} burned · </>}Other trades untouched</>);
      else if (a.kind === "authorized") row("Authorized", "other", "check", <><Addr id={a.account} me={me_} subject /> authorized to hold {code}</>, <>By <Addr id={a.officer} me={me_} /></>);
      else row(a.kind.replaceAll("_", " "), "other", "ledger", <><Addr id={a.account} me={me_} /> · {a.kind.replaceAll("_", " ")}</>, auth);

    }
    out.sort((x, y) => (x.at < y.at ? 1 : x.at > y.at ? -1 : 0));
    return out;
  }, [feed, at, me_, code]);

  const openCases = new Set(feed.cases.filter((c) => c.status === "open").map((c) => c.case_id));
  const authOf = new Map(feed.cases.map((c) => [c.case_id, c.authority]));
  const seen = new Set(rows.map((r) => r.tx));
  const shown = rows.filter(
    (r) => (group === "all" || r.group === group) && (!caseF || r.caseId === caseF) && (!acctF || (r.account ?? "").toUpperCase().includes(acctF.trim().toUpperCase())),
  );

  const clearFilters = () => {
    setFilters(allActivity);
    document.getElementById("activity-heading")?.focus();
  };
  const filterCount = Number(!!caseF) + Number(!!acctF) + Number(group !== "all");
  const activeFilters = [caseF && `Case ${caseF}`, acctF && short(acctF), group !== "all" && GROUPS.find(([value]) => value === group)?.[1]].filter(Boolean).join(" · ");

  async function submitInline(e: FormEvent, r: Row) {
    e.preventDefault();
    if (!inline) return;
    const field = (e.currentTarget as HTMLFormElement).querySelector("input");
    if (inline.mode === "clawback") {
      const amount = toStroops(inline.value);
      if (!amount) { field?.focus(); return setInline({ ...inline, error: "Enter an amount above zero, up to 7\u00a0decimals." }); }
      await officerCall(`row:${r.key}:clawback`, `Claw back ${inline.value}\u00a0${code} from ${short(r.account!)} under case ${r.caseId}`, "clawback", { case_id: BigInt(r.caseId!), account: r.account, amount }, refusal(feed, r.caseId, "claw back"));
    } else {
      const account = inline.value.trim();
      if (!isAddress(account)) { field?.focus(); return setInline({ ...inline, error: "Enter a Stellar address (G… or C…)." }); }
      await officerCall(`row:${r.key}:freeze`, `Freeze ${short(account)} under case ${r.caseId}`, "freeze", { case_id: BigInt(r.caseId!), account }, refusal(feed, r.caseId, "freeze"));
    }
  }

  function actions(r: Row) {
    if (!officer || !r.caseId || !openCases.has(r.caseId)) return null;
    const clawOk = perms?.clawback?.includes(authOf.get(r.caseId) ?? "");
    if (r.group === "frozen" && r.live)
      return (
        <>
          <SigningControl origin={`row:${r.key}:release`} className="btn ghost" disabled={busy} onClick={() => officerCall(`row:${r.key}:release`, `Release ${short(r.account!)} from case ${r.caseId}`, "unfreeze", { case_id: BigInt(r.caseId!), account: r.account })}>Release</SigningControl>
          <SigningControl origin={`row:${r.key}:clawback`} className="btn ghost" disabled={busy} title={clawOk ? undefined : "The rule set doesn't list this authority for clawback; the contract will refuse."} onClick={(event) => { inlineTrigger.current = event.currentTarget; setInline({ key: r.key, mode: "clawback", value: "" }); }}>
            Claw back{clawOk ? "" : " (not permitted)"}
          </SigningControl>
        </>
      );
    if (r.group === "opened")
      return (
        <>
          <SigningControl origin={`row:${r.key}:freeze`} className="btn ghost" disabled={busy} onClick={(event) => { inlineTrigger.current = event.currentTarget; setInline({ key: r.key, mode: "freeze", value: "" }); }}>Freeze an account</SigningControl>
          <SigningControl origin={`row:${r.key}:close`} className="btn ghost" disabled={busy} onClick={() => officerCall(`row:${r.key}:close`, `Close case ${r.caseId}`, "close_case", { case_id: BigInt(r.caseId!) })}>Close</SigningControl>
        </>
      );
    return null;
  }

  return (
    <>
      <section className="ledger-work" aria-label="Case activity">
        <header className="activity-title"><h2 id="activity-heading" tabIndex={-1}>Case activity</h2><span className="activity-metrics">{shown[0] && <span className="first-date">{dayUTC(shown[0].sourceTime)} · </span>}{feed.actions.length}&nbsp;deployment events</span>
          <button type="button" className="btn secondary filter-toggle" aria-expanded={filtersOpen} aria-controls="ledger-filters" onClick={() => setFiltersOpen(!filtersOpen)}><Icon name="filter" size={16} />Filters{filterCount > 0 && <span className="filter-count" aria-label={`${filterCount} active`}>{filterCount}</span>}</button>
        </header>
        <section className="filters" id="ledger-filters" data-open={filtersOpen} aria-label="Ledger filters" onKeyDown={(event) => {
          if (event.key === "Escape" && filtersOpen && compactPanel()) {
            setFiltersOpen(false);
            document.querySelector<HTMLButtonElement>(".filter-toggle")?.focus();
          }
        }}>
          <div className="filter-fields">
            <label className="field">
              <span>Case</span>
              <select id="filter-case" name="filter-case" className="input" value={caseF} onChange={(e) => setFilters({ ...filters, caseF: e.target.value })}>
                <option value="">All cases</option>
                {caseF && !feed.cases.some((c) => c.case_id === caseF) && <option value={caseF}>Case {caseF}</option>}
                {feed.cases.map((c) => <option key={c.case_id} value={c.case_id}>Case {c.case_id}</option>)}
              </select>
            </label>
            <label className="field">
              <span>Account</span>
              <input id="filter-account" name="filter-account" className="input mono" placeholder="G… or C…" value={acctF} onChange={(e) => setFilters({ ...filters, acctF: e.target.value })} spellCheck={false} />
            </label>
          </div>
          <fieldset>
            <legend>Event</legend>
            <div className="choices">
              <span id="opening-filter-hint" className="sr-only">Opened includes the opening record of every case, including cases now closed.</span>
              {GROUPS.map(([g, l]) => <button aria-describedby={g === "opened" ? "opening-filter-hint" : undefined} key={g} type="button" className="chip small" aria-pressed={group === g} onClick={() => setFilters({ ...filters, group: g })}>{l}</button>)}
            </div>
          </fieldset>
        </section>
        <section className="activity-list" aria-label="Activity records">
        <ul className="rows">
          {acts.filter((a) => !(a.stage === "done" && a.hash && seen.has(a.hash))).map((a) => <ActRow key={a.id} a={a} />)}
          {shown.map((r, i) => {
            const prefix = `row:${r.key}:`;
            const release = scope(prefix + "release"), clawback = scope(prefix + "clawback");
            const operations = retainReceipts(acts.filter((a) => a.signer === me_ && (a.origin.startsWith(prefix) ||
              (r.live && awaitsReconciliation(a) && !shown.some((o) => a.origin.startsWith(`row:${o.key}:`)) && (scope(a.origin) === release || scope(a.origin) === clawback)))), 1);
            const inlineOrigin = inline?.key === r.key ? `row:${r.key}:${inline.mode}` : undefined;
            return (
            <Fragment key={r.key}>
            {(i === 0 || dayUTC(shown[i - 1].sourceTime) !== dayUTC(r.sourceTime)) && <li className={i === 0 ? "day-divider first-day" : "day-divider"}><strong>{dayUTC(r.sourceTime)}</strong><span className="state-col">Last recorded state</span><span className="evidence-col">Evidence</span></li>}
            <li className="event-row" data-case-record={r.group === "opened" || undefined}>
              <div className="ledger-record"><Icon name={r.glyph} size={18} />
                <div className="decision-cell"><strong>{r.what}</strong><div className="desk-authority">{r.authority}{r.sub && <span className="row-extra">{r.sub}</span>}{r.notice && <span className="row-notice">{r.notice}</span>}</div>
                  {r.sub || r.notice ? <details className="row-details"><summary>{r.authority}<Icon name="chevron" size={14} /><span className="sr-only"> · record details</span></summary><div>{r.sub}{r.notice && <span className="row-notice">{r.notice}</span>}<time dateTime={r.sourceTime}>{fullUTC(r.sourceTime)}</time></div></details> : <div className="mobile-authority">{r.authority}</div>}
                </div>
                <span className="row-state">{r.group === "opened" && <span className="state-label">Last recorded state </span>}{r.state}</span>
                <div className="row-evidence">{r.evidence}</div>
              </div>
              <div className="acts">{actions(r)}</div>
              {inline?.key === r.key && (
                <form className="inline" onSubmit={(e) => submitInline(e, r)}>
                  <label className="field" style={{ flex: "1 1 220px" }}>
                    <span>{inline.mode === "clawback" ? `Amount (${code})` : "Account to freeze"}</span>
                    <input id={`row-${r.key}-${inline.mode}`} name={`row-${r.key}-${inline.mode}`} className={inline.mode === "freeze" ? "input mono" : "input num"} autoFocus aria-invalid={!!inline.error} aria-describedby={inline.error ? "inline-error" : undefined} value={inline.value} onChange={(e) => setInline({ ...inline, value: e.target.value, error: undefined })} inputMode={inline.mode === "clawback" ? "decimal" : "text"} spellCheck={false} />
                  </label>
                  <SigningControl origin={`row:${r.key}:${inline.mode}`} className={`btn ${inline.mode === "clawback" ? "destructive" : ""}`} disabled={busy}>{inline.mode === "clawback" ? "Claw back" : "Freeze"} · sign in Freighter</SigningControl>
                  <button type="button" className="btn ghost" onClick={() => { setInline(null); inlineTrigger.current?.focus(); }}>Cancel</button>
                  {inlineOrigin && <LocalOperation origin={inlineOrigin} />}
                  {inline.error && <span id="inline-error" role="alert" className="err" style={{ flexBasis: "100%" }}>{inline.error}</span>}
                </form>
              )}
              {operations.filter((a) => !inlineOrigin || scope(a.origin) !== scope(inlineOrigin)).map((a) => <LocalOperation key={a.id} origin={a.origin} />)}
            </li></Fragment>
          );})}
          {shown.length === 0 && <li className="empty">{rows.length ? <>No events match {activeFilters || "these filters"}. <button className="btn secondary" onClick={clearFilters}>Clear filters</button></> :
            feed.source === "empty" ? "The watcher feed is unavailable." : <>No case activity recorded.{officer && <> <button className="btn secondary" onClick={focusAction}>Open a case</button></>}</>}</li>}
        </ul>
        <p className="note">Events from this deployment, read by the watcher. Your own actions appear at the top as they run.</p>
        </section>
      </section>
    </>
  );
}

/* ---------- Dock: connect, onboard, open a case ---------- */

type DockProps = {
  meError: string;
  feed: Feed;
  wallet: ReturnType<typeof useWallet>["wallet"];
  onTestnet: boolean;
  me: Me | null;
  me_: string;
  run: Run;
  canWrite: boolean;
  perms: { freeze?: string[]; clawback?: string[] } | null;
  rules: string;
  officerCall: OfficerCall;
  busy: boolean;
  cf: string;
};

function focusAction() {
  const trigger = document.querySelector<HTMLButtonElement>("#actions .panel-toggle");
  if (trigger?.getAttribute("aria-expanded") === "false") trigger.click();
  else document.querySelector<HTMLElement>("#action-fields :is(select,input,textarea,button):not([disabled])")?.focus();
}

const compactPanelQuery = "(max-width: 1199px)";
const compactPanel = () => window.matchMedia(compactPanelQuery).matches;
const desktopPanel = () => false;
function subscribeToPanelWidth(change: () => void) {
  const media = window.matchMedia(compactPanelQuery);
  media.addEventListener("change", change);
  return () => media.removeEventListener("change", change);
}

function ActionPanel({ title, children, gate = false, primary = !gate, expandOnCompact = false, expandOnDesktop = true }: {
  title: string; children: ReactNode; gate?: boolean; primary?: boolean; expandOnCompact?: boolean; expandOnDesktop?: boolean;
}) {
  const compact = useSyncExternalStore(subscribeToPanelWidth, compactPanel, desktopPanel);
  const [manual, setManual] = useState<{ compact: boolean; title: string; expanded: boolean } | null>(null);
  const expanded = manual?.compact === compact && manual.title === title ? manual.expanded : compact ? expandOnCompact : expandOnDesktop;
  const body = useRef<HTMLDivElement>(null);
  const toggle = useRef<HTMLButtonElement>(null);
  const focusOnOpen = useRef(false);

  useLayoutEffect(() => {
    if (expanded && focusOnOpen.current && body.current) {
      const first = body.current.querySelector<HTMLElement>("input:not([disabled]), select:not([disabled]), textarea:not([disabled])") ?? body.current.querySelector<HTMLElement>("button:not([disabled]), a[href]");
      (first ?? body.current).focus();
    } else if (!expanded && body.current?.contains(document.activeElement)) {
      toggle.current?.focus();
    }
    focusOnOpen.current = false;
  }, [expanded]);

  return (
    <section id="actions" className="workspace-action" aria-labelledby="action-heading" data-primary={primary && !expanded || undefined}>
      <div className="operation-sticky" onKeyDown={(event) => {
        if (event.key === "Escape" && expanded && compact) { setManual({ compact, title, expanded: false }); toggle.current?.focus(); }
      }}><div className="action-heading">
        <h2 id="action-heading">{title}</h2>
        <button ref={toggle} type="button" className="panel-toggle" aria-label={expanded ? `Collapse ${title}` : title} aria-expanded={expanded} aria-controls="action-fields" onClick={() => {
          focusOnOpen.current = !expanded;
          setManual({ compact, title, expanded: !expanded });
        }}><Icon name="chevron" /></button>
      </div>
      <div className="action-body" id="action-fields" ref={body} tabIndex={-1} hidden={!expanded} onClickCapture={() => {
        // Once an operator uses an automatically opened receipt, keep its result in view.
        if (expanded && !(manual?.compact === compact && manual.title === title && manual.expanded)) {
          setManual({ compact, title, expanded: true });
        }
      }}>{children}</div></div>
    </section>
  );
}

function Gate({ title, children, expandOnCompact = true, expandOnDesktop = true }: { title: string; children: ReactNode; expandOnCompact?: boolean; expandOnDesktop?: boolean }) {
  return <ActionPanel title={title} gate expandOnCompact={expandOnCompact} expandOnDesktop={expandOnDesktop}>{children}</ActionPanel>;
}

function Dock({ feed, wallet, onTestnet, me, meError, me_, run, canWrite, perms, rules, officerCall, busy, cf }: DockProps) {
  const [auth, setAuth] = useState<string>("CourtOrder");
  const [ref, setRef] = useState("");
  const [hashed, setHashed] = useState({ text: "", hex: "" });
  const [accounts, setAccounts] = useState("");
  const [holder, setHolder] = useState("");
  const [error, setError] = useState("");
  const [invalid, setInvalid] = useState("");
  const [holderError, setHolderError] = useState("");
  useReceiptDraft("ledger-case", () => { setRef(""); setAccounts(""); });
  useReceiptDraft("ledger-holder", () => setHolder(""));
  const caseSubmitted = useSubmittedAction("ledger-case");
  const holderSubmitted = useSubmittedAction("ledger-holder");
  const roleSubmitted = useSubmittedAction("ledger-officer");

  const hash = hashed.text && hashed.text === ref.trim() ? hashed.hex : "";
  const onRef = (v: string) => {
    setRef(v);
    const t = v.trim();
    if (t) sha256(t).then((h) => setHashed({ text: t, hex: toHex(h) }));
  };

  if (wallet.state === "checking") return <Gate title="Wallet"><p className="hint">Looking for Freighter…</p></Gate>;
  if (wallet.state === "missing")
    return (
      <Gate title="Freighter not found" expandOnCompact={false}>
        <p>Install the Freighter extension, create or import an account, switch it to Testnet, then reload this page.</p>
      </Gate>
    );
  if (wallet.state === "disconnected")
    return (
      <Gate title="Connect a testnet wallet" expandOnCompact={!!wallet.error}>
        <p>Freighter signs your case and trade transactions on Stellar Testnet. The demo service handles funding and role grants.</p>
        {wallet.error && <p className="err" role="alert">{wallet.error}</p>}
      </Gate>
    );
  if (!onTestnet) return <Gate title="Switch to Testnet"><p>Freighter is on {wallet.network || "another network"}. Open its settings, pick Testnet, and this panel unlocks.</p></Gate>;
  if (!me) return <Gate title={meError ? "Account unavailable" : "Reading your account"}><p className="hint">{meError || "Reading the contracts…"}</p></Gate>;
  if (!me.exists)
    return (
      <Gate title="Account not funded">
        <p><span className="mono">{short(me_)}</span> doesn&rsquo;t exist on testnet yet. Friendbot sends it test XLM for fees.</p>
        <SigningControl origin="ledger-fund" className="btn wide" disabled={busy} onClick={() => run("ledger-fund", "Fund with Friendbot", async () => { await demo("friendbot", me_); }, true)}>Fund with Friendbot</SigningControl><LocalOperation origin="ledger-fund" />
      </Gate>
    );
  if (!me.officer)
    return (
      <Gate title="Take the officer role" expandOnCompact={roleSubmitted} expandOnDesktop={roleSubmitted}>
        <p>Officers open cases and act under them. On this demo the admin&rsquo;s <span className="measure">2-of-3 multisig</span> grants your wallet the role on request, standing in for the issuer&rsquo;s compliance desk.</p>
        <SigningControl origin="ledger-officer" className="btn wide" disabled={busy} onClick={() => run("ledger-officer", "Grant this wallet the demo officer role", async () => { const j = await demo("officer", me_); return { hash: j.hash, ledger: j.ledger }; }, true)}>
          Take the demo officer role
        </SigningControl>
        <LocalOperation origin="ledger-officer" /><LocalOperation origin="ledger-fund" /><p className="hint">Holders can onboard and trade from the Escrow tab without it.</p>
      </Gate>
    );

  const list = accounts.split(/[\s,]+/).filter(Boolean);
  const may = [perms?.freeze?.includes(auth) && "freeze", perms?.clawback?.includes(auth) && "claw back"].filter(Boolean);

  async function open(e: FormEvent) {
    e.preventDefault();
    if (caseSubmitted) return;
    setError("");
    const invalidField = (id: string, message: string) => { setInvalid(id); setError(message); document.getElementById(id)?.focus(); };
    if (!ref.trim()) return invalidField("case-reference", "Name the order or document this case acts on.");
    const bad = list.find((a) => !isAddress(a));
    if (bad) return invalidField("case-accounts", `${short(bad)} isn't a Stellar address.`);
    const unique = [...new Set(list)];
    if (unique.length > 20) return invalidField("case-accounts", "List at most 20\u00a0accounts per case.");
    const caseId = BigInt(Math.floor(Date.now() / 1000));
    const args = { officer: me_, case_id: caseId, authority: authority(auth), reference_hash: await sha256(ref.trim()) };
    await run("ledger-case", `Open case ${caseId}${unique.length ? ` and freeze ${unique.length}\u00a0${unique.length === 1 ? "account" : "accounts"}` : ""}`, (on, _note, sign) =>
      unique.length
        ? invoke(cf, "open_case_and_freeze", { ...args, accounts: unique }, me_, sign, CF_ERR, on)
        : invoke(cf, "open_case", args, me_, sign, CF_ERR, on), false, unique.length ? refusal(feed, null, "freeze", auth) : undefined,
    );
  }

  return (
    <ActionPanel title="Open a case" expandOnCompact={caseSubmitted || holderSubmitted}>
      <LocalOperation origin="ledger-fund" /><LocalOperation origin="ledger-officer" />
      <form aria-labelledby="action-heading" onSubmit={open} noValidate>
        <label className="field">
          <span>Authority</span>
          <select id="case-authority" name="case-authority" className="input" value={auth} onChange={(e) => setAuth(e.target.value)}>
            {AUTHORITIES.map((a) => <option key={a} value={a}>{authorityName(a)}</option>)}
          </select>
          <span className="hint">{may.length ? `May ${may.join(" and ")} under the ${rules} rule set.` : `Not listed for any action under the ${rules} rule set; the contract will refuse.`}</span>
        </label>
        <label className="field">
          <span>Order reference</span>
          <input id="case-reference" name="case-reference" aria-invalid={!!error && invalid === "case-reference"} aria-describedby={error && invalid === "case-reference" ? "reference-help case-error" : "reference-help"} className="input" value={ref} onChange={(e) => onRef(e.target.value)} placeholder="Order or directive number" />
          <span className="hint" id="reference-help">Your browser hashes this text with <span className="measure">SHA-256</span>. Only the hash goes on chain. You must verify the order, authority and target.{hash && <> <code title={hash}>{short(hash, 6, 4)}</code></>}</span>
        </label>
        <label className="field">
          <span>Accounts to freeze (<span className="measure">up to 20</span>)</span>
          <textarea id="case-accounts" name="case-accounts" rows={3} aria-invalid={!!error && invalid === "case-accounts"} aria-describedby={error && invalid === "case-accounts" ? "case-error" : undefined} className="input" value={accounts} onChange={(e) => setAccounts(e.target.value)} placeholder="One G… or C… address per line" spellCheck={false} />
          <span className="hint">{list.length ? `${list.length}\u00a0listed. They freeze in the same transaction.` : "Leave empty to open the case without freezing."}</span>
        </label>
        <p className="hint sep">A confirmed reportable freeze starts the notice clock at ledger time.</p>
        {error && <p id="case-error" className="err" role="alert">{error}</p>}
        <SigningControl origin="ledger-case" className="btn wide" disabled={!canWrite}>{list.length ? "Open case and freeze" : "Open case"} · sign in Freighter <Icon name="external" size={16} /></SigningControl>
        <LocalOperation origin="ledger-case" reserve />
      </form>
      <form aria-label="Authorize a holder"
        className="sep"
        onSubmit={async (e) => {
          e.preventDefault();
          setHolderError("");
          if (!StrKey.isValidEd25519PublicKey(holder.trim())) { document.getElementById("holder-account")?.focus(); return setHolderError("Enter a G… account to authorize."); }
          await officerCall("ledger-holder", `Authorize ${short(holder.trim())} to hold the token`, "authorize", { account: holder.trim() });
        }}
      >
        <label className="field">
          <span>Authorize a holder</span>
          <input id="holder-account" name="holder-account" className="input mono" aria-invalid={!!holderError} aria-describedby={holderError ? "holder-error" : undefined} value={holder} onChange={(e) => setHolder(e.target.value)} placeholder="G…" spellCheck={false} />
          <span className="hint">The account needs a trustline first. Frozen accounts are refused.</span>
        </label>
        {holderError && <p id="holder-error" className="err" role="alert">{holderError}</p>}
        <SigningControl origin="ledger-holder" className="btn secondary" disabled={!canWrite}>Authorize · sign in Freighter</SigningControl>
        <LocalOperation origin="ledger-holder" reserve />
      </form>
    </ActionPanel>
  );
}

/* ---------- Escrow ---------- */

type EscrowProps = {
  feed: Feed;
  me: Me | null;
  me_: string;
  acts: Act[];
  canWrite: boolean;
  code: string;
  esc: string;
  cf: string;
  run: DockProps["run"];
  busy: boolean;
  wallet: string;
  onTestnet: boolean;
};

const EXPIRIES = [
  ["120", "2 minutes (to try a refund)"],
  ["3600", "1 hour"],
  ["86400", "1 day"],
  ["259200", "3 days"],
  ["518400", "6 days"],
] as const;

function Escrow({ feed, me, me_, acts, canWrite, code, esc, cf, run, busy, wallet, onTestnet }: EscrowProps) {
  const [buyer, setBuyer] = useState("");
  const [amount, setAmount] = useState("");
  const [secs, setSecs] = useState("3600");
  const [error, setError] = useState("");
  const [tradeInvalid, setTradeInvalid] = useState("");
  useReceiptDraft("escrow-open", () => setAmount(""));
  const tradeSubmitted = useSubmittedAction("escrow-open");
  const [seize, setSeize] = useState<{ trade: string; caseId: string } | null>(null);
  useReceiptDraft(seize ? `trade:${seize.trade}:seize` : null, () => setSeize(null));
  const at = feed.read_at;
  const trades = [...feed.trades].sort((x, y) => Number(y.trade_id) - Number(x.trade_id));
  const openCases = feed.cases.filter((c) => c.status === "open");
  const seen = new Set(feed.trades.map((t) => t.tx));

  const release = (t: Trade) =>
    run(`trade:${t.trade_id}:release`, `Release trade ${t.trade_id} to ${short(t.buyer)}`, async (on, note, sign) => {
      const r = await fetch("/api/attest", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ tradeId: t.trade_id }) });
      const j = await r.json();
      if (!r.ok) throw new ChainError(j.error ?? "The attester refused.");
      note(<>Identity checks from the rule set · {j.checks.map((check: { field: string; result: string }, index: number) =>
        <Fragment key={check.field}>{index > 0 && ", "}<code>{check.field}</code> {check.result}</Fragment>
      )}. The attester signed this trade&rsquo;s release message.</>);
      return invoke(esc, "release", { trade_id: BigInt(t.trade_id), attestation: fromHex(j.attestation), signature: fromHex(j.signature) }, me_, sign, ESC_ERR, on);
    });

  async function openTrade(e: FormEvent) {
    e.preventDefault();
    if (tradeSubmitted) return;
    setError("");
    const invalidField = (id: string, message: string) => { setTradeInvalid(id); setError(message); document.getElementById(id)?.focus(); };
    const b = buyer.trim();
    if (!StrKey.isValidEd25519PublicKey(b)) return invalidField("trade-buyer", "Enter the buyer's G… address.");
    if (b === me_) return invalidField("trade-buyer", "The buyer must be another account.");
    const v = toStroops(amount);
    if (!v) return invalidField("trade-amount", "Enter an amount above zero, up to 7\u00a0decimals.");
    if (me && v > me.balance) return invalidField("trade-amount", `That's more than your ${units(String(me.balance))}\u00a0${code}.`);
    const expiry = BigInt(Math.floor(Date.now() / 1000) + Number(secs));
    await run("escrow-open", `Lock ${amount}\u00a0${code} in escrow for ${short(b)}`, (on, _note, sign) => invoke(esc, "open_trade", { seller: me_, buyer: b, amount: v, expiry }, me_, sign, ESC_ERR, on));
  }

  const step = (origin: string, ok: boolean, next: boolean, action: ReactNode) => (
    <>{!ok && next && action}<LocalOperation origin={origin} /></>
  );
  const ready = wallet === "ready" && onTestnet && !!me;

  return (
    <>
      <section className="account-panel" aria-label="Your account">
        <h2 className="sr-only">Your account</h2>
        {wallet !== "ready" ? (
          <>
            <p className="hint">Connect Freighter on Testnet to onboard and trade.</p>
          </>
        ) : !onTestnet ? (
          <p className="hint">Switch Freighter to Testnet.</p>
        ) : !me ? (
          <p className="hint">Reading the contracts…</p>
        ) : (
          <div className="checklist">
            <div className="balance-summary"><div><span>Balance</span><strong>{units(String(me.balance))}&nbsp;{code}</strong></div>
              <b className="holder-auth"><Icon name={me.authorized ? "check" : "hold"} size={16} />{me.authorized ? "Authorized" : "Not authorized"}</b>
            </div>
            <div className="account-prerequisites"><span>{me.exists ? "Funded with test XLM" : "Test XLM funding required"}</span><span>{me.trustline ? `${code} trustline established` : `${code} trustline required`}</span></div>
            <div className="account-recovery">
            {step("escrow-fund", me.exists, true,
              <SigningControl origin="escrow-fund" className="btn ghost" disabled={busy} onClick={() => run("escrow-fund", "Fund with Friendbot", async () => { await demo("friendbot", me_); }, true)}>Fund with Friendbot</SigningControl>)}
            {step("escrow-trust", me.trustline, me.exists,
              <SigningControl origin="escrow-trust" className="btn ghost" disabled={!canWrite} onClick={() => run("escrow-trust", `Add the ${code} trustline`, async (on, _note, sign) => {
                on("simulating");
                const xdr = await trustlineXdr(me_, feed.deployments[0].asset);
                on("signing");
                const s = await sign(xdr);
                return submit(s.signedTxXdr, on);
              })}>Add trustline</SigningControl>)}
            {step("escrow-token", me.authorized && me.balance > BigInt(0), me.trustline,
              <SigningControl origin="escrow-token" className="btn ghost" disabled={!canWrite} onClick={() => run("escrow-token", "Request test RBK", async () => {
                const j = await demo("rbk", me_);
                const last = j.steps?.at(-1);
                return { hash: last?.hash, what: last?.label ?? "Test RBK request complete. No transaction needed." };
              }, true)}>Get 20&nbsp;test&nbsp;{code}</SigningControl>)}
            </div>
            <p className="hint">Moving {code} requires holder authorization. Escrow checks the seller&rsquo;s {code} authorization before release.</p>
          </div>
        )}
      </section>
      <ActionPanel title="Open a trade" primary={ready && !!me?.authorized} expandOnCompact={tradeSubmitted}>
        <form aria-labelledby="action-heading" onSubmit={openTrade} noValidate>
          <label className="field">
            <span>Buyer</span>
            <input id="trade-buyer" name="trade-buyer" aria-invalid={!!error && tradeInvalid === "trade-buyer"} aria-describedby={error && tradeInvalid === "trade-buyer" ? "trade-error" : undefined} className="input mono" value={buyer} onChange={(e) => setBuyer(e.target.value)} placeholder="G…" spellCheck={false} />
            <span className="hint">The release pays this account, so it needs an authorized trustline.</span>
          </label>
          <label className="field">
            <span>Amount ({code})</span>
            <input id="trade-amount" name="trade-amount" aria-invalid={!!error && tradeInvalid === "trade-amount"} aria-describedby={error && tradeInvalid === "trade-amount" ? "trade-error" : undefined} className="input num" value={amount} onChange={(e) => setAmount(e.target.value)} inputMode="decimal" placeholder="5" />
            {me && <span className="hint">Balance <span className="measure">{units(String(me.balance))} {code}</span></span>}
          </label>
          <label className="field">
            <span>Expires in</span>
            <select id="trade-expiry" name="trade-expiry" className="input" value={secs} onChange={(e) => setSecs(e.target.value)}>
              {EXPIRIES.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
            </select>
            <span className="hint">At most <span className="measure">7 days</span>. After expiry anyone can refund it to you.</span>
          </label>
          {error && <p className="err" id="trade-error" role="alert">{error}</p>}
          <SigningControl origin="escrow-open" className="btn wide" disabled={!canWrite || !me?.authorized}>Lock {amount ? `${amount}\u00a0${code}` : code} in escrow · sign in Freighter <Icon name="external" size={16} /></SigningControl>
          <LocalOperation origin="escrow-open" reserve />
          {me && !me.authorized && <p className="hint">Finish account onboarding first.</p>}
        </form>
      </ActionPanel>
      <section className="trade-work" aria-label="Trades">
        <header className="trade-heading"><h2>Trades</h2>
          <p className="hint">Anyone can submit an attested release or an expired refund. Only an officer can seize.</p>
        </header>
        {acts.filter((a) => !(a.stage === "done" && a.hash && seen.has(a.hash))).length > 0 && (
          <ul className="rows recent-actions">
            {retainReceipts(acts.filter((a) => !(a.stage === "done" && a.hash && seen.has(a.hash))), 3).map((a) => <ActRow key={a.id} a={a} />)}
          </ul>
        )}
        <div className="scroll-x">
          <table className="grid-trades" aria-label="Escrow trades">
            <thead>
              <tr><th>Trade</th><th>Seller</th><th>Buyer</th><th style={{ textAlign: "right" }}>Amount ({code})</th><th>Expiry / settlement</th><th>Status</th><th className="receipt-column">Receipt / actions</th></tr>
            </thead>
            <tbody>
              {trades.map((t) => {
                const operations = retainReceipts(acts.filter((a) => a.signer === me_ && a.origin.startsWith(`trade:${t.trade_id}:`)), 1);
                const seizeOrigin = `trade:${t.trade_id}:seize`;
                const expiryAt = Number(t.expiry) * 1000;
                const left = expiryAt - at;
                const expired = left <= 0;
                const status = t.status === "open" && expired ? "expired" : t.status;
                const seizing = seize?.trade === t.trade_id;
                return (
                  <Fragment key={t.trade_id}>
                  <tr>
                    <td data-label="Trade" className="num">{t.trade_id}</td>
                    <td data-label="Seller"><Addr id={t.seller} me={me_} /></td>
                    <td data-label="Buyer"><Addr id={t.buyer} me={me_} /></td>
                    <td data-label={`Amount (${code})`} className="num" style={{ textAlign: "right" }}>{units(t.amount)}</td>
                    <td data-label={t.status === "open" ? "Expiry" : "Settlement"}>{t.status === "open" ?
                      <time dateTime={Number.isFinite(expiryAt) ? new Date(expiryAt).toISOString() : undefined} title={fullUTC(expiryAt)}><span className="measure">{expired ? `${span(left)} ago` : `in ${span(left)}`}</span></time> :
                      t.updated_at && Number.isFinite(Date.parse(t.updated_at)) ? <time dateTime={t.updated_at}>{dayUTC(t.updated_at)}<br />{timeUTC(t.updated_at)}</time> : "Settlement time unavailable"}</td>
                    <td data-label="Status"><span className="trade-state">{status === "seized" && <Icon name="seize" size={14} />}{status.charAt(0).toUpperCase() + status.slice(1)}</span></td>
                    <td className="receipt-cell" data-label={t.status === "open" ? "Receipt / actions" : "Receipt"}>
                      {t.tx && <a className="trade-tx" href={explorer.tx(t.tx)} aria-label={`Inspect ${t.status === "open" ? "opening" : "settlement"} transaction ${short(t.tx, 6, 4)} for trade ${t.trade_id}`} title={t.tx} target="_blank" rel="noreferrer"><code className="link-text">{short(t.tx, 6, 4)}</code><Icon name="external" size={14} /></a>}
                      {t.status === "open" && ready && (
                        <div style={{ display: "flex", gap: 8, justifyContent: "flex-end" }}>
                          {!expired && !seizing && <SigningControl origin={`trade:${t.trade_id}:release`} className="btn ghost" disabled={!canWrite} onClick={() => release(t)}>Attest and release</SigningControl>}
                          {expired && <SigningControl origin={`trade:${t.trade_id}:refund`} className="btn ghost" disabled={!canWrite} onClick={() => run(`trade:${t.trade_id}:refund`, `Refund trade ${t.trade_id} to the seller`, (on, _note, sign) => invoke(esc, "refund", { trade_id: BigInt(t.trade_id) }, me_, sign, ESC_ERR, on))}>Refund</SigningControl>}
                          {me?.officer && (seizing ? (
                            <button className="btn ghost" onClick={() => { setSeize(null); requestAnimationFrame(() => document.getElementById(`seize-${t.trade_id}`)?.focus()); }}>Cancel</button>
                          ) : (
                            <SigningControl origin={`trade:${t.trade_id}:seize`} className="btn ghost" disabled={!canWrite || openCases.length === 0} title={openCases.length ? undefined : "Open a case first"} id={`seize-${t.trade_id}`} onClick={() => setSeize({ trade: t.trade_id, caseId: "" })}>Seize</SigningControl>
                          ))}
                        </div>
                      )}
                    </td>
                  </tr>
                  {seizing && seize && (
                    <tr>
                      <td colSpan={7} style={{ textAlign: "right" }}>
                        <form className="seize-form" onSubmit={async (e) => {
                          e.preventDefault();
                          if (!seize.caseId) return;
                          await run(`trade:${t.trade_id}:seize`, `Seize trade ${t.trade_id} under case ${seize.caseId}`, (on, _note, sign) => invoke(cf, "seize", { officer: me_, case_id: BigInt(seize.caseId), escrow: esc, trade_id: BigInt(t.trade_id) }, me_, sign, CF_ERR, on), false, refusal(feed, seize.caseId, "seize escrow"));
                        }}>
                          <select id={`seize-case-${t.trade_id}`} name={`seize-case-${t.trade_id}`} autoFocus className="input" aria-label="Case to seize under" value={seize.caseId} onChange={(e) => setSeize({ ...seize, caseId: e.target.value })}>
                            <option value="">Pick an open case</option>
                            {openCases.map((c) => <option key={c.case_id} value={c.case_id}>Case {c.case_id} · {authorityName(c.authority)}</option>)}
                          </select>
                          <SigningControl origin={`trade:${t.trade_id}:seize`} className="btn destructive" disabled={!canWrite || !seize.caseId}>Seize trade {t.trade_id}</SigningControl>
                          <LocalOperation origin={seizeOrigin} />
                        </form>
                      </td>
                    </tr>
                  )}
                  {operations.filter((a) => !seizing || a.origin !== seizeOrigin).map((a) => <tr key={a.id}><td colSpan={7}><LocalOperation origin={a.origin} /></td></tr>)}
                  </Fragment>
                );
              })}
              {trades.length === 0 && <tr><td colSpan={7} className="empty">No trades on this deployment yet.</td></tr>}
            </tbody>
          </table>
        </div>
      </section>
    </>
  );
}

/* ---------- Rule sets ---------- */

function Rules({ feed, acts, activeJurisdiction }: { feed: Feed; acts: Act[]; activeJurisdiction: string }) {
  return (
    <section className="rules-work" aria-label="Rule-set entries">
      {!!acts.length && <ul className="rows recent-actions" aria-label="Recent wallet actions">
        {retainReceipts(acts, 3).map((a) => <ActRow key={a.id} a={a} />)}
      </ul>}
      <p className="hint" style={{ maxWidth: "48em" }}>
        The contracts read their authority lists from the deployed rule set; the watcher reads the notice rules. Every entry carries its legal reference and source.
      </p>
      {feed.rule_sets.map((r) => (
        <section key={r.jurisdiction} className="card" aria-label={r.name}>
          <div style={{ display: "flex", gap: 12, alignItems: "baseline", flexWrap: "wrap" }}>
            <h2>{r.name}</h2>
            <Status tone={r.deployed ? "neutral" : "pending"}>{r.deployed ? "Deployed on testnet" : "Pending"}</Status>
            <span className="hint">Sources checked {r.checked}</span>
          </div>
          {r.jurisdiction === activeJurisdiction && <p className="rule-context">Active rule set · <b>{r.name} ({r.jurisdiction})</b></p>}
          <div className="entries">
            {Object.entries(r.entries).map(([k, e]) => (
              <div key={k} className="entry">
                <div>
                  <code>{k}</code>
                  {e.ref && <div className="mono muted">{e.ref}</div>}
                </div>
                <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
                  {e.value === null ? <p>Pending operating rules</p> : typeof e.value === "string" || typeof e.value === "number" ? <p>{String(e.value)}</p> :
                    <details className="rule-raw"><summary>Inspect rule-set JSON</summary><pre>{JSON.stringify(e.value, null, 2)}</pre></details>}
                  {e.note && <p className="small muted">{e.note}</p>}
                  {e.source && <SourceLink href={e.source.url}>{e.source.title}</SourceLink>}
                </div>
              </div>
            ))}
          </div>
        </section>
      ))}
    </section>
  );
}

