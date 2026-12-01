import assert from "node:assert/strict";
import test from "node:test";
import { Account, Contract, Networks, StrKey, TransactionBuilder } from "@stellar/stellar-sdk";
import { UNKNOWN_RBK_STEP, awaitsReconciliation, boundedLookup, demoTokenStep, holdActionScopes, CONFIRMATION_TIMEOUT, FAILED_ON_CHAIN, latestForAction, receiptAfterError, receiptAfterLookup, restoreSubmitted, retainReceipts, submittedReceipts, trackSignedEnvelope, updateSubmitted } from "../app/app/receipt-state.ts";

const hash = "36f60b6e".repeat(8);

test("a polling error retains the hash from submission, including when the thrown error has no hash", () => {
  const progress = { stage: "confirming", hash };
  for (const message of [CONFIRMATION_TIMEOUT, "The RPC transport disconnected.", "TRY_AGAIN_LATER", "You declined the request in your wallet."]) {
    assert.deepEqual(receiptAfterError(progress, { message }), { stage: "status_unknown", hash });
  }
  assert.deepEqual(receiptAfterError({ stage: "server" }, { message: CONFIRMATION_TIMEOUT, hash }), { stage: "status_unknown", hash });
});

test("a definitive failed ledger result stays failed and a confirmed receipt survives a refresh error", () => {
  assert.deepEqual(receiptAfterError({ stage: "confirming", hash }, { message: FAILED_ON_CHAIN }), { stage: "failed", hash });
  assert.deepEqual(receiptAfterError({ stage: "done", hash }, { message: "Feed unavailable" }), { stage: "done", hash });
});

test("pre-submission failures retain their distinct outcomes", () => {
  assert.deepEqual(receiptAfterError({ stage: "submitting" }, { message: "Submission refused" }), { stage: "failed" });
  assert.deepEqual(receiptAfterError({ stage: "submitting", hash: "a".repeat(64) }, { message: "The account sequence moved on. Try again." }), { stage: "failed" });
  assert.deepEqual(receiptAfterError({ stage: "signing" }, { message: "You declined the request in your wallet." }), { stage: "declined" });
  assert.deepEqual(receiptAfterError({ stage: "simulating" }, { message: "Contract refused the call", code: 5 }), { stage: "void" });
});

test("a status check only resolves a definite ledger result", () => {
  const confirmed = receiptAfterLookup({ status: "SUCCESS", ledger: 6012345 });
  assert.equal(confirmed.stage, "done");
  assert.equal(confirmed.ledger, 6012345);
  const failed = receiptAfterLookup({ status: "FAILED", ledger: 6012346 });
  assert.equal(failed.stage, "failed");
  assert.equal(failed.error, FAILED_ON_CHAIN);
  assert.deepEqual(receiptAfterLookup({ status: "NOT_FOUND" }), { stage: "status_unknown", lookupNote: "The testnet RPC has no record of it." });
  assert.deepEqual(receiptAfterLookup(null), { stage: "status_unknown", lookupNote: "Could not read the transaction status." });
});

test("the original signer keeps their unresolved action when other receipts fill the history", () => {
  const unknown = { id: 1, signer: "A", origin: "ledger-case", stage: "status_unknown", hash };
  const otherSigner = { id: 2, signer: "B", origin: "ledger-case", stage: "done" };
  const history = retainReceipts([otherSigner, ...Array.from({ length: 12 }, (_, i) => ({
    id: 3 + i, signer: "A", origin: "ledger-holder", stage: "done",
  })), unknown], 12);
  assert.equal(latestForAction(history, "A", "ledger-case"), unknown);
  assert.equal(awaitsReconciliation(unknown), true);
  assert.equal(awaitsReconciliation(latestForAction(history, "B", "ledger-case")), false);
  assert.equal(awaitsReconciliation(latestForAction(history, "A", "ledger-holder")), false);
  assert.equal(awaitsReconciliation({ ...unknown, allowNew: true }), false);
  const funding = { ...unknown, origin: "escrow-fund" };
  assert.equal(latestForAction([funding], "A", "ledger-fund"), funding);
});

test("only outstanding submissions are restored after a tab reload, including an interrupted poll", () => {
  const receipt = { id: 1, origin: "ledger-case", signer: "A", what: "Open case 101", hash, server: false };
  const queued = submittedReceipts([
    { ...receipt, stage: "confirming", detail: "transient detail" },
    { ...receipt, id: 2, stage: "status_unknown", server: true },
    { ...receipt, id: 3, stage: "done" },
    { ...receipt, id: 4, stage: "status_unknown", allowNew: true },
    { ...receipt, id: 5, stage: "failed" },
    { ...receipt, id: 6, hash: undefined, stage: "simulating" },
  ]);
  assert.deepEqual(queued, [receipt, { ...receipt, id: 2, server: true }]);
  const restored = restoreSubmitted(JSON.stringify([...queued, { id: "broken" }]));
  assert.deepEqual(restored, queued.map((entry) => ({ ...entry, stage: "status_unknown" })));
  assert.ok(restored.every(awaitsReconciliation));
  for (const bad of [null, "broken json", "null", "42"]) assert.deepEqual(restoreSubmitted(bad), []);
});

test("a poll finishing after navigation cannot erase a newer submission or reinstate an explicitly cleared one", () => {
  const data = new Map();
  const storage = { getItem: (k) => data.get(k) ?? null, setItem: (k, v) => data.set(k, v), removeItem: (k) => data.delete(k) };
  const first = { id: 1, origin: "ledger-case", signer: "A", what: "Open case 101", hash, server: false };
  const second = { ...first, id: 2, what: "Open case 202", hash: "a".repeat(64) };
  updateSubmitted(storage, "testnet", [], [first]);
  updateSubmitted(storage, "testnet", [first], []); // The operator explicitly started a new action.
  updateSubmitted(storage, "testnet", [], [second]);
  updateSubmitted(storage, "testnet", [first], [first]); // Former poll timed out.
  updateSubmitted(storage, "testnet", [first], []); // Former poll got a terminal result.
  assert.deepEqual(JSON.parse(storage.getItem("testnet")), [second]);
  updateSubmitted(storage, "testnet", [second], []);
  assert.equal(storage.getItem("testnet"), null);
});

test("the signed hash survives a dropped submission response and reload before confirmation starts", () => {
  const entry = { id: 1, origin: "escrow-trust", signer: "A", what: "Add trustline", server: false, hash };
  for (const stage of ["signing", "submitting"]) {
    const progress = { stage, hash };
    assert.deepEqual(receiptAfterError(progress, { message: "Transport disconnected" }), { stage: "status_unknown", hash });
    assert.deepEqual(submittedReceipts([{ ...entry, ...progress }]), [entry]);
  }
});

test("one stalled RPC read releases its status check at 15 seconds", async (t) => {
  t.mock.timers.enable({ apis: ["setTimeout"] });
  let calls = 0;
  let settle;
  const lookup = boundedLookup(() => {
    calls++;
    return new Promise((resolve) => { settle = resolve; });
  });
  t.mock.timers.tick(15_000);
  assert.equal(await lookup, null);
  settle({ status: "SUCCESS", ledger: 2 }); // Cannot overwrite the timed-out outcome.
  assert.equal(await lookup, null);
  assert.equal(calls, 1);
  assert.equal(await boundedLookup(async () => { throw Error("offline"); }), null);
});

test("the RBK receipt names only the grant step identified by the actual envelope", () => {
  const id = (byte) => StrKey.encodeContract(new Uint8Array(32).fill(byte));
  const [cf, token, unrelated] = [1, 2, 3].map(id);
  function envelope(contract, method) {
    const source = StrKey.encodeEd25519PublicKey(new Uint8Array(32));
    return new TransactionBuilder(new Account(source, "1"), { fee: "100", networkPassphrase: Networks.TESTNET })
      .addOperation(new Contract(contract).call(method)).setTimeout(0).build().toEnvelope();
  }
  assert.equal(demoTokenStep(envelope(cf, "authorize"), cf, token), "Holder authorization by the demo officer");
  assert.equal(demoTokenStep(envelope(token, "transfer"), cf, token), "Test RBK transfer from the demo faucet");
  for (const unknown of [undefined, "invalid", envelope(unrelated, "transfer"), envelope(token, "authorize")]) {
    assert.equal(demoTokenStep(unknown, cf, token), UNKNOWN_RBK_STEP);
  }
  const previous = { id: 1, origin: "escrow-token", what: "Authorize this account and send 20 test RBK", signer: "A", hash, server: true };
  assert.equal(restoreSubmitted(JSON.stringify([previous]))[0].what, UNKNOWN_RBK_STEP);
});

test("a saved historical freeze-row action guards the latest occurrence for the same hold only", () => {
  const first = { id: "100", kind: "frozen", jurisdiction: "J", case_id: "1", account: "holder" };
  const scope = holdActionScopes([first, { ...first, id: "101", kind: "hold_released" }, { ...first, id: "102" }, { ...first, id: "103", case_id: "2" }]);
  const saved = { id: 1, signer: "A", origin: "row:100:clawback", stage: "status_unknown" };
  assert.equal(latestForAction([saved], "A", "row:102:clawback", scope), saved);
  assert.equal(latestForAction([saved], "A", "row:102:release", scope), undefined);
  assert.equal(latestForAction([saved], "A", "row:103:clawback", scope), undefined);
  assert.equal(latestForAction([saved], "B", "row:102:clawback", scope), undefined);
});

test("the signer records the testnet envelope digest before returning the original wallet result", async () => {
  const account = StrKey.encodeEd25519PublicKey(new Uint8Array(32));
  const contract = new Contract(StrKey.encodeContract(new Uint8Array(32).fill(1)));
  const envelope = new TransactionBuilder(new Account(account, "1"), { fee: "100", networkPassphrase: Networks.TESTNET })
    .addOperation(contract.call("authorize")).setTimeout(0).build();
  const walletResult = { signedTxXdr: envelope.toXDR(), signerAddress: account };
  const expected = Buffer.from(envelope.hash()).toString("hex");
  const options = { address: account, networkPassphrase: Networks.TESTNET };
  const events = [];
  const sign = trackSignedEnvelope(async (xdr, opts) => {
    assert.equal(xdr, walletResult.signedTxXdr);
    assert.equal(opts, options);
    events.push("wallet returned");
    return walletResult;
  }, Networks.TESTNET, (digest) => events.push(Buffer.from(digest).toString("hex")));
  assert.equal(await sign(walletResult.signedTxXdr, options), walletResult);
  assert.deepEqual(events, ["wallet returned", expected]);
  const decline = trackSignedEnvelope(async () => { throw Error("declined"); }, Networks.TESTNET, () => assert.fail("no envelope was returned"));
  await assert.rejects(decline(walletResult.signedTxXdr, options), /declined/);
});
