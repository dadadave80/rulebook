import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";

test("the offline replay quotes a freeze and notice from the published deployment", async () => {
  const read = (p) => readFile(new URL(p, import.meta.url), "utf8");
  const html = await read("../public/replay.html");
  const feed = JSON.parse(await read("../../../deployments/testnet-feed.json"));
  const deployments = JSON.parse(await read("../../../deployments/testnet.json"));
  const id = html.match(/data-case-id="(\d+)"/)?.[1];
  const notice = feed.notices.find(n => n.case_id === id && n.action === "frozen");
  assert.ok(notice);
  const freeze = feed.events.find(e => e.id === notice.id);
  assert.equal(freeze.contract, deployments.find(d => d.jurisdiction === "NG").contracts.case_freeze);
  assert.equal(freeze.data.authority, "FiuInstruction");
  assert.equal(freeze.data.balance, "9000000000");
  assert.deepEqual(notice.to, ["CBN", "NFIU"]);
  assert.equal(Date.parse(notice.deadline) - Date.parse(freeze.at), 86_400_000);
  assert.ok(html.includes(freeze.tx) && html.includes(notice.deadline));
  const docket = html.match(/<div class="docket">([\s\S]*?)<\/div>/)?.[1];
  assert.ok(docket?.includes("Reporting deadline") && docket.includes("Draft prepared"));
  assert.equal(Date.parse(docket.match(/<time datetime="([^"]+)"/)?.[1]), Date.parse(notice.deadline));
  assert.ok(html.includes(freeze.ledger.toLocaleString("en-US")));
  assert.ok(html.includes("Error(Contract, #5)"));
});

test("the landing junction quotes the same confirmed freeze and reporting deadline as the replay", async () => {
  const read = async (file) => JSON.parse(await readFile(new URL(file, import.meta.url), "utf8"));
  const exhibit = await read("../app/recorded-case.json");
  const archive = await read("../../../deployments/testnet-feed.json");
  const freeze = archive.actions.find(event => event.kind === "frozen" && event.tx === exhibit.tx);
  assert.ok(freeze);
  const draft = archive.notices.find(notice => notice.id === freeze.id);
  assert.ok(draft);
  const { case_id, authority, balance, ledger, tx } = freeze;
  assert.deepEqual(exhibit, { case_id, authority, balance, ledger, tx, deadline: draft.deadline });
});

test("the hold timeline follows four confirmed transitions on the same account", async () => {
  const read = async path => JSON.parse(await readFile(new URL(path, import.meta.url), "utf8"));
  const timeline = await read("../app/recorded-holds.json");
  const archive = await read("../../../deployments/testnet-feed.json");
  const holder = archive.actions.find(a => a.kind === "frozen" && a.case_id === "1796033914").account;
  const transitions = archive.actions.filter(a => a.account === holder
    && ["1796033913", "1796033916"].includes(a.case_id)
    && ["frozen", "hold_released", "unfrozen"].includes(a.kind));
  assert.deepEqual(timeline, transitions.map(({ case_id, authority, kind, tx, ledger, at }) =>
    ({ case_id, authority, kind, tx, ledger, at })));
  assert.deepEqual(timeline.map(a => a.kind), ["frozen", "frozen", "hold_released", "unfrozen"]);
});
