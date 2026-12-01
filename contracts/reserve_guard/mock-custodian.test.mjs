import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { test } from "node:test";
import { reserveBytes, signReport, verifyGuard } from "./mock-custodian.mjs";
const require = createRequire(new URL("../../packages/watcher/package.json", import.meta.url));
const { Address, Keypair, Networks, hash, nativeToScVal, xdr } = require("@stellar/stellar-sdk");

const address = (byte) => Address.contract(Buffer.alloc(32, byte)).toString();
const contract = address(0xe6), token = address(0xaa), caseFreeze = address(0xcb);
const signer = Keypair.random(), governor = Keypair.random().publicKey(), minter = Keypair.random().publicKey();
const observedAt = 1700000000n, epoch = 1, maxAge = 30n, network = Networks.TESTNET;
function input(amount) {
  return { network, contract, token, amount, observedAt, epoch, maxAge, ledgerTime: observedAt + maxAge,
    activeKey: signer.rawPublicKey(), previous: { observed_at: observedAt - 1n, amount: 50n, epoch },
    expectedMessage: reserveBytes(hash(Buffer.from(network)), contract, token, amount, observedAt, epoch) };
}

test("raw reserve XDR matches the approved cross-language vector", () => {
  const bytes = reserveBytes(Buffer.alloc(32), contract, token, 123456789n, observedAt, epoch);
  assert.equal(bytes.length, 188);
  assert.equal(Buffer.from(hash(bytes)).toString("hex"), "450ece86ba717dd75d3e805ee6f83dc4d73810aa599b55ac6cc13b58a45e478d");
});

test("signs a newer zero-reserve report at the inclusive age boundary and labels the signature", () => {
  const report = input(0n);
  const signature = signReport(report, signer);
  assert.deepEqual(Object.keys(signature).sort(), ["attestation", "mock", "signature"]);
  assert.equal(signature.mock, true);
  assert.equal(signature.attestation, report.expectedMessage.toString("hex"));
  assert(signer.verify(report.expectedMessage, Buffer.from(signature.signature, "hex")));
});

test("rejects stale, future, nonmonotonic, oversized and domain-mismatched observations", () => {
  const report = input(123n);
  for (const change of [{ network: Networks.PUBLIC }, { ledgerTime: observedAt + maxAge + 1n },
    { ledgerTime: observedAt - 1n }, { previous: { observed_at: observedAt } }, { amount: -1n },
    { amount: 1n << 127n }, { observedAt: 1n << 64n }, { activeKey: null }, { activeKey: Keypair.random().rawPublicKey() },
    { epoch: 0 }, { epoch: epoch + 1 }, { contract: token }, { token: contract }, { expectedMessage: Buffer.alloc(188) }]) {
    assert.throws(() => signReport({ ...report, ...change }, signer));
  }
});

const keyHex = Buffer.from(signer.rawPublicKey()).toString("hex"), policyHash = "33".repeat(32), wasm = "55".repeat(32);
function guardFixture(ratio) {
  const policy = { jurisdiction: "TEST", policy_hash: policyHash, min_reserve_bps: { value: ratio } };
  const initial = { admin: governor, token, minter, max_age_secs: String(maxAge), custodian_key: keyHex };
  const deployment = { policy_hash: policyHash, jurisdiction: "TEST", contracts: { case_freeze: caseFreeze },
    constructors: { reserve_guard: initial }, wasm_hashes: { reserve_guard: wasm } };
  const storage = Object.entries({ Admin: new Address(governor).toScVal(), Token: new Address(token).toScVal(),
    Minter: new Address(minter).toScVal(), CaseFreeze: new Address(caseFreeze).toScVal(), PolicyHash: nativeToScVal(Buffer.from(policyHash, "hex")),
    MinReserveBps: ratio === null ? nativeToScVal(null) : nativeToScVal(ratio, { type: "u32" }),
    MaxAgeSecs: nativeToScVal(maxAge, { type: "u64" }) }).map(([name, val]) => ({ key: xdr.ScVal.scvVec([nativeToScVal(name, { type: "symbol" })]), val }));
  const instance = { storage, executable: { type: "contractExecutableWasm", value: { value: Buffer.from(wasm, "hex") } } };
  return { deployment, policy, instance };
}

test("attestation preflight permits observation for a pending rule and pins immutable configuration", () => {
  for (const ratio of [null, 10000]) {
    const { deployment, policy, instance } = guardFixture(ratio);
    verifyGuard(deployment, policy, instance, epoch, signer.rawPublicKey());
    assert.throws(() => verifyGuard(deployment, { ...policy, min_reserve_bps: { value: 1 } }, instance, epoch, signer.rawPublicKey()));
    assert.throws(() => verifyGuard(deployment, policy, instance, epoch, Keypair.random().rawPublicKey()));
    verifyGuard(deployment, policy, instance, epoch + 1, Keypair.random().rawPublicKey());
    const emptyAtCreation = structuredClone(deployment);
    emptyAtCreation.constructors.reserve_guard.custodian_key = null;
    verifyGuard(emptyAtCreation, policy, instance, 1, Keypair.random().rawPublicKey());
    for (const change of [{ contracts: { case_freeze: token } }, { wasm_hashes: { reserve_guard: policyHash } },
      { policy_hash: wasm }, { jurisdiction: "OTHER" }, ...[ { max_age_secs: "5" }, { token: contract },
        { minter: governor }, { admin: minter } ].map((c) => ({ constructors: { reserve_guard: { ...deployment.constructors.reserve_guard, ...c } } }))]) {
      assert.throws(() => verifyGuard({ ...deployment, ...change }, policy, instance, epoch, signer.rawPublicKey()));
    }
  }
});
