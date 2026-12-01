// The public demo and disposable CI network execute the same contract transactions.
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { createHash, randomBytes } from "node:crypto";
import { readFileSync, writeFileSync, mkdirSync, renameSync, existsSync } from "node:fs";
import { join } from "node:path";
import { DatabaseSync } from "node:sqlite";
import { setTimeout as delay } from "node:timers/promises";
import { ROOT, loadConfig, policyFile } from "./src/config.ts";
import { Stellar } from "./src/stellar.ts";
import { Store } from "./src/store.ts";
import { tick } from "./src/index.ts";
import { verifyOpening, exerciseReserves } from "./reserve-demo.mjs";
import { releaseBytes } from "../../contracts/p2p_escrow/mock-signer.mjs";

import {
  Address,
  Asset,
  Contract,
  Keypair,
  Networks,
  Operation,
  StrKey,
  TransactionBuilder,
  AuthRequiredFlag,
  AuthRevocableFlag,
  AuthClawbackEnabledFlag,
  contract,
  rpc,
  scValToNative,
  xdr,
} from "@stellar/stellar-sdk";
const local = process.argv[2] === "demo-local";
const guarded = process.argv[2] === "demo-reserves";
assert(guarded || ["demo", "demo-local"].includes(process.argv[2]), "Unknown demo target.");
const endpoint = local ? new URL(process.env.DEMO_LOCAL_URL ?? "http://127.0.0.1:8000") : null;
if (local)
  assert(
    endpoint.protocol === "http:" &&
      ["localhost", "127.0.0.1", "[::1]"].includes(endpoint.hostname) &&
      !endpoint.username &&
      !endpoint.password,
    "Local CI requires a loopback Quickstart endpoint.",
  );
const serverUrl = local ? new URL("/rpc", endpoint).href : "https://soroban-testnet.stellar.org";
const chain = new Stellar(serverUrl),
  server = chain.server;
const network = local ? Networks.STANDALONE : Networks.TESTNET;
const output = join(ROOT, "data", process.argv[2]);
const run = randomBytes(10).toString("hex");
const runDir = join(output, "runs", run);
mkdirSync(runDir, { recursive: true });
const lock = new DatabaseSync(join(output, "run-lock.sqlite"));
const json = (obj) => JSON.stringify(obj, null, 2) + "\n";
const digest = (bytes) => createHash("sha256").update(bytes).digest();
function atomic(path, bytes) {
  const temporary = path + "." + run + ".tmp";
  writeFileSync(temporary, bytes);
  renameSync(temporary, path);
}
const transactions = {};
let step = "starting demo";
const deploymentFile = join(runDir, "deployments.json");
const feedPath = join(runDir, "feed.json");
const fixtures = (guarded ? ["ng"] : ["ng", "gh"]).map((code) => policyFile(join(ROOT, "rules", code + ".json")).rule);
const metadata = JSON.parse(
  execFileSync("cargo", ["metadata", "--no-deps", "--format-version=1"], {
    cwd: ROOT,
    encoding: "utf8",
  }),
);
const wasms = Object.fromEntries(
  ["case_freeze", "p2p_escrow", "reserve_guard"].map((name) => {
    const bytes = readFileSync(join(metadata.target_directory, "wasm32v1-none", "release", name + ".wasm"));
    return [
      name,
      {
        bytes,
        hash: digest(bytes).toString("hex"),
        spec: contract.Spec.fromWasm(bytes),
      },
    ];
  }),
);
const keys = Object.fromEntries(
  [
    "relay",
    "governor",
    "governor2",
    "governor3",
    "officer",
    "officer2",
    "officer3",
    "seller",
    "buyer",
    "mockAttester",
    "mockCustodian",
    "minter",
    ...fixtures.map((p) => p.jurisdiction),
  ].map((role) => [role, Keypair.random()]),
);
const pub = Object.fromEntries(Object.entries(keys).map(([role, key]) => [role, key.publicKey()]));
const scAddress = (address) => new Address(address).toScVal();
const receiptUrl = (hash) =>
  local
    ? new URL("/transactions/" + hash, endpoint).href
    : "https://stellar.expert/explorer/testnet/tx/" + hash;
const time = async () => Number((await server.getHealth()).latestLedgerCloseTime);
const classic = (destination, source) =>
  Operation.createAccount({ destination, startingBalance: "40", source });
async function prepare(role, ops, smart) {
  const builder = new TransactionBuilder(await server.getAccount(pub[role]), {
    fee: "1000",
    networkPassphrase: network,
  });
  for (const op of ops) builder.addOperation(op);
  const tx = builder.setTimeout(180).build();
  return smart ? server.prepareTransaction(tx) : tx;
}
async function send(label, role, ops, { smart = false, signers = [], expected = "SUCCESS", substitute, beforeSubmit } = {}) {
  step = label;
  let tx = await prepare(role, ops, smart);
  if (substitute) {
    // cloneFrom preserves the inclusion fee; the simulated Soroban footprint must be copied explicitly.
    const resources = tx.toEnvelope().value.tx.ext.sorobanData;
    tx = TransactionBuilder.cloneFrom(tx).setSorobanData(resources).clearOperations().addOperation(substitute).build();
  }
  tx.sign(keys[role], ...signers.map((name) => keys[name]));
  if (beforeSubmit) await beforeSubmit();
  step = label;
  const hash = Buffer.from(tx.hash()).toString("hex"),
    link = receiptUrl(hash);
  // RPC retries use the same envelope, sequence and hash.
  const until = Date.now() + 120_000;
  let receipt;
  for (;;) {
    const sent = await server.sendTransaction(tx);
    if (!["PENDING", "DUPLICATE", "TRY_AGAIN_LATER"].includes(sent.status)) {
      receipt = await server.getTransaction(hash);
      if (receipt.status === "NOT_FOUND")
        throw Error("Submission " + sent.status + " (" + sent.errorResult?.result?.type + "): " + link);
      break;
    }
    if (sent.status !== "TRY_AGAIN_LATER") {
      receipt = await server.pollTransaction(hash, {
        attempts: 18,
        sleepStrategy: () => 1000,
      });
      if (receipt.status !== "NOT_FOUND") break;
    }
    if (Date.now() >= until) throw Error("Unconfirmed transaction " + link);
    await delay(1000);
  }
  assert.equal(receipt.status, expected, label + " " + link);
  const row = {
    status: receipt.status,
    ledger: receipt.ledger,
    tx: hash,
    url: link,
  };
  transactions[label] = row;
  console.log("[" + row.status + "] " + label + " · ledger " + row.ledger + " · " + link);
  return receipt;
}
async function read(op) {
  const tx = await prepare("relay", [op], false);
  const simulation = await server.simulateTransaction(tx);
  assert(
    rpc.Api.isSimulationSuccess(simulation) && simulation.result && !simulation.restorePreamble,
    "Contract view failed or needs restoration",
  );
  return scValToNative(simulation.result.retval);
}
function plannedContract() {
  const salt = randomBytes(32);
  const preimage = xdr.HashIdPreimage.envelopeTypeContractId(
    new xdr.HashIdPreimageContractId({
      networkId: digest(network),
      contractIdPreimage: xdr.ContractIdPreimage.contractIdPreimageFromAddress(
        new xdr.ContractIdPreimageFromAddress({
          address: new Address(pub.relay).toScAddress(),
          salt,
        }),
      ),
    }),
  );
  return { salt, id: StrKey.encodeContract(digest(preimage.toXdr())) };
}
function call(name, id, method, args) {
  return new Contract(id).call(method, ...wasms[name].spec.funcArgsToScVals(method, args));
}
async function create(label, name, planned, args) {
  const op = Operation.createCustomContract({
    address: new Address(pub.relay),
    wasmHash: Buffer.from(wasms[name].hash, "hex"),
    salt: planned.salt,
    constructorArgs: wasms[name].spec.funcArgsToScVals("__constructor", args),
  });
  const receipt = await send(label, "relay", [op], { smart: true });
  assert.equal(scValToNative(receipt.returnValue), planned.id);
  return receipt;
}
async function classicAccount(id) {
  const key = xdr.LedgerKey.account(
    new xdr.LedgerKeyAccount({
      accountId: Keypair.fromPublicKey(id).xdrPublicKey(),
    }),
  );
  const result = await server.getLedgerEntries(key);
  return result.entries[0].val.account;
}
async function bootstrap() {
  step = "checking network and funding a fresh test account";
  const info = await server.getNetwork();
  assert.equal(info.passphrase, network);
  console.log(
    "Rulebook " +
      (local ? "standalone CI network" : "Stellar testnet") +
      " · protocol " +
      info.protocolVersion +
      " · run " +
      run,
  );
  console.log(guarded ? "Fresh guarded test asset with a MOCK custodian." : "Fixed-stock test assets with mock KYC.");
  const faucet = local ? new URL("/friendbot", endpoint) : new URL("https://friendbot.stellar.org");
  const deadline = Date.now() + 100_000;
  for (;;) {
    try {
      await server.requestAirdrop(pub.relay, faucet.href);
      await server.getAccount(pub.relay);
      break;
    } catch {
      try {
        await server.getAccount(pub.relay);
        break;
      } catch {}
      if (Date.now() >= deadline) throw Error("Fresh-account faucet unavailable at " + faucet.origin);
      await delay(2500);
    }
  }
  await send(
    "Create isolated accounts",
    "relay",
    ["governor", "officer", "seller", "buyer", ...(guarded ? ["minter"] : []), ...fixtures.map((p) => p.jurisdiction)].map((r) =>
      classic(pub[r], pub.relay),
    ),
  );
  const setup = [];
  for (const r of ["governor", "officer"]) {
    setup.push(
      Operation.setOptions({
        source: pub[r],
        signer: { ed25519PublicKey: pub[r + "2"], weight: 1 },
      }),
      Operation.setOptions({
        source: pub[r],
        signer: { ed25519PublicKey: pub[r + "3"], weight: 1 },
        lowThreshold: 2,
        medThreshold: 2,
        highThreshold: 2,
      }),
    );
  }
  const flags = AuthRequiredFlag | AuthRevocableFlag | AuthClawbackEnabledFlag;
  for (const p of fixtures) setup.push(Operation.setOptions({ source: pub[p.jurisdiction], setFlags: flags }));
  await send("Enable issuer controls and two independent 2-of-3 accounts", "relay", setup, {
    signers: ["governor", "officer", ...fixtures.map((p) => p.jurisdiction)],
  });
  for (const r of ["governor", "officer"]) {
    const entry = await classicAccount(pub[r]);
    assert.deepEqual([...entry.thresholds.value], [1, 2, 2, 2]);
    assert(entry.signers.length === 2 && entry.signers.every((s) => s.weight === 1));
  }
  for (const w of Object.entries(wasms))
    await send("Upload " + w[0], "relay", [Operation.uploadContractWasm({ wasm: w[1].bytes })], {
      smart: true,
    });
}
async function deploy(p, anchor) {
  const j = p.jurisdiction,
    archive = "rules/archive/" + p.policy_hash + ".json";
  assert.equal(policyFile(join(ROOT, archive)).rule.policy_hash, p.policy_hash);
  const asset = new Asset(guarded ? "RBRSV" : "RBDEMO", pub[j]),
    token = asset.contractId(network);
  const cf = plannedContract(),
    escrow = plannedContract(),
    guard = (guarded || p.min_reserve_bps.value !== null) ? plannedContract() : null,
    policy = p.case_authorities.value;
  const guardArgs = {
    admin: pub.governor, minter: pub.minter, case_freeze: cf.id, token,
    policy_hash: p.policy_hash, min_reserve_bps: p.min_reserve_bps.value,
    max_age_secs: "90", custodian_key: Buffer.from(keys.mockCustodian.rawPublicKey()).toString("hex"),
  };
  const caseArgs = {
    admin: pub.governor,
    token,
    escrow: escrow.id,
    guard: guarded ? guard.id : null,
    policy_hash: p.policy_hash,
    policy,
  };
  const escArgs = {
    admin: pub.governor,
    token,
    policy_hash: p.policy_hash,
    identity_enabled: p.p2p_identity_check.value !== null,
    attester_key: Buffer.from(keys.mockAttester.rawPublicKey()).toString("hex"),
  };
  const policyHash = Buffer.from(p.policy_hash, "hex");
  const setTrust = (r) => Operation.changeTrust({ asset, source: pub[r] });
  await send(j + " Create eligible trustlines", "relay", ["buyer", "seller"].map(setTrust), {
    signers: ["buyer", "seller"],
  });
  await send(j + " Deploy Stellar Asset Contract", "relay", [Operation.createStellarAssetContract({ asset })], {
    smart: true,
  });
  const caseReceipt = await create(j + " Deploy case controls", "case_freeze", cf, {
    ...caseArgs,
    policy_hash: policyHash,
    policy: {
      ...policy,
      unfreeze_hold_authorities:
        policy.unfreeze_hold_authorities && Object.entries(policy.unfreeze_hold_authorities).sort(),
    },
  });
  const escReceipt = await create(j + " Deploy escrow", "p2p_escrow", escrow, {
    ...escArgs,
    policy_hash: policyHash,
    attester_key: keys.mockAttester.rawPublicKey(),
  });
  const guardReceipt = guard && await create(
    j + (guarded ? " Deploy active reserve guard" : " Deploy disconnected reserve guard"),
    "reserve_guard", guard, { ...guardArgs, policy_hash: policyHash, custodian_key: keys.mockCustodian.rawPublicKey(),
      max_age_secs: BigInt(guardArgs.max_age_secs) },
  );
  const sac = new Contract(token);
  await send(j + " Hand SAC administration to case controls", j, [sac.call("set_admin", scAddress(cf.id))], {
    smart: true,
  });
  assert.equal(await read(sac.call("admin")), cf.id);
  await send(
    j + " Authorize officer",
    "governor",
    [
      call("case_freeze", cf.id, "set_officer", {
        officer: pub.officer,
        enabled: true,
      }),
    ],
    { smart: true, signers: ["governor2"] },
  );
  for (const [label, account] of [
    ["buyer", pub.buyer],
    ["seller", pub.seller],
    ["escrow", escrow.id],
  ]) {
    await send(
      j + " Onboard " + label,
      "officer",
      [
        call("case_freeze", cf.id, "authorize", {
          officer: pub.officer,
          account,
        }),
      ],
      { smart: true, signers: ["officer2"] },
    );
  }
  step = j + " verify issuer flags before issuing stock";
  const before = await classicAccount(pub[j]);
  assert.equal(before.signers.length, 0);
  const flags = AuthRequiredFlag | AuthRevocableFlag | AuthClawbackEnabledFlag;
  assert.equal(before.flags & flags, flags);
  const history = {};
  if (guarded)
    history.before_lock = await verifyOpening(asset, transactions, j, false);
  const issued = (guarded ? [] : ["buyer", "seller"]).map((r) =>
    Operation.payment({ asset, destination: pub[r], amount: "100" }),
  );
  issued.push(
    Operation.setOptions({
      masterWeight: 0,
      lowThreshold: 1,
      medThreshold: 1,
      highThreshold: 1,
    }),
  );
  await send(j + (guarded ? " Lock zero-supply issuer" : " Issue fixed stock and lock fresh issuer"), j, issued);
  const locked = await classicAccount(pub[j]);
  assert.deepEqual([...locked.thresholds.value], [0, 1, 1, 1]);
  assert.equal(locked.signers.length, 0);
  if (guarded) {
    history.at_lock = await verifyOpening(asset, transactions, j, true);
    assert.equal(await read(call("reserve_guard", guard.id, "issued_upper", {})), 0n);
    assert.equal(await read(sac.call("admin")), cf.id);
  }
  const ledger = caseReceipt.ledger;
  const block = (await server.getLedgers({ startLedger: ledger, pagination: { limit: 1 } })).ledgers[0];
  assert.equal(block.sequence, ledger);
  const manifest = {
    jurisdiction: j,
    asset: asset.toString(),
    issuer: pub[j],
    asset_profile: guarded ? "guarded_zero_supply" : "fixed_stock",
    token,
    admin: pub.governor,
    network_passphrase: network,
    abi_version: 2,
    network_epoch: anchor.id,
    epoch_ledger: anchor.sequence,
    ledger,
    ledger_hash: block.hash,
    policy_hash: p.policy_hash,
    rules: archive,
    contracts: {
      case_freeze: cf.id,
      p2p_escrow: escrow.id,
      reserve_guard: null,
    },
    wasm_hashes: {
      case_freeze: wasms.case_freeze.hash,
      p2p_escrow: wasms.p2p_escrow.hash,
    },
    deployment_txs: {
      case_freeze: caseReceipt.txHash,
      p2p_escrow: escReceipt.txHash,
    },
    constructors: { case_freeze: caseArgs, p2p_escrow: escArgs },
  };
  if (guarded) {
    manifest.contracts.reserve_guard = guard.id;
    manifest.wasm_hashes.reserve_guard = wasms.reserve_guard.hash;
    manifest.deployment_txs.reserve_guard = guardReceipt.txHash;
    manifest.constructors.reserve_guard = guardArgs;
    manifest.opening_supply = { ...history, issued_upper: "0", sac_admin: cf.id,
      issuer_thresholds: [...locked.thresholds.value], issuer_signer_count: locked.signers.length };
  } else if (guard) {
    manifest.disconnected_guard = { contract: guard.id, wasm_hash: wasms.reserve_guard.hash,
      tx: guardReceipt.txHash, enforcement: false };
  }
  console.log(j + " case " + cf.id + " · escrow " + escrow.id + " · policy " + p.policy_hash);
  return manifest;
}
function reportFreeze(view, d, hash, pending) {
  assert(view.watcher.complete && !view.watcher.last_error && view.watcher.gaps.length === 0);
  const notice = view.notices.find(
    (n) => n.tx === hash && n.action === "frozen" && n.contract === d.contracts.case_freeze,
  );
  assert(notice && notice.policy_hash === d.policy_hash && !notice.submission);
  assert.equal(notice.status, pending ? "rule_pending" : "draft");
  const timing = notice.deadline
    ? Math.max(0, Math.floor((Date.parse(notice.deadline) - Date.now()) / 1000)) +
      " seconds left · due " +
      notice.deadline
    : "timing unpublished";
  console.log(
    d.jurisdiction + " " + notice.status + " · " + timing + " · " + notice.to.join(", ") + " · no submission",
  );
}
async function exerciseCases(d, tickNow) {
  const j = d.jurisdiction,
    policy = d.constructors.case_freeze.policy;
  const [release, allowedHolds] =
    Object.entries(policy.unfreeze_hold_authorities).find(
      ([name, holds]) => policy.unfreeze.includes(name) && holds.some((h) => policy.freeze.includes(h)),
    ) ?? [];
  assert(release, j + " policy has no verified release relationship for this story");
  const hold = allowedHolds.find((h) => policy.freeze.includes(h));
  const cf = d.contracts.case_freeze,
    asset = new Asset("RBDEMO", pub[j]);
  const officer = (label, method, args) =>
    send(j + " " + label, "officer", [call("case_freeze", cf, method, { officer: pub.officer, ...args })], {
      smart: true,
      signers: ["officer2"],
    });
  const reference = (kind) =>
    digest(Buffer.concat([Buffer.from("MOCK redacted " + kind + " order\n"), randomBytes(32)]));
  const freeze = await officer("Open case 1 and freeze", "open_case_and_freeze", {
    case_id: 1n,
    authority: hold,
    reference_hash: reference("freeze"),
    accounts: [pub.buyer],
  });
  assert.equal(await read(call("case_freeze", cf, "hold_count", { account: pub.buyer })), 1);
  const pay = () => Operation.payment({ asset, destination: pub.buyer, amount: "1" });
  const denied = await send(j + " Transfer to frozen buyer", "seller", [pay()], { expected: "FAILED" });
  assert.equal(denied.resultXdr.result.results[0].tr.paymentResult.type, "paymentNotAuthorized");
  step = j + " verify watcher decision for freeze";
  const view = await tickNow();
  reportFreeze(view, d, freeze.txHash, fixtures.find((p) => p.jurisdiction === j).freeze_notice.value === null);
  await officer("Open release case 2", "open_case", {
    case_id: 2n,
    authority: release,
    reference_hash: reference("release"),
    subjects: [pub.buyer],
  });
  await officer("Lift specific hold", "unfreeze", {
    case_id: 2n,
    hold_case_id: 1n,
    account: pub.buyer,
  });
  assert.equal(await read(call("case_freeze", cf, "hold_count", { account: pub.buyer })), 0);
  await send(j + " Transfer after release", "seller", [pay()]);
}
async function exerciseTrades(d) {
  const j = d.jurisdiction,
    escrow = d.contracts.p2p_escrow;
  const method = (fn, args) => call("p2p_escrow", escrow, fn, args);
  const balance = (id) => read(new Contract(d.token).call("balance", scAddress(id)));
  const beforeSeller = await balance(pub.seller),
    beforeBuyer = await balance(pub.buyer);
  async function open(label, ttl) {
    const r = await send(
      label,
      "seller",
      [
        method("open_trade", {
          seller: pub.seller,
          buyer: pub.buyer,
          amount: 10000000n,
          expiry: BigInt((await time()) + ttl),
        }),
      ],
      { smart: true },
    );
    return scValToNative(r.returnValue);
  }
  async function attestation(id) {
    step = "Prepare MOCK identity match, trade " + id;
    if (!local) {
      const file = execFileSync(
        process.execPath,
        [
          join(ROOT, "contracts/p2p_escrow/mock-signer.mjs"),
          "--manifest",
          deploymentFile,
          "--rules",
          join(ROOT, d.rules),
          "--contract",
          escrow,
          "--token",
          d.token,
          "--trade",
          String(id),
          "--reader",
          pub.relay,
          "--supports",
          fixtures.find((p) => p.jurisdiction === j).p2p_identity_check.value.join(","),
        ],
        {
          encoding: "utf8",
          input: keys.mockAttester.secret(),
          stdio: ["pipe", "pipe", "inherit"],
        },
      );
      const signed = JSON.parse(file);
      assert.equal(signed.mock, true);
      return {
        trade_id: id,
        attestation: Buffer.from(signed.attestation, "hex"),
        signature: Buffer.from(signed.signature, "hex"),
      };
    }
    // Only the throwaway loopback fixture signs the standalone passphrase.
    const trade = await read(method("get_trade", { trade_id: id }));
    const message = releaseBytes(
      digest(network),
      escrow,
      id,
      pub.buyer,
      trade.amount,
      d.token,
      trade.expiry,
      1,
    );
    assert.deepEqual(message, Buffer.from(await read(method("release_message", { trade_id: id }))));
    return {
      trade_id: id,
      attestation: message,
      signature: keys.mockAttester.sign(message),
    };
  }
  const first = await open(j + " Lock first trade", 120);
  const good = await attestation(first);
  await send(j + " Release with MOCK matched signature", "relay", [method("release", good)], { smart: true });
  assert.equal((await read(method("get_trade", { trade_id: first }))).status, "Released");
  const second = await open(j + " Lock timeout trade", local ? 25 : 40);
  const valid = await attestation(second);
  const wrongKey = Keypair.random();
  const wrong = method("release", {
    ...valid,
    signature: wrongKey.sign(valid.attestation),
  });
  const simulated = await server.simulateTransaction(await prepare("relay", [wrong], false));
  assert(
    rpc.Api.isSimulationError(simulated) && /Crypto|signature|ed25519/i.test(simulated.error),
    "Expected invalid-signature diagnostic",
  );
  const rejected = await send(j + " Refuse untrusted MOCK signature", "relay", [method("release", valid)], {
    smart: true,
    substitute: wrong,
    expected: "FAILED",
  });
  const stillOpen = await read(method("get_trade", { trade_id: second }));
  assert.equal(stillOpen.status, "Open");
  assert(BigInt(rejected.createdAt) < stillOpen.expiry, "The invalid signature must be rejected before expiry");
  assert.equal(await balance(escrow), 10000000n);
  step = j + " wait for refund expiry";
  const until = Date.now() + 110000;
  while (BigInt(await time()) < stillOpen.expiry) {
    assert(Date.now() < until, "Ledger did not reach the trade expiry");
    await delay(1000);
  }
  await send(j + " Refund seller at timeout", "relay", [method("refund", { trade_id: second })], {
    smart: true,
  });
  assert.equal((await read(method("get_trade", { trade_id: second }))).status, "Refunded");
  assert.equal(await balance(pub.seller), beforeSeller - 10000000n);
  assert.equal(await balance(pub.buyer), beforeBuyer + 10000000n);
  assert.equal(await balance(escrow), 0n);
}
async function main() {
  step = "acquire exclusive demo publication lock";
  lock.exec("BEGIN IMMEDIATE");
  await bootstrap();
  const anchor = await server.getLatestLedger(),
    deployments = [];
  for (const p of fixtures) deployments.push(await deploy(p, anchor));
  atomic(deploymentFile, json(deployments));
  const config = loadConfig(deploymentFile, ROOT, join(ROOT, "rules"), local);
  const dbPath = join(runDir, "watcher.sqlite"),
    store = new Store(dbPath);
  const paths = {
    feed: feedPath,
    legacy: join(runDir, "legacy.json"),
    submissions: join(runDir, "submissions.json"),
  };
  const tickNow = () => tick(store, chain, config, paths, local);
  try {
    if (guarded) {
      const d = deployments[0];
      const results = await exerciseReserves({
        d, deploymentFile, root: ROOT, custodian: keys.mockCustodian, pub, read, send, time,
        operation: (method, args) => call("reserve_guard", d.contracts.reserve_guard, method, args),
        simulate: async (op) => server.simulateTransaction(await prepare("minter", [op], false)),
        tickNow,
      });
      atomic(join(runDir, "receipts.json"), json({ run, network: "testnet", transactions, results }));
      console.log("PASS · " + runDir + "/{deployments,feed,receipts}.json");
      return;
    }
    for (const d of deployments) await exerciseCases(d, tickNow);
    const payable = deployments.find((d) => d.constructors.p2p_escrow.identity_enabled);
    assert(payable, "No jurisdiction with a verified identity rule");
    await exerciseTrades(payable);
    step = "verify final watcher coverage";
    const view = await tickNow();
    assert(view.watcher.complete && view.watcher.gaps.length === 0 && !view.watcher.last_error);
    assert.equal(view.notices.filter((n) => n.action === "frozen").length, deployments.length);
    console.log(
      "Watcher verified " + view.events.length + " events · " + view.notices.length + " decisions · zero gaps",
    );
  } finally {
    store.close();
  }
  step = "publish completed demo";
  const receipts = { run, network: local ? "local" : "testnet", transactions };
  atomic(join(runDir, "receipts.json"), json(receipts));
  const manifest = local ? join(output, "deployments.json") : join(ROOT, "deployments", "testnet.json");
  if (existsSync(manifest)) {
    const previous = readFileSync(manifest);
    const archive = local ? join(output, "archive") : join(ROOT, "deployments", "archive");
    mkdirSync(archive, { recursive: true });
    atomic(join(archive, digest(previous).toString("hex") + ".json"), previous);
  }
  atomic(join(output, "feed.json"), readFileSync(feedPath));
  atomic(join(output, "receipts.json"), json(receipts));
  atomic(manifest, readFileSync(deploymentFile));
  console.log(
    "PASS · " +
      (local ? "data/demo-local/deployments.json" : "deployments/testnet.json") +
      " · " +
      (local ? "data/demo-local" : "data/demo") +
      "/{feed,receipts}.json",
  );
}
try {
  await main();
} catch (error) {
  console.error(
    "Demo stopped at " +
      step +
      ". " +
      String(error.message)
        .split("\n")
        .slice(0, 6)
        .join(" ")
        .replace(/S[A-Z2-7]{55}/g, "[redacted]"),
  );
  console.error(
    "The prior completed deployment is preserved. Retry make " +
      process.argv[2] + " for a fresh run.",
  );
  process.exitCode = 1;
} finally {
  lock.close();
}
