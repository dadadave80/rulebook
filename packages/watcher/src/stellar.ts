import {
  Account,
  Contract,
  Networks,
  TransactionBuilder,
  contract,
  rpc,
  scValToNative,
} from "@stellar/stellar-sdk";
import { isDeepStrictEqual } from "node:util";
import { requireFact, sha256, WatchError } from "./config.ts";
import type { Deployment, Ev } from "./project.ts";

export function plain(v: unknown): unknown {
  if (v == null) return null;
  if (typeof v === "bigint") return v.toString();
  if (v instanceof Uint8Array) return Buffer.from(v).toString("hex");
  if (Array.isArray(v)) return v.map(plain);
  if (v instanceof Map) return Object.fromEntries([...v].map(([k, x]) => [String(k), plain(x)]));
  if (typeof v === "object") return Object.fromEntries(Object.entries(v).map(([k, x]) => [k, plain(x)]));
  return v;
}
export function decode(e: rpc.Api.EventResponse, d: Deployment): Ev {
  const [name, ...topics] = e.topic.map((t) => plain(scValToNative(t)));
  const data = plain(scValToNative(e.value)) as Record<string, unknown>;
  requireFact(
    typeof name === "string" && data && typeof data === "object" && !Array.isArray(data),
    "invalid application event",
  );
  if (d.abi_version !== 2 && Array.isArray(data.authority) && data.authority.length === 1)
    data.authority = data.authority[0];
  const id = e.contractId?.contractId();
  requireFact(id && Object.values(d.contracts).includes(id), "unexpected event contract");
  requireFact(Number.isFinite(Date.parse(e.ledgerClosedAt)), "invalid event close time");
  return {
    id: e.id,
    network_epoch: d.network_epoch ?? null,
    contract: id,
    name,
    topics,
    data,
    ledger: e.ledger,
    at: new Date(e.ledgerClosedAt).toISOString(),
    tx: e.txHash,
    xdr: { topics: e.topic.map((t) => t.toXDR("base64")), data: e.value.toXDR("base64") },
  };
}
export type Scan = { cursor: string; through: number; events: Ev[] };
export interface Chain {
  network(): Promise<string>;
  health(): Promise<{ oldestLedger: number; latestLedger: number }>;
  hash(ledger: number, previous?: boolean): Promise<string>;
  verify(d: Deployment): Promise<Record<string, string[]>>;
  abi(hash: string): Promise<string[]>;
  page(d: Deployment, from: number, cursor: string | null): Promise<Scan>;
}
export class CursorRejected extends Error {}
export class Stellar implements Chain {
  server: rpc.Server;
  constructor(url: string) {
    this.server = new rpc.Server(url, { allowHttp: url.startsWith("http://") });
  }
  async network() {
    return (await this.server.getNetwork()).passphrase;
  }
  health() {
    return this.server.getHealth();
  }
  async hash(ledger: number, previous = false) {
    const result = await this.server.getLedgers({ startLedger: ledger, pagination: { limit: 1 } });
    const l = result.ledgers[0];
    requireFact(l?.sequence === ledger && /^[a-f0-9]{64}$/.test(l.hash), "invalid ledger anchor");
    return previous ? l.headerXdr.header.previousLedgerHash.toString() : l.hash;
  }
  async abi(hash: string) {
    const wasm = await this.server.getContractWasmByHash(hash, "hex");
    requireFact(sha256(wasm) === hash, "Wasm digest mismatch");
    return contract.Spec.fromWasm(wasm).entries.map((e) => e.toXDR("base64"));
  }
  async verify(d: Deployment) {
    const abis: Record<string, string[]> = {};
    if (d.abi_version !== 2) return abis;
    let firstCreation = Infinity;
    for (const [role, id] of Object.entries(d.contracts)) {
      if (!id) continue;
      const wasm = d.wasm_hashes![role],
        hash = d.deployment_txs![role],
        args = d.constructors![role];
      const abi = await this.abi(wasm);
      abis[wasm] = abi;
      const receipt = await this.server.getTransaction(hash);
      requireFact(
        receipt.status === "SUCCESS" && receipt.returnValue && scValToNative(receipt.returnValue) === id,
        "creation receipt mismatch",
      );
      firstCreation = Math.min(firstCreation, receipt.ledger);
      const tx = TransactionBuilder.fromXDR(receipt.envelopeXdr.toXDR("base64"), d.network_passphrase ?? Networks.TESTNET);
      requireFact(Buffer.from(tx.hash()).toString("hex") === hash, "creation transaction hash mismatch");
      const inner = "innerTransaction" in tx ? tx.innerTransaction : tx;
      const op = inner.operations[0];
      requireFact(
        inner.operations.length === 1 &&
          op.type === "invokeHostFunction" &&
          op.func.type === "hostFunctionTypeCreateContractV2",
        "invalid creation operation",
      );
      const creation = op.func.createContractV2;
      requireFact(
        creation.executable.type === "contractExecutableWasm" &&
          creation.executable.wasmHash.toString() === wasm,
        "creation executable mismatch",
      );
      const fields = new contract.Spec(abi).getFunc("__constructor").inputs;
      const values = Object.fromEntries(
        fields.map((field, i) => [field.name.toString(), plain(scValToNative(creation.constructorArgs[i]))]),
      );
      requireFact(isDeepStrictEqual(values, args), "creation arguments mismatch");
      const sim = new TransactionBuilder(new Account(String(args.admin), "0"), {
        fee: "100",
        networkPassphrase: d.network_passphrase ?? Networks.TESTNET,
      })
        .addOperation(new Contract(id).call("policy_hash"))
        .setTimeout(30)
        .build();
      const view = await this.server.simulateTransaction(sim);
      requireFact(
        rpc.Api.isSimulationSuccess(view) &&
          view.result &&
          plain(scValToNative(view.result.retval)) === d.policy_hash,
        "on-chain policy digest mismatch",
      );
    }
    requireFact(firstCreation === d.ledger, "deployment starts after or before its first constructor");
    return abis;
  }
  async page(d: Deployment, from: number, cursor: string | null) {
    const filters: rpc.Api.EventFilter[] = [
      { type: "contract", contractIds: Object.values(d.contracts).filter((v): v is string => !!v) },
    ];
    let p: rpc.Api.GetEventsResponse;
    try {
      p = await this.server.getEvents(
        cursor ? { filters, cursor, limit: 200 } : { filters, startLedger: from, limit: 200 },
      );
    } catch (err) {
      if (cursor && /cursor|ledger range/i.test(String((err as Error)?.message))) throw new CursorRejected();
      throw err;
    }
    // RPC returns the last event ID for an unfinished page, and an end-of-ledger TOID otherwise.
    // Only the latter establishes complete ledger coverage. Always pass the original cursor back unmodified.
    const last = p.events.at(-1);
    if (!p.cursor || !/^\d+-\d+$/.test(p.cursor)) throw new WatchError("unrecognized RPC coverage cursor");
    const through = last?.id === p.cursor ? last.ledger - 1 : Number(BigInt(p.cursor.split("-")[0]) >> 32n);
    requireFact(
      Number.isSafeInteger(through) &&
        through <= p.latestLedger &&
        through >= from - 1 &&
        p.cursor !== cursor,
      "invalid scan progress",
    );
    return {
      cursor: p.cursor,
      through,
      events: p.events
        .filter((e) => e.type === "contract" && e.inSuccessfulContractCall !== false)
        .map((e) => decode(e, d)),
    };
  }
}
