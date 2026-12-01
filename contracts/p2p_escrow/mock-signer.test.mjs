import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { test } from "node:test";
import { checkPolicy, releaseBytes, signMock, verifyDeployment, verifyGovernor } from "./mock-signer.mjs";
const require = createRequire(new URL("../../packages/watcher/package.json", import.meta.url));
const { Address, Keypair, Networks, hash } = require("@stellar/stellar-sdk");

const address = (byte) => Address.contract(Buffer.alloc(32, byte)).toString();
const contract = address(0xe5), buyer = address(0xb0), token = address(0xaa);
const trade = { status: "Open", buyer, amount: 123456789n, expiry: 1700000000n };
const signer = Keypair.fromRawEd25519Seed(Buffer.alloc(32, 7));
const [deployment] = JSON.parse(readFileSync(new URL("./evidence/testnet-v2/manifest.json", import.meta.url)));
const source = readFileSync(new URL("../../" + deployment.rules, import.meta.url));
const original = JSON.parse(source);
const policyName = original.jurisdiction.toLowerCase() + ".json";

function policy(value) {
  const rule = structuredClone(original);
  rule.p2p_identity_check.value = value;
  delete rule.p2p_identity_check.citations;
  return Buffer.from(JSON.stringify(rule));
}

test("matches the approved binary v2 release vector", () => {
  const message = releaseBytes(Buffer.alloc(32), contract, 1n, buyer, trade.amount, token, trade.expiry, 1);
  assert.equal(message.length, 248);
  assert.equal(Buffer.from(hash(message)).toString("hex"), "cf3dc17dff13f0b46c0907177a7dd9f3b9ae2c5b40ae808289cf48e9c1b11a22");
});

test("requires a published rule and explicit provider capabilities", () => {
  const fields = new Set(["mock_field"]);
  const fragment = Buffer.from(JSON.stringify({schema_version: 2, p2p_identity_check: {value: ["mock_field"]}}));
  assert.throws(() => checkPolicy(fragment, policyName, fields), /invalid policy schema/);
  assert.equal(checkPolicy(source, deployment.rules, new Set(original.p2p_identity_check.value)).toString("hex"), deployment.policy_hash);
  assert.throws(() => checkPolicy(policy(null), policyName, fields), /pending/);
  assert.throws(() => checkPolicy(policy(["another_mock_field"]), policyName, fields), /does not support/);
  assert.deepEqual(checkPolicy(policy(["mock_field"]), policyName, fields), Buffer.from(hash(policy(["mock_field"]))));
});

test("signs only the matched active testnet view and labels the output", () => {
  const network = Networks.TESTNET;
  const digest = Buffer.alloc(32, 3);
  const input = { contract, token, tradeId: 1n, trade, epoch: 1, activeKey: signer.rawPublicKey(),
    policyDigest: digest, contractDigest: digest, network, ledgerTime: trade.expiry - 1n,
    expectedMessage: releaseBytes(hash(Buffer.from(network)), contract, 1n, buyer, trade.amount, token, trade.expiry, 1) };
  const signed = signMock(input, signer);
  assert.deepEqual(Object.keys(signed).sort(), ["attestation", "mock", "signature"]);
  assert.equal(signed.mock, true);
  assert.equal(signer.verify(input.expectedMessage, Buffer.from(signed.signature, "hex")), true);
  for (const change of [{ network: "mock different network" }, { contractDigest: Buffer.alloc(32, 4) },
    { epoch: 2 }, { trade: { ...trade, buyer: contract } }, { activeKey: null }, { ledgerTime: trade.expiry }, { trade: { ...trade, amount: 1n } }]) {
    assert.throws(() => signMock({ ...input, ...change }, signer));
  }
});

test("deployment preflight requires the pinned policy, constructor and unique instance", () => {
  const digest = Buffer.alloc(32, 1);
  const governor = signer.publicKey();
  const d = { admin: governor, token, policy_hash: digest.toString("hex"), network_passphrase: Networks.TESTNET,
    abi_version: 2, contracts: { p2p_escrow: contract }, wasm_hashes: { p2p_escrow: "1".repeat(64) },
    constructors: { p2p_escrow: { admin: governor, token, policy_hash: digest.toString("hex"), identity_enabled: true } } };
  assert.equal(verifyDeployment([d], contract, token, digest), d);
  const contractGovernor = { ...d, admin: buyer, constructors: {
    p2p_escrow: { ...d.constructors.p2p_escrow, admin: buyer },
  } };
  for (const entries of [[], [d, d], [contractGovernor], [{ ...d, policy_hash: "wrong" }], [{ ...d, token: contract }]]) {
    assert.throws(() => verifyDeployment(entries, contract, token, digest));
  }
});

test("governor account requires two independent signers for every threshold", () => {
  const ed = (weight) => ({ weight, key: { type: "signerKeyTypeEd25519" } });
  const account = (thresholds, signers) => ({ thresholds: { value: Uint8Array.from(thresholds) }, signers });
  verifyGovernor(account([1, 2, 2, 2], [ed(1), ed(1)]));
  verifyGovernor(account([0, 2, 2, 2], [ed(1), ed(1), ed(1)]));
  assert.throws(() => verifyGovernor(account([1, 1, 2, 2], [ed(1), ed(1)])), /2-of-3/);
  assert.throws(() => verifyGovernor(account([1, 2, 2, 2], [ed(2), ed(1)])), /2-of-3/);
  assert.throws(() => verifyGovernor(account([1, 2, 2, 2], [ed(1), { weight: 1, key: { type: "signerKeyTypePreAuthTx" } }])), /2-of-3/);
});
