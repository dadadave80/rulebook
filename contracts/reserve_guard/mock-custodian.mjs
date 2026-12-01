// Testnet mock. The supplied amount is synthetic and has no connection to bank custody.
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { parseArgs } from "node:util";
import { loadConfig, policyFile, requireFact, WatchError } from "../../packages/watcher/src/config.ts";
import { Stellar } from "../../packages/watcher/src/stellar.ts";
import { verifyGovernor } from "../p2p_escrow/mock-signer.mjs";

const require = createRequire(new URL("../../packages/watcher/package.json", import.meta.url));
const { Address, BASE_FEE, Contract, Keypair, Networks, StrKey, TransactionBuilder, hash,
  nativeToScVal, rpc, scValToNative, xdr } = require("@stellar/stellar-sdk");
const maxAmount = (1n << 127n) - 1n;
const maxTime = (1n << 64n) - 1n;

export function reserveBytes(networkId, guard, token, amount, observedAt, epoch) {
  return Buffer.from(xdr.ScVal.scvVec([
    nativeToScVal("RBRES1", { type: "symbol" }), nativeToScVal(networkId), new Address(guard).toScVal(),
    new Address(token).toScVal(), nativeToScVal(amount, { type: "i128" }),
    nativeToScVal(observedAt, { type: "u64" }), nativeToScVal(epoch, { type: "u32" }),
  ]).toXDR());
}

export function signReport({ network, contract, token, amount, observedAt, epoch, activeKey,
  ledgerTime, maxAge, previous, expectedMessage }, signer) {
  requireFact(network === Networks.TESTNET, "Unexpected network passphrase.");
  requireFact(amount >= 0n && amount <= maxAmount, "Reserve amount must fit a nonnegative i128.");
  requireFact(observedAt >= 0n && observedAt <= maxTime && observedAt <= ledgerTime && maxAge > 0n
    && ledgerTime - observedAt <= maxAge, "Observation is outside the configured age window.");
  requireFact(!previous || observedAt > previous.observed_at, "Observation must follow the previous report.");
  requireFact(epoch > 0 && activeKey && Buffer.from(activeKey).equals(Buffer.from(signer.rawPublicKey())),
    "Custodian key inactive.");
  const message = reserveBytes(hash(Buffer.from(network)), contract, token, amount, observedAt, epoch);
  requireFact(message.equals(Buffer.from(expectedMessage)), "Local bytes differ from the contract reserve message.");
  return { mock: true, attestation: message.toString("hex"), signature: Buffer.from(signer.sign(message)).toString("hex") };
}

export function verifyGuard(deployment, policy, instance, epoch, activeKey) {
  const initial = deployment.constructors.reserve_guard;
  const storage = new Map((instance.storage ?? []).map(({ key, val }) => [String(scValToNative(key)), scValToNative(val)]));
  requireFact(instance.executable.type === "contractExecutableWasm"
    && Buffer.from(instance.executable.value.value).toString("hex") === deployment.wasm_hashes.reserve_guard
    && deployment.policy_hash === policy.policy_hash && deployment.jurisdiction === policy.jurisdiction
    && Buffer.from(storage.get("PolicyHash")).toString("hex") === policy.policy_hash
    && storage.get("Admin") === initial.admin && storage.get("Token") === initial.token
    && storage.get("Minter") === initial.minter && storage.get("CaseFreeze") === deployment.contracts.case_freeze
    && storage.has("MinReserveBps") && storage.get("MinReserveBps") === policy.min_reserve_bps.value
    && storage.get("MaxAgeSecs") === BigInt(initial.max_age_secs)
    && (epoch !== 1 || initial.custodian_key === null || (activeKey && initial.custodian_key === Buffer.from(activeKey).toString("hex"))),
  "Deployment or policy differs from the active guard.");
}

async function run() {
  const { values: a } = parseArgs({ options: Object.fromEntries(
    ["manifest", "rules", "contract", "token", "amount", "observed-at", "reader"].map((name) => [name, { type: "string" }]),
  ) });
  const decimal = /^(0|[1-9][0-9]*)$/;
  requireFact(a.manifest && a.rules && StrKey.isValidContract(a.contract ?? "") && StrKey.isValidContract(a.token ?? "")
    && StrKey.isValidEd25519PublicKey(a.reader ?? "") && decimal.test(a.amount ?? "") && decimal.test(a["observed-at"] ?? "")
    && BigInt(a.amount) <= maxAmount && BigInt(a["observed-at"]) <= maxTime,
  "Supply --manifest, --rules, --contract, --token, --amount, --observed-at and --reader.");
  const amount = BigInt(a.amount), observedAt = BigInt(a["observed-at"]);
  const policy = policyFile(a.rules).rule;
  const matches = loadConfig(a.manifest).deployments.filter((d) => d.contracts.reserve_guard === a.contract);
  const d = matches[0];
  requireFact(matches.length === 1 && d.abi_version === 2 && d.token === a.token && d.policy_hash === policy.policy_hash,
    "Expected one v2 deployment for this guard, token and policy.");
  const rpcUrl = "https://soroban-testnet.stellar.org";
  const server = new rpc.Server(rpcUrl);
  const { passphrase: network } = await server.getNetwork();
  requireFact(network === Networks.TESTNET, "Unexpected network passphrase.");
  // Watcher verification decodes each historical constructor using its own SDK client.
  const [, reader] = await Promise.all([new Stellar(rpcUrl).verify(d), server.getAccount(a.reader)]);
  const guard = new Contract(a.contract);
  async function read(method, ...args) {
    const tx = new TransactionBuilder(reader, { fee: BASE_FEE, networkPassphrase: network })
      .addOperation(guard.call(method, ...args)).setTimeout(30).build();
    const sim = await server.simulateTransaction(tx);
    requireFact(rpc.Api.isSimulationSuccess(sim) && sim.result && !sim.restorePreamble, "Guard read failed or requires restoration.");
    return scValToNative(sim.result.retval);
  }
  const [instance, governor, [epoch, activeKey], previous, expectedMessage, health] = await Promise.all([
    server.getContractInstance(a.contract), server.getAccountEntry(d.admin), read("get_custodian"), read("get_reserves"),
    read("reserve_message", nativeToScVal(amount, { type: "i128" }), nativeToScVal(observedAt, { type: "u64" })), server.getHealth(),
  ]);
  verifyGovernor(governor);
  verifyGuard(d, policy, instance, epoch, activeKey);
  const signer = Keypair.fromSecret(readFileSync(0, "utf8").trim());
  console.log(JSON.stringify(signReport({ network, contract: a.contract, token: a.token, amount, observedAt, epoch, activeKey,
    ledgerTime: BigInt(health.latestLedgerCloseTime), maxAge: BigInt(d.constructors.reserve_guard.max_age_secs),
    previous, expectedMessage }, signer)));
}

if (import.meta.main) {
  run().catch((error) => {
    console.error("MOCK custodian refused:", error instanceof WatchError ? error.message : "Check the testnet deployment, inputs and key on stdin.");
    process.exitCode = 1;
  });
}
