import assert from "node:assert/strict";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { test } from "node:test";
import { Contract, nativeToScVal, StrKey, xdr } from "@stellar/stellar-sdk";
import { loadConfig, policyFile } from "./config.ts";
import { decode } from "./stellar.ts";
import { dep, hash, policy, raw, rule } from "../test/chain.ts";

test("mutable publication can advance while an existing deployment resolves its exact archived bytes", (t) => {
  const dir = mkdtempSync(join(tmpdir(), "rulebook-policy-"));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  mkdirSync(join(dir, "rules/archive"), { recursive: true });
  const published = join(dir, "rules/AA.json");
  writeFileSync(published, JSON.stringify({ ...policy, freeze_notice: rule(false) }));
  const archive = join(dir, "rules/archive", hash + ".json");
  writeFileSync(archive, raw);
  const id = StrKey.encodeContract(new Uint8Array(32));
  const governor = StrKey.encodeEd25519PublicKey(new Uint8Array(32));
  const args = {
    admin: governor,
    token: dep.token,
    escrow: null,
    guard: null,
    policy_hash: hash,
    policy: {
      freeze: null,
      clawback: null,
      unfreeze: null,
      clawback_requires_hold: null,
      unfreeze_hold_authorities: null,
    },
  };
  const manifest = join(dir, "manifest.json");
  writeFileSync(
    manifest,
    JSON.stringify([
      {
        ...dep,
        admin: governor,
        rules: "rules/AA.json",
        contracts: { case_freeze: id },
        constructors: { case_freeze: args },
        wasm_hashes: { case_freeze: hash },
        deployment_txs: { case_freeze: hash },
      },
    ]),
  );
  const c = loadConfig(manifest, dir);
  assert.equal(c.policies.get(hash)?.raw, raw);
  assert.equal(c.deployments[0].policy_hash, hash);
  const [publishedDeployment] = JSON.parse(readFileSync(manifest, "utf8"));
  writeFileSync(manifest, JSON.stringify([{ ...publishedDeployment, admin: id }]));
  assert.throws(() => loadConfig(manifest, dir), /governor/);
  writeFileSync(manifest, JSON.stringify([{ ...publishedDeployment, constructors: {
    case_freeze: { ...args, admin: StrKey.encodeEd25519PublicKey(new Uint8Array(32).fill(1)) },
  } }]));
  assert.throws(() => loadConfig(manifest, dir), /governor/);
  writeFileSync(manifest, JSON.stringify([publishedDeployment]));
  writeFileSync(archive, raw + "\n");
  assert.throws(() => loadConfig(manifest, dir), /filename mismatch/);
  const malformed = {
    ...policy,
    freeze_notice: {
      ...policy.freeze_notice,
      citations: { "/missing": { source: "document", checked: "2026-11-30", ref: "A" } },
    },
  };
  writeFileSync(published, JSON.stringify(malformed));
  assert.throws(() => policyFile(published), /invalid citation pointer/);
});

test("SDK XDR decoding retains singleton subject vectors, v1 unit enums, i128/u64 strings and original bytes", () => {
  const id = StrKey.encodeContract(new Uint8Array(32)),
    d = { ...dep, contracts: { case_freeze: id } };
  const address = nativeToScVal(id, { type: "address" });
  const symbol = (name: string) => xdr.ScVal.scvSymbol(name);
  const kv = (key: string, val: xdr.ScVal) => new xdr.ScMapEntry({ key: symbol(key), val });
  const topics = [symbol("case_opened"), nativeToScVal(18446744073709551615n, { type: "u64" })];
  const value = xdr.ScVal.scvMap([
    kv("amount", nativeToScVal(2n ** 100n, { type: "i128" })),
    kv("authority", symbol("Example")),
    kv("reference_hash", xdr.ScVal.scvBytes(new Uint8Array(32))),
    kv("subjects", xdr.ScVal.scvVec([address])),
  ]);
  const data = {
    type: "contract" as const,
    id: "10-1",
    ledger: 10,
    ledgerClosedAt: "2026-11-30T00:00:00Z",
    topic: topics,
    value,
    contractId: new Contract(id),
    txHash: hash,
    transactionIndex: 0,
    operationIndex: 0,
  };
  const result = decode(data, d);
  assert.deepEqual(result.data.subjects, [id]);
  assert.equal(result.data.amount, (2n ** 100n).toString());
  assert.equal(result.data.reference_hash, "00".repeat(32));
  assert.deepEqual(result.topics, ["18446744073709551615"]);
  assert.equal(result.xdr!.data, value.toXDR("base64"));
  const legacy = decode(
    { ...data, value: xdr.ScVal.scvMap([kv("authority", xdr.ScVal.scvVec([symbol("CourtOrder")]))]) },
    { ...d, abi_version: 1 },
  );
  assert.equal(legacy.data.authority, "CourtOrder");
  assert.equal(legacy.data.subjects, undefined);
});

test("RPC coverage never marks the final event's ledger complete until the sentinel arrives", async () => {
  const { Stellar } = await import("./stellar.ts");
  const s = new Stellar("http://localhost:1"),
    id = StrKey.encodeContract(new Uint8Array(32));
  const d = { ...dep, contracts: { case_freeze: id } };
  const eventID = ((10n << 32n) + 1n).toString() + "-0000000001",
    sentinel = ((12n << 32n) + 0xffffffffn).toString() + "-9999999999";
  const responses = [
    {
      cursor: eventID,
      events: [
        {
          id: eventID,
          ledger: 10,
          type: "contract",
          contractId: new Contract(id),
          ledgerClosedAt: "2026-11-30T00:00:00Z",
          topic: [xdr.ScVal.scvSymbol("officer_set"), nativeToScVal(id, { type: "address" })],
          value: xdr.ScVal.scvMap([]),
          txHash: hash,
          transactionIndex: 0,
          operationIndex: 0,
        },
      ],
    },
    { cursor: sentinel, events: [] },
  ];
  const requests: unknown[] = [];
  s.server.getEvents = async (req) => {
    requests.push(req);
    return {
      ...responses.shift()!,
      latestLedger: 15,
      oldestLedger: 2,
      latestLedgerCloseTime: "",
      oldestLedgerCloseTime: "",
    } as any;
  };
  const partial = await s.page(d, 10, null);
  assert.equal(partial.through, 9);
  const empty = await s.page(d, 10, partial.cursor);
  assert.equal(empty.through, 12);
  assert.equal((requests[1] as any).cursor, eventID);
  assert.equal((requests[1] as any).startLedger, undefined);
});
