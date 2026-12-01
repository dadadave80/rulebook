// Testnet-only demonstration. This mock performs no identity or payment verification.
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { parseArgs } from "node:util";
import { policyBytes } from "../../packages/watcher/src/policy.ts";

const require = createRequire(new URL("../../packages/watcher/package.json", import.meta.url));
const { Address, BASE_FEE, Contract, Keypair, Networks, StrKey, TransactionBuilder, hash,
  nativeToScVal, rpc, scValToNative, xdr } = require("@stellar/stellar-sdk");

class Refusal extends Error {}
function requireMatch(condition, reason) {
  if (!condition) throw new Refusal(reason);
}

export function checkPolicy(bytes, filename, supportedFields) {
  const { rule: rules } = policyBytes(bytes, filename);
  requireMatch(rules.schema_version === 2, "A validated v2 rule file is required.");
  const fields = rules.p2p_identity_check?.value;
  requireMatch(Array.isArray(fields) && fields.length > 0, "Identity rule pending.");
  requireMatch(fields.every((field) => typeof field === "string" && supportedFields.has(field)),
    "Mock provider does not support every configured identity field.");
  return Buffer.from(rules.policy_hash, "hex");
}

export function verifyDeployment(deployments, contract, token, policyDigest) {
  requireMatch(Array.isArray(deployments), "Invalid deployment manifest.");
  const matches = deployments.filter((d) => d.contracts?.p2p_escrow === contract);
  const d = matches[0];
  const initial = d?.constructors?.p2p_escrow;
  requireMatch(matches.length === 1 && d.abi_version === 2 && d.network_passphrase === Networks.TESTNET
    && typeof d.admin === "string" && StrKey.isValidEd25519PublicKey(d.admin)
    && d.token === token && d.policy_hash === policyDigest.toString("hex")
    && initial?.policy_hash === d.policy_hash && initial.token === token && initial.admin === d.admin
    && initial.identity_enabled === true && /^[0-9a-f]{64}$/.test(d.wasm_hashes?.p2p_escrow),
  "Manifest does not match the selected v2 escrow, token and verified policy.");
  return d;
}

export function verifyGovernor(account) {
  const [master, ...thresholds] = account.thresholds.value;
  const active = account.signers.filter((signer) => signer.weight > 0);
  const weights = [master, ...active.map((signer) => signer.weight)].filter(Boolean).sort((a, b) => a - b);
  // No single key meets any threshold, and any two keys meet every threshold.
  requireMatch(active.every((signer) => signer.key.type === "signerKeyTypeEd25519") && weights.length === 3
    && weights[2] < Math.min(...thresholds) && weights[0] + weights[1] >= Math.max(...thresholds),
  "Mock signer requires a 2-of-3 Ed25519 governor.");
}

export function releaseBytes(networkId, contract, tradeId, buyer, amount, token, expiry, epoch) {
  return Buffer.from(xdr.ScVal.scvVec([
    nativeToScVal("RBREL2", { type: "symbol" }), nativeToScVal(networkId),
    new Address(contract).toScVal(), nativeToScVal(tradeId, { type: "u64" }),
    new Address(buyer).toScVal(), nativeToScVal(amount, { type: "i128" }),
    new Address(token).toScVal(), nativeToScVal(expiry, { type: "u64" }),
    nativeToScVal(epoch, { type: "u32" }), nativeToScVal(true),
  ]).toXDR());
}

export function signMock({ contract, token, tradeId, trade, epoch, activeKey, expectedMessage,
  policyDigest, contractDigest, network, ledgerTime }, signer) {
  requireMatch(network === Networks.TESTNET, "Unexpected network passphrase.");
  requireMatch(policyDigest.equals(Buffer.from(contractDigest)), "Rule file differs from the deployed policy.");
  requireMatch(trade?.status === "Open" && ledgerTime < trade.expiry, "Trade unavailable, settled or expired.");
  requireMatch(trade.buyer !== contract, "Escrow custody cannot be the matched buyer.");
  requireMatch(activeKey && Buffer.from(activeKey).equals(Buffer.from(signer.rawPublicKey())),
    "Attester key inactive.");
  const message = releaseBytes(hash(Buffer.from(network)), contract, tradeId, trade.buyer, trade.amount,
    token, trade.expiry, epoch);
  requireMatch(message.equals(Buffer.from(expectedMessage)), "Local bytes differ from the contract release message.");
  return { mock: true, attestation: message.toString("hex"),
    signature: Buffer.from(signer.sign(message)).toString("hex") };
}

async function run() {
  const { values: a } = parseArgs({ options: {
    manifest: { type: "string" }, rules: { type: "string" }, contract: { type: "string" }, token: { type: "string" },
    trade: { type: "string" }, reader: { type: "string" }, supports: { type: "string" },
  } });
  requireMatch(a.manifest && a.rules && a.supports && StrKey.isValidContract(a.contract ?? "")
    && StrKey.isValidContract(a.token ?? "") && StrKey.isValidEd25519PublicKey(a.reader ?? "")
    && /^[1-9][0-9]*$/.test(a.trade ?? "") && BigInt(a.trade) <= 0xffffffffffffffffn,
  "Supply --manifest, --rules, --contract, --token, --trade, --reader and --supports.");
  const policyDigest = checkPolicy(readFileSync(a.rules), a.rules, new Set(a.supports.split(",")));
  const deployment = verifyDeployment(JSON.parse(readFileSync(a.manifest, "utf8")), a.contract, a.token, policyDigest);
  const tradeId = BigInt(a.trade);
  const server = new rpc.Server("https://soroban-testnet.stellar.org");
  const { passphrase: network } = await server.getNetwork();
  requireMatch(network === Networks.TESTNET, "Unexpected network passphrase.");
  const account = await server.getAccount(a.reader);
  const contract = new Contract(a.contract);
  const id = nativeToScVal(tradeId, { type: "u64" });
  async function read(method, ...args) {
    const tx = new TransactionBuilder(account, { fee: BASE_FEE, networkPassphrase: network })
      .addOperation(contract.call(method, ...args)).setTimeout(30).build();
    const sim = await server.simulateTransaction(tx);
    requireMatch(rpc.Api.isSimulationSuccess(sim) && sim.result && !sim.restorePreamble,
      "Testnet contract read failed or requires archival restoration.");
    return scValToNative(sim.result.retval);
  }
  const [contractDigest, trade, attester, expectedMessage, health, instance, governor] = await Promise.all([
    read("policy_hash"), read("get_trade", id), read("get_attester"), read("release_message", id), server.getHealth(),
    server.getContractInstance(a.contract), server.getAccountEntry(deployment.admin),
  ]);
  verifyGovernor(governor);
  const initial = deployment.constructors.p2p_escrow;
  const storage = new Map((instance.storage ?? []).map(({ key, val }) => [String(scValToNative(key)), scValToNative(val)]));
  requireMatch(instance.executable.type === "contractExecutableWasm"
    && Buffer.from(instance.executable.value.value).toString("hex") === deployment.wasm_hashes.p2p_escrow
    && storage.get("Admin") === initial.admin && storage.get("Token") === initial.token
    && storage.get("IdentityEnabled") === true && policyDigest.equals(Buffer.from(storage.get("PolicyHash")))
    && (attester[0] !== 1 || initial.attester_key === null || initial.attester_key === Buffer.from(attester[1]).toString("hex")),
  "Deployment metadata differs from the active escrow instance.");
  const signer = Keypair.fromSecret(readFileSync(0, "utf8").trim());
  const result = signMock({ contract: a.contract, token: a.token, tradeId, trade, epoch: attester[0],
    activeKey: attester[1], expectedMessage, policyDigest, contractDigest, network,
    ledgerTime: BigInt(health.latestLedgerCloseTime) }, signer);
  console.log(JSON.stringify(result));
}

if (import.meta.main) {
  run().catch((error) => {
    console.error("MOCK signer refused:", error instanceof Refusal ? error.message : "Check testnet access, inputs and the key on stdin.");
    process.exitCode = 1;
  });
}
