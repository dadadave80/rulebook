"use client";

import { useState } from "react";
import type { DeploymentChoice } from "../lib/officer-types";
import { shortHash } from "../lib/records";
import { checkWallet, useWallet, WalletButton } from "./wallet";

const RPC = "https://soroban-testnet.stellar.org";
const explorer = "https://stellar.expert/explorer/testnet/";
const countries: Record<string, string> = { NG: "Nigeria", GH: "Ghana" };
type Operation = "policy_hash" | "get_case" | "receipt";
type Review = { xdr: string; fee: string; address: string; contract: string };
type ReadResult = { result: unknown; ledger: number };

export default function ContractConsole({
  choices,
}: {
  choices: DeploymentChoice[];
}) {
  const { address } = useWallet();
  const [contractId, setContractId] = useState(choices[0]?.id ?? "");
  const [method, setMethod] = useState<Operation>("policy_hash");
  const [caseId, setCaseId] = useState("1");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [result, setResult] = useState<ReadResult | null>(null);
  const [review, setReview] = useState<Review | null>(null);
  const [txHash, setTxHash] = useState("");
  const selected = choices.find((item) => item.id === contractId);
  const activeReview =
    review?.address === address && review.contract === contractId
      ? review
      : null;

  function reset() {
    setResult(null);
    setMessage("");
    setReview(null);
    setTxHash("");
  }

  async function execute() {
    if (!selected || busy) return;
    reset();
    setBusy(true);
    try {
      if (method !== "receipt") {
        const params = new URLSearchParams({ contract: selected.id, method });
        if (method === "get_case") params.set("caseId", caseId);
        const response = await fetch("/api/contract?" + params, {
          cache: "no-store",
        });
        const payload = await response.json().catch(() => null);
        if (!response.ok || !payload)
          throw new Error(payload?.error || "Testnet read failed. Please retry.");
        setResult(payload);
        return;
      }

      await checkWallet(address);
      const {
        BASE_FEE,
        Contract,
        Networks,
        TransactionBuilder,
        rpc,
        scValToNative,
      } = await import("@stellar/stellar-sdk");
      const server = new rpc.Server(RPC);
      const network = await server.getNetwork();
      if (network.passphrase !== Networks.TESTNET)
        throw new Error("The RPC returned a different network.");
      const account = await server.getAccount(address).catch(() => {
        throw new Error(
          "Could not load this account. Fund it with testnet XLM and try again.",
        );
      });
      const unsigned = new TransactionBuilder(account, {
        fee: BASE_FEE,
        networkPassphrase: Networks.TESTNET,
      })
        .addOperation(new Contract(selected.id).call("policy_hash"))
        .setTimeout(180)
        .build();
      const sim = await server.simulateTransaction(unsigned);
      if (
        !rpc.Api.isSimulationSuccess(sim) ||
        rpc.Api.isSimulationRestore(sim) ||
        !sim.result
      )
        throw new Error(
          "Testnet could not simulate this policy call. Try again after verifying the deployment.",
        );
      const bytes = scValToNative(sim.result.retval) as Uint8Array;
      const digest = Array.from(bytes, (b) =>
        b.toString(16).padStart(2, "0"),
      ).join("");
      if (digest !== selected.policy)
        throw new Error("This policy differs from the deployed manifest.");
      const prepared = rpc.assembleTransaction(unsigned, sim).build();
      setReview({
        xdr: prepared.toXDR(),
        fee: prepared.fee,
        address,
        contract: selected.id,
      });
    } catch (e) {
      setMessage(
        e instanceof TypeError
          ? "Could not reach Stellar testnet. Check your connection and retry."
          : e instanceof Error
            ? e.message
            : "Could not reach Stellar testnet.",
      );
    } finally {
      setBusy(false);
    }
  }

  async function signAndSubmit() {
    if (!activeReview || busy) return;
    setBusy(true);
    setMessage("");
    let sent = false;
    try {
      await checkWallet(address);
      const [{ signTransaction }, { Networks, TransactionBuilder, rpc }] =
        await Promise.all([
          import("@stellar/freighter-api"),
          import("@stellar/stellar-sdk"),
        ]);
      const signature = await signTransaction(activeReview.xdr, {
        address,
        networkPassphrase: Networks.TESTNET,
      });
      if (signature.error || !signature.signedTxXdr)
        throw new Error(
          signature.error?.message || "Freighter declined the signature.",
        );
      const signed = TransactionBuilder.fromXDR(
        signature.signedTxXdr,
        Networks.TESTNET,
      );
      const expected = TransactionBuilder.fromXDR(
        activeReview.xdr,
        Networks.TESTNET,
      ).hash();
      if (
        "innerTransaction" in signed ||
        !signed.signatures.length ||
        signed.source !== address ||
        !signed.hash().every((byte, i) => byte === expected[i])
      )
        throw new Error(
          "The signed envelope differs from the transaction you reviewed.",
        );
      const server = new rpc.Server(RPC);
      const hash = Array.from(expected, (b) =>
        b.toString(16).padStart(2, "0"),
      ).join("");
      setReview(null);
      setTxHash(hash);
      sent = true;
      const submission = await server.sendTransaction(signed);
      if (
        submission.status !== "PENDING" &&
        submission.status !== "DUPLICATE"
      ) {
        sent = false;
        setTxHash("");
        throw new Error(
          "Testnet declined the transaction (" +
            submission.status +
            "). Review a new receipt to retry.",
        );
      }
      setMessage("Submitted. Waiting for the ledger…");
      const receipt = await server.pollTransaction(hash, { attempts: 20 });
      if (receipt.status === "SUCCESS")
        setMessage(
          "Policy receipt confirmed at ledger " +
            receipt.ledger.toLocaleString() +
            ".",
        );
      else if (receipt.status === "FAILED")
        setMessage(
          "The transaction failed on chain. Inspect the receipt for details.",
        );
      else
        setMessage(
          "Confirmation is pending. Check the transaction in Stellar Explorer.",
        );
    } catch (e) {
      setMessage(
        sent
          ? "Confirmation is unavailable. Check the transaction before retrying."
          : e instanceof Error
            ? e.message
            : "Could not sign the transaction.",
      );
    } finally {
      setBusy(false);
    }
  }

  return (
    <section
      className="contract-card"
      id="contracts"
      aria-labelledby="console-title"
    >
      <div className="contract-card-head">
        <h2 id="console-title">Contract console</h2>
        <span className="contract-network">
          <i />
          Testnet
        </span>
      </div>
      {selected ? (
        <>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              void execute();
            }}
          >
            <fieldset disabled={busy}>
              <label>
                Deployment
                <select
                  value={contractId}
                  onChange={(e) => {
                    reset();
                    setContractId(e.target.value);
                  }}
                >
                  {choices.map((c) => (
                    <option key={c.id} value={c.id}>
                      {countries[c.jurisdiction] ?? c.jurisdiction} · Case
                      contract
                    </option>
                  ))}
                </select>
              </label>
              <label>
                Operation
                <select
                  value={method}
                  onChange={(e) => {
                    reset();
                    setMethod(e.target.value as Operation);
                  }}
                >
                  <option value="policy_hash">Read policy hash</option>
                  <option value="get_case">Look up a case</option>
                  <option value="receipt">Sign a policy receipt</option>
                </select>
              </label>
              {method === "get_case" && (
                <label>
                  Case number
                  <input
                    required
                    inputMode="numeric"
                    pattern="[0-9]{1,20}"
                    maxLength={20}
                    value={caseId}
                    onChange={(e) => {
                      reset();
                      setCaseId(e.target.value);
                    }}
                  />
                </label>
              )}
              {method === "receipt" && (
                <p className="contract-hint">
                  Record a policy read on Stellar using your testnet wallet. A
                  network fee applies.
                </p>
              )}
              <div className="contract-run">
                {method === "receipt" && !address ? (
                  <WalletButton />
                ) : (
                  <button
                    type="submit"
                    className="contract-submit"
                    disabled={busy}
                  >
                    {busy
                      ? "Working…"
                      : method === "receipt"
                        ? "Review transaction"
                        : "Run contract call"}{" "}
                    <span aria-hidden="true">↗</span>
                  </button>
                )}
                <a
                  href={explorer + "contract/" + selected.id}
                  target="_blank"
                  rel="noreferrer"
                  title={selected.id}
                >
                  {shortHash(selected.id)} ↗
                </a>
              </div>
            </fieldset>
          </form>
          <div aria-live="polite">
            {result && (
              <div className="contract-result">
                <strong>
                  Testnet result · Ledger {result.ledger.toLocaleString()}
                </strong>
                <pre tabIndex={0}>
                  {result.result === null
                    ? "Case not found."
                    : typeof result.result === "string"
                      ? result.result
                      : JSON.stringify(result.result, null, 2)}
                </pre>
              </div>
            )}
            {activeReview && (
              <div className="contract-result">
                <strong>Review policy_hash call on Stellar testnet</strong>
                <p>
                  Payer <code>{address}</code>
                </p>
                <p>
                  Contract <code>{selected.id}</code>
                </p>
                <p>
                  Maximum fee{" "}
                  <b>
                    {(Number(activeReview.fee) / 1e7).toFixed(7)} testnet XLM
                  </b>
                </p>
                <button
                  type="button"
                  className="contract-submit"
                  disabled={busy}
                  onClick={() => void signAndSubmit()}
                >
                  Sign and submit
                </button>
              </div>
            )}
            {(message || txHash) && (
              <div
                className="contract-result"
                role={/confirmed|Submitted/.test(message) ? "status" : "alert"}
              >
                {message}{" "}
                {txHash && (
                  <a
                    href={explorer + "tx/" + txHash}
                    target="_blank"
                    rel="noreferrer"
                  >
                    View transaction ↗
                  </a>
                )}
              </div>
            )}
          </div>
        </>
      ) : (
        <p className="contract-hint">
          Verified deployment details are unavailable. Refresh to reconnect.
        </p>
      )}
    </section>
  );
}
