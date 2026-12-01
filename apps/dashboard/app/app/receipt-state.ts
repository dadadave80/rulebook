import type { Sign, Stage } from "@/lib/stellar";
import { Address, Networks, TransactionBuilder } from "@stellar/stellar-sdk";

export const FAILED_ON_CHAIN = "The transaction failed on chain.";
export const CONFIRMATION_TIMEOUT = "The network hasn't confirmed the transaction yet. Check it on the explorer.";

const SUBMISSION_REFUSED = ["Submission refused", "The account sequence moved on.", "Not enough XLM to pay the fee."];

export function trackSignedEnvelope(sign: Sign, passphrase: string, record: (digest: Uint8Array) => void): Sign {
  return async (...args) => {
    const signed = await sign(...args);
    record(TransactionBuilder.fromXDR(signed.signedTxXdr, passphrase).hash());
    return signed;
  };
}

export type ReceiptProgress = { stage: Stage | "server" | "done"; hash?: string };
type ReceiptError = { message: string; code?: number; hash?: string };
type Outcome = "done" | "status_unknown" | "failed" | "declined" | "void";

export function receiptAfterError(progress: ReceiptProgress, error: ReceiptError): { stage: Outcome; hash?: string } {
  const hash = progress.hash ?? error.hash;
  if (progress.stage === "done") return { stage: "done", hash };
  if (error.message === FAILED_ON_CHAIN) return { stage: "failed", hash };
  // Stellar Core rejected the envelope outright, so it will never reach a ledger.
  if (SUBMISSION_REFUSED.some((m) => error.message.startsWith(m))) return { stage: "failed" };
  if (hash) return { stage: "status_unknown", hash };
  if (progress.stage === "simulating" && error.code !== undefined) return { stage: "void" };
  if (error.message === "You declined the request in your wallet.") return { stage: "declined" };
  return { stage: "failed" };
}

type LedgerLookup = { status: "SUCCESS" | "FAILED"; ledger: number } | { status: "NOT_FOUND" };

export function receiptAfterLookup(result: LedgerLookup | null) {
  if (result?.status === "SUCCESS") return { stage: "done" as const, ledger: result.ledger, error: undefined, lookupNote: undefined };
  if (result?.status === "FAILED") return { stage: "failed" as const, ledger: result.ledger, error: FAILED_ON_CHAIN, lookupNote: undefined };
  return {
    stage: "status_unknown" as const,
    lookupNote: result?.status === "NOT_FOUND" ? "The testnet RPC has no record of it." : "Could not read the transaction status.",
  };
}

export async function boundedLookup<T>(read: () => Promise<T>, timeoutMs = 15_000): Promise<T | null> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    return await Promise.race([read(), new Promise<null>((resolve) => { timer = setTimeout(() => resolve(null), timeoutMs); })]);
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

// A failed two-step grant returns only the hash of the interrupted step.
export const UNKNOWN_RBK_STEP = "One transaction in the test RBK request (authorization or transfer)";
export function demoTokenStep(envelope: Parameters<typeof TransactionBuilder.fromXDR>[0] | undefined, caseContract: string, token: string) {
  if (!envelope) return UNKNOWN_RBK_STEP;
  try {
    const ops = TransactionBuilder.fromXDR(envelope, Networks.TESTNET).operations;
    const op = ops[0];
    if (ops.length !== 1 || op.type !== "invokeHostFunction" || op.func.type !== "hostFunctionTypeInvokeContract") return UNKNOWN_RBK_STEP;
    const call = op.func.invokeContract;
    const contract = Address.fromScAddress(call.contractAddress).toString();
    const method = call.functionName.toString();
    if (contract === caseContract && method === "authorize") return "Holder authorization by the demo officer";
    if (contract === token && method === "transfer") return "Test RBK transfer from the demo faucet";
    return UNKNOWN_RBK_STEP;
  } catch { return UNKNOWN_RBK_STEP; }
}

type ActionLock = { origin: string; signer: string; stage: string; allowNew?: boolean };

// The two funding buttons submit the same service request for this signer.
export function actionScope(origin: string) {
  return origin === "escrow-fund" ? "ledger-fund" : origin;
}

export function holdActionScopes(events: { kind: string; id: string; case_id: string | null; account: string | null; jurisdiction: string }[]) {
  const keys = new Map<string, string>();
  for (const e of events) {
    if (e.kind !== "frozen" || !e.case_id || !e.account) continue;
    for (const verb of ["release", "clawback"]) {
      keys.set(`row:${e.id}:${verb}`, `hold:${e.jurisdiction}:${e.case_id}:${e.account}:${verb}`);
    }
  }
  return (origin: string) => keys.get(origin) ?? actionScope(origin);
}

export function awaitsReconciliation(act?: Pick<ActionLock, "stage" | "allowNew">) {
  return act?.stage === "status_unknown" && !act.allowNew;
}

export function latestForAction<T extends ActionLock>(actions: T[], signer: string, origin: string, scope = actionScope) {
  return actions.find((a) => a.signer === signer && scope(a.origin) === scope(origin));
}

export function retainReceipts<T extends Pick<ActionLock, "stage" | "allowNew">>(actions: T[], limit: number) {
  return actions.filter((a, i) => i < limit || awaitsReconciliation(a));
}

type Submission = { id: number; origin: string; signer: string; what: string; server: boolean; hash: string };

// Reloading after submission also interrupts the in-flight confirmation poll.
export function submittedReceipts(acts: (Omit<Submission, "hash"> & ActionLock & { hash?: string })[]): Submission[] {
  return acts.flatMap(({ id, origin, signer, what, server, hash, stage, allowNew }) =>
    hash && (stage === "signing" || stage === "submitting" || stage === "confirming" || awaitsReconciliation({ stage, allowNew }))
      ? [{ id, origin, signer, what, server, hash }] : []);
}

export function restoreSubmitted(raw: string | null): (Submission & { stage: "status_unknown" })[] {
  if (!raw) return [];
  try {
    const entries: unknown = JSON.parse(raw);
    if (!Array.isArray(entries)) return [];
    return entries.flatMap((entry) => {
      if (!entry || typeof entry !== "object") return [];
      const { id, origin, signer, what, server, hash } = entry;
      if (!Number.isSafeInteger(id) || id < 1 || typeof server !== "boolean" ||
          ![origin, signer, what, hash].every((s) => typeof s === "string" && s.length > 0)) return [];
      return [{ id, origin, signer, what: origin === "escrow-token" ? UNKNOWN_RBK_STEP : what, server, hash, stage: "status_unknown" as const }];
    });
  } catch {
    return [];
  }
}

// A poll from a previous mount may finish after this tab has submitted another action.
// Apply only the changed locks so that old poll cannot clear a newer receipt.
export function updateSubmitted(storage: Storage, key: string, before: Submission[], after: Submission[]) {
  const same = (a: Submission, b: Submission) => a.hash === b.hash && a.signer === b.signer && a.origin === b.origin;
  const added = after.filter((a) => !before.some((b) => same(a, b)));
  const removed = before.filter((b) => !after.some((a) => same(a, b)));
  if (!added.length && !removed.length) return;
  const saved = submittedReceipts(restoreSubmitted(storage.getItem(key)));
  const next = [...added, ...saved.filter((s) => !added.some((a) => same(a, s)) && !removed.some((r) => same(r, s)))];
  if (next.length) storage.setItem(key, JSON.stringify(next));
  else storage.removeItem(key);
}
