import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
  quarter,
  selectNotices,
  stage,
  noticeFields,
  noticeKey,
} from "../lib/records.ts";
const archive = JSON.parse(
  readFileSync(
    new URL("../../../deployments/testnet-feed.json", import.meta.url),
  ),
);
const seed = archive.notices[0];
const feed = {
  ...archive,
  read_at: Date.parse(archive.generated_at),
  mode: "replay",
};
test("notice stages use precise deadlines and human receipts", () => {
  const due = Date.parse(seed.deadline);
  assert.equal(stage(seed, due), "Due in 2h");
  assert.equal(stage(seed, due + 1), "Overdue");
  assert.equal(
    stage(
      {
        ...seed,
        submission: {
          submitted_at: seed.deadline,
          receipt: "receipt",
          channel: "portal",
        },
      },
      due + 1,
    ),
    "Filed",
  );
  assert.equal(
    stage(
      {
        ...seed,
        submission: {
          submitted_at: new Date(due + 1).toISOString(),
          receipt: "receipt",
          channel: "portal",
        },
      },
      due + 1,
    ),
    "Filed late",
  );
  assert.equal(
    stage({ ...seed, status: "rule_pending" }, due + 1),
    "Rule pending",
  );
});
test("register filters on event UTC and keeps each matching notice", () => {
  assert.equal(quarter("2026-10-01T00:00:00Z"), "2026-Q4");
  assert.equal(
    selectNotices(feed, "2026-Q4", "frozen", "2026-11-30", "2026-11-30").length,
    9,
  );
  assert.equal(selectNotices(feed, "2027-Q1", "frozen").length, 0);
  assert.equal(new Set(feed.notices.map(noticeKey)).size, 12);
  const fields = Object.fromEntries(noticeFields(feed, seed));
  assert.equal(fields.Ledger, "6001019");
  assert.equal(fields["Policy SHA-256"], "Unavailable in source");
  assert.equal(fields.Receipt, "—");
});
test("same case ID on different deployments does not merge evidence", () => {
  const n = { ...seed, network_epoch: "new", contract: "deploy2" },
    c = {
      ...feed.cases[0],
      network_epoch: "new",
      contract: "deploy2",
      reference_hash: "second",
    };
  assert.equal(
    Object.fromEntries(noticeFields({ ...feed, cases: [...feed.cases, c] }, n))[
      "Order commitment"
    ],
    "second",
  );
});

test("configured live file failures and stale coverage remain explicit", async (t) => {
  const { mkdtemp, writeFile, rm } = await import("node:fs/promises");
  const { tmpdir } = await import("node:os");
  const { join } = await import("node:path");
  const { getFeed } = await import("../lib/feed.ts");
  const dir = await mkdtemp(join(tmpdir(), "rulebook-dashboard-state-")),
    file = join(dir, "feed.json");
  const old = process.env.RULEBOOK_FEED,
    replay = process.env.RULEBOOK_REPLAY;
  t.after(async () => {
    if (old === undefined) delete process.env.RULEBOOK_FEED;
    else process.env.RULEBOOK_FEED = old;
    if (replay === undefined) delete process.env.RULEBOOK_REPLAY;
    else process.env.RULEBOOK_REPLAY = replay;
    await rm(dir, { recursive: true });
  });
  process.env.RULEBOOK_FEED = file;
  delete process.env.RULEBOOK_REPLAY;
  assert.equal((await getFeed()).mode, "error");
  await writeFile(file, "{");
  assert.match((await getFeed()).problem, /unreadable/);
  await writeFile(
    file,
    JSON.stringify({
      ...archive,
      watcher: {
        ...archive.watcher,
        last_ok_at: "2001-01-01T00:00:00Z",
        complete: false,
        last_error: "RPC timeout",
      },
    }),
  );
  const degraded = await getFeed();
  assert.match(degraded.problem, /Watcher error/);
  assert.match(degraded.problem, /Incomplete history/);
  assert.match(degraded.problem, /Watcher stale/);
  await writeFile(file, JSON.stringify({
    ...archive,
    watcher: { last_ok_at: new Date().toISOString(), gaps: [] },
  }));
  assert.match((await getFeed()).problem, /coverage unverified/i);
  process.env.RULEBOOK_REPLAY = "1";
  await writeFile(file, JSON.stringify(archive));
  const recorded = await getFeed();
  assert.equal(recorded.mode, "replay");
  assert.equal(recorded.read_at, Date.parse(archive.generated_at));
});

test("a wholly pending case policy keeps its deployment available without any authorities", async (t) => {
  const { verifiedPolicy, hash } = await import("../lib/deployments.ts");
  const { mkdtemp, writeFile, rm } = await import("node:fs/promises");
  const { tmpdir } = await import("node:os");
  const { join } = await import("node:path");
  const dir = await mkdtemp(join(tmpdir(), "rulebook-dashboard-policy-"));
  t.after(() => rm(dir, { recursive: true, force: true }));
  const bytes = Buffer.from(JSON.stringify({ jurisdiction: "XX", case_authorities: { value: null } }));
  const file = join(dir, "xx.json");
  await writeFile(file, bytes);
  const policy = { freeze: null, unfreeze: null, clawback: null, unfreeze_hold_authorities: null, clawback_requires_hold: null };
  const ctor = { policy, policy_hash: hash(bytes), token: "CTOKEN", admin: "GADMIN", guard: null, escrow: null };
  const d = { ...ctor, rules: file, jurisdiction: "XX", contracts: { p2p_escrow: null, reserve_guard: null }, constructors: { case_freeze: ctor } };
  assert.deepEqual(await verifiedPolicy(d), policy);
  await assert.rejects(verifiedPolicy({ ...d, constructors: { case_freeze: { ...ctor, policy: { ...policy, freeze: ["MockAuthority"] } } } }));
});
