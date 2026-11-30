import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";

test("the offline replay quotes a freeze and notice from the published deployment", async () => {
  const read = (p) => readFile(new URL(p, import.meta.url), "utf8");
  const html = await read("../public/replay.html");
  const feed = JSON.parse(await read("../../../deployments/testnet-feed.json"));
  const deployments = JSON.parse(await read("../../../deployments/testnet.json"));
  const id = html.match(/Nigeria \/ Case (\d+)/)?.[1];
  const notice = feed.notices.find(n => n.case_id === id && n.action === "frozen");
  assert.ok(notice);
  const freeze = feed.events.find(e => e.id === notice.id);
  assert.equal(freeze.contract, deployments.find(d => d.jurisdiction === "NG").contracts.case_freeze);
  assert.equal(freeze.data.authority, "FiuInstruction");
  assert.equal(freeze.data.balance, "9000000000");
  assert.deepEqual(notice.to, ["CBN", "NFIU"]);
  assert.equal(Date.parse(notice.deadline) - Date.parse(freeze.at), 86_400_000);
  assert.ok(html.includes(freeze.tx) && html.includes(notice.deadline));
  assert.ok(html.includes(freeze.ledger.toLocaleString("en-US")));
  assert.ok(html.includes("Error(Contract, #5)"));
});
