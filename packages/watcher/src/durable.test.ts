import assert from "node:assert/strict";
import { spawn, spawnSync } from "node:child_process";
import { once } from "node:events";
import { chmodSync, existsSync, mkdtempSync, readFileSync, rmSync, statSync, unlinkSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { fileURLToPath } from "node:url";
import { test } from "node:test";
import { tick, reportFailure } from "./index.ts";
import { Store, streamKey } from "./store.ts";
import type { First, Stream } from "./store.ts";
import { eventKey, project } from "./project.ts";
import { config, dep, event, FixtureChain, hash, policy, raw, rule } from "../test/chain.ts";

const worker = fileURLToPath(new URL("../test/worker.ts", import.meta.url));
const read = (path: string) => JSON.parse(readFileSync(path, "utf8"));
function temp(t: { after(f: () => void): void }) {
  const dir = mkdtempSync(join(tmpdir(), "rulebook-test-"));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  return {
    dir,
    db: join(dir, "watcher.sqlite"),
    feed: join(dir, "feed.json"),
    legacy: join(dir, "legacy.json"),
    submissions: join(dir, "submissions.json"),
  };
}

test(
  "SIGKILL during the second page rolls back events, first drafts and cursor, and restart rebuilds history",
  { timeout: 15_000 },
  async (t) => {
    const p = temp(t);
    const child = spawn(process.execPath, [worker, p.dir, "crash"], { stdio: ["ignore", "pipe", "inherit"] });
    t.after(() => {
      if (child.signalCode === null) child.kill("SIGKILL");
    });
    const closed = once(child, "exit");
    assert.equal(String((await once(child.stdout, "data"))[0]), "kill now\n");
    child.kill("SIGKILL");
    assert.deepEqual(await closed, [null, "SIGKILL"]);
    const partial = new Store(p.db);
    assert.equal(partial.rows("events").length, 1);
    assert.equal(partial.rows("decisions").length, 1);
    const first = partial.rows<First>("decisions")[0];
    assert.equal(partial.rows<Stream>("streams")[0].cursor, "unfinished");
    assert.equal(partial.rows<Stream>("streams")[0].through, 9);
    partial.close();
    const restart = () => {
      const r = spawnSync(process.execPath, [worker, p.dir, "finish"], { encoding: "utf8" });
      assert.equal(r.status, 0, r.stderr);
      return read(p.feed);
    };
    const after = restart();
    assert.equal(after.events.length, 3);
    assert.deepEqual(
      after.notices.map((n: First) => n.status),
      ["draft", "rule_pending", "not_required"],
    );
    assert.equal(after.notices[0].detected_at, first.detected_at);
    assert.deepEqual(after.watcher.gaps, []);
    assert.equal(after.watcher.scanned_to, 13);
    assert.equal(after.watcher.complete, true);
    unlinkSync(p.feed);
    assert.deepEqual(restart().notices, after.notices);
  },
);

test("a retention gap after a partly scanned ledger is durable and fails closed", async (t) => {
  const p = temp(t),
    store = new Store(p.db),
    chain = new FixtureChain();
  t.after(() => store.close());
  store.configure(config());
  const s = store.get<Stream>("streams", streamKey(dep))!;
  store.transaction(() =>
    store.page({ ...s, cursor: "partial", verified: true }, [event("frozen", 10, 1)], "2026-11-30T01:00:00Z"),
  );
  chain.oldest = 12;
  await assert.rejects(tick(store, chain, config(), p), (e) => {
    reportFailure(store, e, p);
    return true;
  });
  const f = read(p.feed);
  assert.equal(f.cursor, "partial");
  assert.deepEqual(
    f.watcher.gaps.map((g: any) => [g.from_ledger, g.to_ledger]),
    [[10, 11]],
  );
  assert.equal(f.watcher.complete, false);
  chain.oldest = 8;
  await assert.rejects(tick(store, chain, config(), p), /retention gap/);
  assert.equal(store.rows("decisions").length, 1);
});

test("rejected retained cursor replays incomplete ledger, then rejects a changed checkpoint hash", async (t) => {
  const p = temp(t),
    store = new Store(p.db),
    chain = new FixtureChain();
  t.after(() => store.close());
  chain.failCursor = true;
  const f = await tick(store, chain, config(), p);
  assert.equal(chain.rejected, true);
  assert.equal(f.notices.length, 3);
  chain.badReset = true;
  await assert.rejects(tick(store, chain, config(), p), /reset at checkpoint/);
  assert.equal(store.rows("decisions").length, 3);
});

test("retiring a manifest preserves history and first decisions, including first-seen pending", async (t) => {
  const p = temp(t),
    store = new Store(p.db),
    chain = new FixtureChain();
  t.after(() => store.close());
  const before = await tick(store, chain, config(), p);

  const next = { deployments: [], policies: new Map() };
  const f = await tick(store, chain, next, p);
  assert.deepEqual(f.notices, before.notices);
  assert.equal(f.events.length, 3);
  assert.equal(f.rule_sets.find((r) => r.policy_hash === hash)?.deployed, false);
  assert.equal(store.rows("manifests").length, 1);
  assert.equal(store.rows<string>("policies")[0], raw);
  assert.equal(f.notices[1].status, "rule_pending");
  assert.equal(f.notices[1].deadline, null);
});

test("a recorded submission is scoped to its composite ID and preserves the ledger deadline", async (t) => {
  const p = temp(t),
    store = new Store(p.db),
    chain = new FixtureChain();
  t.after(() => store.close());
  const f = await tick(store, chain, config(), p);
  const n = f.notices[0],
    key = eventKey(n.network_epoch, n.contract!, n.id);
  const submitted = { submitted_at: n.deadline, channel: "Portal", receipt: "abc" };
  writeFileSync(p.submissions, JSON.stringify({ [key]: submitted }));
  assert.equal(store.feed(p.feed, p.submissions).notices[0].stage, "submitted");
  submitted.submitted_at = "2026-12-02T00:00:00Z";
  writeFileSync(p.submissions, JSON.stringify({ [key]: submitted }));
  assert.equal(store.feed(p.feed, p.submissions).notices[0].stage, "submitted_late");
});

test("reserve rotation, ageing, shortfall, and pending rules survive projection", () => {
  const d = {
    ...dep,
    contracts: { ...dep.contracts, reserve_guard: "CG" },
    constructors: { reserve_guard: { max_age_secs: "20", custodian_key: "mock" } },
  };
  const rs = { ...policy, policy_hash: hash, min_reserve_bps: rule(10000) };
  const mint = {
    ...event("minted", 10, 1),
    contract: "CG",
    topics: ["GA"],
    data: { issued_upper: "11", amount: "11", observed_at: "5" },
  };
  const report = {
    ...event("reserves_attested", 10, 2),
    contract: "CG",
    topics: [1],
    data: { observed_at: "5", amount: "10" },
  };
  const rows = [mint, report],
    state = (events = rows, time = 10000, policy = rs) =>
      project(events, [d], [policy], time).reserves[0].status;
  assert.equal(state([]), "unattested");
  assert.equal(state(), "underbacked");
  assert.equal(state(rows, 26000), "stale");
  assert.equal(state([mint, { ...report, data: { observed_at: "5", amount: "11" } }]), "covered");
  assert.equal(state(rows, 10000, { ...rs, min_reserve_bps: rule(null) }), "rule_pending");
  assert.equal(
    state([...rows, { ...report, name: "custodian_set", id: "other", topics: [2] }]),
    "unattested",
  );
});

test("invalid submissions report a recoverable error and retain the last validated receipt", async (t) => {
  const p = temp(t),
    store = new Store(p.db),
    chain = new FixtureChain();
  t.after(() => store.close());
  const f = await tick(store, chain, config(), p);
  const n = f.notices[0],
    key = eventKey(n.network_epoch, n.contract!, n.id);
  writeFileSync(
    p.submissions,
    JSON.stringify({ [key]: { submitted_at: n.deadline, channel: "Portal", receipt: "previous" } }),
  );
  const ok = await tick(store, chain, config(), p);
  writeFileSync(p.submissions, "broken");
  await assert.rejects(tick(store, chain, config(), p), (e) => {
    reportFailure(store, e, p);
    return true;
  });
  const error = read(p.feed);
  assert.equal(error.watcher.complete, false);
  assert.equal(error.watcher.last_ok_at, ok.watcher.last_ok_at);
  assert.match(error.watcher.last_error, /submission/);
  assert.equal(error.notices[0].submission.receipt, "previous");
  writeFileSync(p.submissions, "{}");
  const restored = await tick(store, chain, config(), p);
  assert.equal(restored.watcher.complete, true);
  assert.equal(restored.notices[0].submission, null);
});

test("identical RPC IDs and case IDs in different contract deployments remain separate", () => {
  const a = event("case_opened", 10, 1),
    d2 = { ...dep, contracts: { case_freeze: "CSECOND" } };
  const f = project([a, { ...a, contract: "CSECOND" }], [dep, d2], [{ ...policy, policy_hash: hash }]);
  assert.equal(f.cases.length, 2);
  assert.deepEqual(
    f.events.map((e) => e.contract),
    ["CCASE", "CSECOND"],
  );
});

test("v1 import preserves original decisions and receipts after the submission file goes missing", async (t) => {
  const p = temp(t);
  const c = config(),
    legacy = { ...c.deployments[0], abi_version: 1, network_epoch: undefined };
  const e = { ...event("frozen", 10, 1), network_epoch: undefined };
  const rs = { ...policy, schema_version: undefined };
  const historic = project([e], [{ ...legacy, policy_hash: undefined }], [rs]).notices[0];
  const receipt = {
    submitted_at: "2026-11-30T00:04:00.000Z",
    channel: "filing portal",
    receipt: "opaque-0009",
  };
  const file = {
    events: [e],
    notices: [{ ...historic, detected_at: null, body: "Original first draft", submission: receipt }],
    cursor: "old",
  };
  writeFileSync(p.legacy, JSON.stringify(file));
  let store = new Store(p.db);
  store.configure({ deployments: [legacy], policies: c.policies });
  store.migrate(p.legacy, p.feed);
  const f = store.feed(p.feed, p.submissions);
  assert.equal(f.notices[0].body, "Original first draft");
  assert.equal(f.notices[0].detected_at, null);
  assert.deepEqual(f.notices[0].submission, receipt);
  assert.equal(read(p.legacy).cursor, "old");
  writeFileSync(p.submissions, JSON.stringify({ [historic.id]: { ...receipt, receipt: "ack-2" } }));
  store.feed(p.feed, p.submissions);
  store.close();
  unlinkSync(p.submissions);
  store = new Store(p.db);
  try {
    assert.equal(store.feed(p.feed, p.submissions).notices[0].submission?.receipt, "ack-2");
  } finally {
    store.close();
  }
});

test("audit database is private on creation and reopening", (t) => {
  const p = temp(t);
  const store = new Store(p.db);
  store.close();
  assert.equal(statSync(p.db).mode & 0o777, 0o600);
  chmodSync(p.db, 0o644);
  const reopened = new Store(p.db);
  reopened.close();
  assert.equal(statSync(p.db).mode & 0o777, 0o600);
});

test("a replacement database preserves previously published history pending restoration", async (t) => {
  const p = temp(t);
  const original = new Store(p.db);
  const before = await tick(original, new FixtureChain(), config(), p);
  original.close();
  const empty = new Store(join(p.dir, "replacement.sqlite"));
  t.after(() => empty.close());
  await assert.rejects(tick(empty, new FixtureChain(), { deployments: [], policies: new Map() }, p), (err) => {
    reportFailure(empty, err, p);
    return /restore the watcher database/.test(String(err));
  });
  const blocked = read(p.feed);
  assert.deepEqual(blocked.events, before.events);
  assert.deepEqual(blocked.notices, before.notices);
  assert.equal(blocked.watcher.complete, false);
  assert.match(blocked.watcher.last_error, /restore the watcher database/);
  assert.equal(blocked.watcher.last_ok_at, before.watcher.last_ok_at);
  const restored = new Store(p.db);
  t.after(() => restored.close());
  const after = await tick(restored, new FixtureChain(), config(), p);
  assert.deepEqual(after.notices, before.notices);
  assert.equal(after.watcher.complete, true);
});
