"use client";
import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { WalletButton, checkWallet, useWallet } from "./wallet";
import {
  methods,
  type OfficerRequest,
  type DeploymentChoice,
  type Prepared,
  type Method,
} from "../lib/officer-types";
import { label, shortHash } from "../lib/records";
const hex = (bytes: Uint8Array) =>
  Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
const initial: OfficerRequest = {
  method: "open_case_and_freeze",
  contract: "",
  officer: "",
  caseId: "",
  subjects: "",
  authority: "",
  commitment: "",
  holdId: "",
  amount: "",
};
export default function Officer({
  choices,
  enabled,
}: {
  choices: DeploymentChoice[];
  enabled: boolean;
}) {
  const [form, setForm] = useState(initial),
    [prepared, setPrepared] = useState<Prepared | null>(null),
    [signed, setSigned] = useState(""),
    [pending, setPending] = useState(false),
    [message, setMessage] = useState(""),
    [sent, setSent] = useState(""),
    [confirmed, setConfirmed] = useState(false);
  const { address: wallet } = useWallet();
  const router = useRouter(),
    d = choices.find((x) => x.id === form.contract) ?? choices[0],
    method = form.method,
    opening = method === "open_case_and_freeze" || method === "open_case",
    allowed = d
      ? method === "open_case_and_freeze"
        ? d.freeze
        : d.authorities
      : [];
  function field(key: keyof OfficerRequest, v: string) {
    setForm((prev) => ({ ...prev, [key]: v }));
    setPrepared(null);
    setSigned("");
    setMessage("");
    setSent("");
    setConfirmed(false);
  }
  async function run(fn: () => Promise<void>) {
    setPending(true);
    setMessage("");
    try {
      await fn();
    } catch (e) {
      setMessage(e instanceof Error ? e.message : "The wallet request failed.");
    } finally {
      setPending(false);
    }
  }
  if (!enabled || !d)
    return (
      <section id="officer" className="paper-card lower">
        <h2>Officer actions</h2>
        <p className="card-intro">
          {!enabled
            ? "Signing requires a healthy live testnet watcher."
            : "No verified v2 deployment matches this watcher."}
        </p>
        <Link className="text-link" href="/#contracts">Interact with a live testnet contract ↗</Link>
      </section>
    );
  const prepare = () =>
    run(async () => {
      setPrepared(null);
      setSigned("");
      setSent("");
      setConfirmed(false);
      const r = await fetch("/api/prepare", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...form,
          officer: form.officer || wallet,
          contract: d.id,
          authority: allowed.includes(form.authority)
            ? form.authority
            : (allowed[0] ?? ""),
        }),
      });
      const result = await r.json().catch(() => ({}));
      if (!r.ok)
        throw new Error(result.error || "Could not prepare the transaction.");
      setPrepared(result);
    });
  const sign = () =>
    run(async () => {
      if (!prepared) return;
      const [{ signTransaction }, { Networks, TransactionBuilder }] =
        await Promise.all([
          import("@stellar/freighter-api"),
          import("@stellar/stellar-sdk"),
        ]);
      const input = signed.trim() || prepared.xdr;
      if (
        hex(TransactionBuilder.fromXDR(input, Networks.TESTNET).hash()) !==
        prepared.hash
      )
        throw new Error("The envelope differs from the prepared action.");
      await checkWallet(wallet);
      const res = await signTransaction(input, {
        networkPassphrase: Networks.TESTNET,
        address: wallet,
      });
      if (res.error || !res.signedTxXdr)
        throw new Error(res.error?.message ?? "Wallet declined the signature.");
      setSigned(res.signedTxXdr);
      setMessage(
        "Wallet signature added. Collect the officer account’s remaining signature.",
      );
    });
  const submit = () =>
    run(async () => {
      if (!prepared) return;
      const { Networks, TransactionBuilder, rpc } =
        await import("@stellar/stellar-sdk");
      const tx = TransactionBuilder.fromXDR(signed.trim(), Networks.TESTNET);
      if ("innerTransaction" in tx || hex(tx.hash()) !== prepared.hash)
        throw new Error(
          "The signed envelope differs from the prepared action.",
        );
      if (new Set(tx.signatures.map((s) => JSON.stringify(s.hint))).size < 2)
        throw new Error(
          "Collect two distinct officer signatures before submitting.",
        );
      const server = new rpc.Server(prepared.rpcUrl);
      if ((await server.getNetwork()).passphrase !== Networks.TESTNET)
        throw new Error("The RPC endpoint is not Stellar testnet. Nothing was sent.");
      const r = await server.sendTransaction(tx);
      if (r.status !== "PENDING" && r.status !== "DUPLICATE")
        throw new Error(
          "Testnet declined the signed envelope (" +
            r.status +
            "). Check signatures, balance and expiry.",
        );
      setSent(r.hash);
      setMessage("Submitted to testnet. Waiting for ledger confirmation.");
      const receipt = await server.pollTransaction(r.hash, { attempts: 24 });
      if (receipt.status !== "SUCCESS")
        throw new Error(
          receipt.status === "FAILED"
            ? "The transaction failed on chain."
            : "Confirmation is pending. Check the transaction link before retrying.",
        );
      setConfirmed(true);
      setMessage(
        "Confirmed at ledger " +
          receipt.ledger +
          ". Refresh history after the watcher indexes the notice.",
      );
      router.refresh();
    });
  return (
    <section id="officer" className="paper-card lower">
      <div className="section-title">
        <h2>Officer actions</h2>
        <span className="micro">Stellar testnet</span>
      </div>
      <p className="card-intro">
        Prepare the order, review its transaction and collect the officer
        account’s signatures.
      </p>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          void prepare();
        }}
      >
        <fieldset disabled={pending}>
          <div className="form-grid">
            <label>
              Deployment
              <select
                value={d.id}
                onChange={(e) => field("contract", e.target.value)}
              >
                {choices.map((x) => (
                  <option key={x.id} value={x.id}>
                    {x.jurisdiction} · {shortHash(x.id)}
                  </option>
                ))}
              </select>
            </label>
            <label>
              Action
              <select
                value={method}
                onChange={(e) => field("method", e.target.value as Method)}
              >
                {Object.entries(methods).map(([k, v]) => (
                  <option key={k} value={k}>
                    {v}
                  </option>
                ))}
              </select>
            </label>
            <label>
              Officer account
              <input
                required
                value={form.officer || wallet}
                placeholder="G… public account"
                onChange={(e) => field("officer", e.target.value.trim())}
              />
            </label>
            <label>
              Case number
              <input
                required
                inputMode="numeric"
                pattern="[0-9]+"
                value={form.caseId}
                onChange={(e) => field("caseId", e.target.value)}
              />
            </label>
            {opening && (
              <>
                <label>
                  Authority
                  <select
                    value={
                      allowed.includes(form.authority)
                        ? form.authority
                        : (allowed[0] ?? "")
                    }
                    onChange={(e) => field("authority", e.target.value)}
                  >
                    {allowed.map((a) => (
                      <option value={a} key={a}>
                        {label(a)}
                      </option>
                    ))}
                  </select>
                </label>
                <label>
                  Order commitment
                  <input
                    required
                    pattern="[a-fA-F0-9]{64}"
                    placeholder="SHA-256 of the redacted, nonce-bearing order"
                    value={form.commitment}
                    onChange={(e) => field("commitment", e.target.value.trim())}
                  />
                  <small>
                    Exclude personal data before hashing. Use a fresh random
                    nonce for each order.
                  </small>
                </label>
              </>
            )}
            {method !== "close_case" && (
              <label>
                {opening ? "Subject accounts" : "Subject account"}
                <textarea
                  required
                  rows={2}
                  placeholder={
                    opening
                      ? "One public account per line"
                      : "G… public account"
                  }
                  value={form.subjects}
                  onChange={(e) => field("subjects", e.target.value)}
                />
              </label>
            )}
            {method === "unfreeze" && (
              <label>
                Original hold case number
                <input
                  required
                  pattern="[0-9]+"
                  value={form.holdId}
                  onChange={(e) => field("holdId", e.target.value)}
                />
              </label>
            )}
            {method === "clawback" && (
              <label>
                Amount in base units
                <input
                  required
                  pattern="[1-9][0-9]*"
                  value={form.amount}
                  onChange={(e) => field("amount", e.target.value)}
                />
              </label>
            )}
          </div>
          <div className="actions">
            <button type="submit" className="control dark">
              Prepare transaction
            </button>
            <WalletButton />
          </div>
        </fieldset>
      </form>
      {prepared && (
        <div className="review">
          <h3>Review and sign</h3>
          <dl className="kv">
            <dt>Transaction hash</dt>
            <dd className="mono">{prepared.hash}</dd>
            <dt>Verified policy</dt>
            <dd className="mono">{prepared.policy}</dd>
          </dl>
          <label>
            Prepared transaction XDR
            <textarea readOnly rows={3} value={prepared.xdr} />
          </label>
          <label>
            Signed transaction XDR
            <textarea
              rows={3}
              disabled={pending || confirmed}
              value={signed}
              placeholder="Paste the fully co-signed testnet envelope"
              onChange={(e) => setSigned(e.target.value)}
            />
          </label>
          {!wallet && (
            <p className="card-intro">
              Connect Freighter to add a wallet signature, or paste an
              envelope signed elsewhere.
            </p>
          )}
          <div className="actions">
            {wallet && (
              <button
                type="button"
                className="control"
                disabled={pending || confirmed}
                onClick={sign}
              >
                Add Freighter signature
              </button>
            )}
            <button
              type="button"
              className="control dark"
              disabled={!signed.trim() || pending || confirmed}
              onClick={submit}
            >
              Submit signed transaction
            </button>
          </div>
        </div>
      )}
      <p aria-live="polite" className="feedback">
        {pending && !message ? "Working…" : message}
      </p>
      {sent && (
        <a
          className="text-link"
          href={"https://stellar.expert/explorer/testnet/tx/" + sent}
          target="_blank"
          rel="noreferrer"
        >
          View submitted transaction ↗
        </a>
      )}
    </section>
  );
}
