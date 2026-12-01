import { isDeepStrictEqual } from "node:util";
import {
  Networks,
  StrKey,
  TransactionBuilder,
  contract,
  rpc,
  scValToNative,
} from "@stellar/stellar-sdk";
import { Client } from "./generated/case_freeze/client";
import {
  hash,
  manifestRows,
  verifiedPolicy,
  type Manifest,
} from "./deployments";
import { methods, type OfficerRequest, type Prepared } from "./officer-types";
import { getFeed } from "./feed";
import type { Checkpoint } from "./records";
export class PreparationError extends Error {}

function requireValue(condition: unknown, message: string): asserts condition {
  if (!condition) throw new PreparationError(message);
}
function plain(value: unknown): unknown {
  if (value instanceof Uint8Array) return Buffer.from(value).toString("hex");
  if (value instanceof Map)
    return Object.fromEntries(
      [...value].map(([k, v]) => [String(k), plain(v)]),
    );
  if (Array.isArray(value)) return value.map(plain);
  if (value && typeof value === "object")
    return Object.fromEntries(
      Object.entries(value).map(([k, v]) => [k, plain(v)]),
    );
  return value ?? null;
}
async function verify(
  server: rpc.Server,
  client: Client,
  d: Manifest,
  checkpoint?: Checkpoint,
) {
  const ledger = checkpoint?.ledger ?? d.epoch_ledger;
  const [network, anchor, wasm, policy] = await Promise.all([
    server.getNetwork(),
    server.getLedgers({ startLedger: ledger, pagination: { limit: 1 } }),
    server.getContractWasmByContractId(d.contracts.case_freeze),
    client.policy_hash(),
  ]);
  requireValue(
    network.passphrase === Networks.TESTNET &&
      anchor.ledgers[0]?.sequence === ledger &&
      anchor.ledgers[0].hash === (checkpoint?.hash ?? d.network_epoch),
    "Testnet deployment anchor mismatch.",
  );
  requireValue(
    hash(wasm) === d.wasm_hashes.case_freeze &&
      plain(policy.result) === d.policy_hash,
    "Contract code or policy digest changed.",
  );
  const live = contract.Spec.fromWasm(wasm);
  for (const method of [
    ...Object.keys(methods),
    "policy_hash",
    "is_officer",
    "__constructor",
  ])
    requireValue(
      live.getFunc(method).toXDR("base64") ===
        client.spec.getFunc(method).toXDR("base64"),
      "Generated binding differs from the deployed ABI.",
    );
  if (checkpoint) {
    requireValue(
      checkpoint.epoch === d.network_epoch &&
        checkpoint.contract === d.contracts.case_freeze &&
        checkpoint.wasm_hash === d.wasm_hashes.case_freeze &&
        checkpoint.creation_tx === d.deployment_txs.case_freeze &&
        checkpoint.policy_hash === d.policy_hash &&
        checkpoint.constructor_digest ===
          hash(Buffer.from(JSON.stringify(d.constructors.case_freeze))),
      "Watcher verified deployment differs from the configured manifest.",
    );
    return;
  }
  const creation = await server.getTransaction(d.deployment_txs.case_freeze);
  requireValue(
    creation.status === "SUCCESS" &&
      creation.returnValue &&
      scValToNative(creation.returnValue) === d.contracts.case_freeze,
    "Deployment receipt unavailable or mismatched.",
  );
  const tx = TransactionBuilder.fromXDR(
    creation.envelopeXdr.toXDR("base64"),
    Networks.TESTNET,
  );
  requireValue(
    Buffer.from(tx.hash()).toString("hex") === d.deployment_txs.case_freeze,
    "Deployment receipt hash mismatch.",
  );
  const inner = "innerTransaction" in tx ? tx.innerTransaction : tx,
    op = inner.operations[0];
  requireValue(
    inner.operations.length === 1 &&
      op.type === "invokeHostFunction" &&
      op.func.type === "hostFunctionTypeCreateContractV2",
    "Unexpected deployment operation.",
  );
  const call = op.func.createContractV2;
  requireValue(
    call.executable.type === "contractExecutableWasm" &&
      call.executable.wasmHash.toString() === d.wasm_hashes.case_freeze,
    "Deployment Wasm differs from manifest.",
  );
  const values = Object.fromEntries(
    live
      .getFunc("__constructor")
      .inputs.map((field, i) => [
        field.name.toString(),
        plain(scValToNative(call.constructorArgs[i])),
      ]),
  );
  requireValue(
    isDeepStrictEqual(values, d.constructors.case_freeze),
    "Contract constructor differs from the archived manifest.",
  );
}
function uint(value: string) {
  requireValue(
    /^\d{1,20}$/.test(value) && BigInt(value) <= 18446744073709551615n,
    "Enter a valid unsigned 64-bit case number.",
  );
  return BigInt(value);
}
export async function prepare(input: OfficerRequest): Promise<Prepared> {
  const feed = await getFeed();
  requireValue(
    feed.mode === "live" && !feed.problem,
    "A healthy live watcher is required to prepare an action.",
  );
  const d = (await manifestRows()).find(
    (d) =>
      d.contracts.case_freeze === input.contract &&
      (feed.watcher?.verified_deployments?.some(
        (c) =>
          c.contract === d.contracts.case_freeze && c.epoch === d.network_epoch,
      ) ??
        d.network_epoch === feed.network_epoch),
  );
  requireValue(d, "The watcher and configured v2 deployment must match.");
  requireValue(
    Object.hasOwn(methods, input.method) &&
      StrKey.isValidEd25519PublicKey(input.officer),
    "Select an officer action and a valid officer account.",
  );
  const p = await verifiedPolicy(d),
    officer = input.officer,
    case_id = uint(input.caseId);
  const rpcUrl =
    process.env.STELLAR_RPC_URL ??
    process.env.RPC_URL ??
    "https://soroban-testnet.stellar.org";
  const client = new Client({
    contractId: d.contracts.case_freeze,
    rpcUrl,
    networkPassphrase: Networks.TESTNET,
    publicKey: officer,
  });
  await verify(
    new rpc.Server(rpcUrl),
    client,
    d,
    feed.watcher?.verified_deployments?.find(
      (c) =>
        c.contract === d.contracts.case_freeze && c.epoch === d.network_epoch,
    ),
  );
  requireValue(
    (await client.is_officer({ officer })).result,
    "This account is not an enabled compliance officer.",
  );
  const subjects = input.subjects
    .trim()
    .split(/[\s,]+/)
    .filter(Boolean);
  const opening =
    input.method === "open_case" || input.method === "open_case_and_freeze";
  if (opening) {
    const allowed =
      input.method === "open_case_and_freeze"
        ? (p.freeze ?? [])
        : [...(p.freeze ?? []), ...(p.unfreeze ?? []), ...(p.clawback ?? [])];
    requireValue(
      allowed.includes(input.authority),
      "The pinned policy does not permit this authority.",
    );
    requireValue(
      /^[a-f0-9]{64}$/i.test(input.commitment),
      "Enter the 64-character SHA-256 order commitment.",
    );
    requireValue(
      subjects.length >= 1 &&
        subjects.length <= 20 &&
        new Set(subjects).size === subjects.length,
      "Enter one to twenty distinct subject accounts.",
    );
  } else if (input.method !== "close_case")
    requireValue(subjects.length === 1, "Enter one subject account.");
  requireValue(
    subjects.every((s) => StrKey.isValidEd25519PublicKey(s)),
    "Enter valid Stellar public subject accounts.",
  );
  const common = { officer, case_id },
    order = {
      ...common,
      authority: input.authority,
      reference_hash: Buffer.from(input.commitment, "hex"),
    },
    account = subjects[0];
  const options = { timeoutInSeconds: 300 };
  let result;
  switch (input.method) {
    case "open_case":
      result = await client.open_case({ ...order, subjects }, options);
      break;
    case "open_case_and_freeze":
      result = await client.open_case_and_freeze(
        { ...order, accounts: subjects },
        options,
      );
      break;
    case "freeze":
      result = await client.freeze({ ...common, account }, options);
      break;
    case "unfreeze":
      result = await client.unfreeze(
        { ...common, account, hold_case_id: uint(input.holdId) },
        options,
      );
      break;
    case "clawback":
      requireValue(
        /^[1-9]\d{0,38}$/.test(input.amount) &&
          BigInt(input.amount) < 1n << 127n,
        "Enter a positive amount in base units.",
      );
      result = await client.clawback(
        { ...common, account, amount: BigInt(input.amount) },
        options,
      );
      break;
    case "close_case":
      result = await client.close_case(common, options);
      break;
  }
  requireValue(result.result.isOk(), "Contract simulation refused the action.");
  const xdr = result.toXdr(),
    tx = TransactionBuilder.fromXDR(xdr, Networks.TESTNET);
  return {
    xdr,
    hash: Buffer.from(tx.hash()).toString("hex"),
    contract: d.contracts.case_freeze,
    policy: d.policy_hash,
    rpcUrl:
      process.env.RULEBOOK_PUBLIC_RPC_URL ??
      "https://soroban-testnet.stellar.org",
  };
}
