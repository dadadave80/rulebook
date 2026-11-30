import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { project } from "./project.ts";
import type { Deployment, Ev } from "./project.ts";
import type { RuleSet } from "./notice.ts";

const dir = new URL("../../../rules/", import.meta.url);
const rules: RuleSet[] = readdirSync(dir).map((f) => JSON.parse(readFileSync(new URL(f, dir), "utf8")));
const rs = rules.find((r) => r.case_authorities.value !== null)!;

const dep: Deployment = {
  jurisdiction: rs.jurisdiction, rules: "", ledger: 1, asset: "", issuer: "", token: "",
  contracts: { case_freeze: "CCF", p2p_escrow: "CESC" },
};

let n = 0;
const ev = (contract: string, name: string, topics: unknown[], data: Record<string, unknown> = {}): Ev => ({
  id: String(++n).padStart(4, "0"), contract, name, topics, data, ledger: n, at: "2026-11-30T10:00:00.000Z", tx: `tx${n}`,
});

test("case goes open then closed, and freeze drafts a notice", () => {
  const events = [
    ev("CCF", "case_opened", [1n], { authority: "CourtOrder" }),
    ev("CCF", "frozen", ["1", "GA"], { authority: "CourtOrder", balance: "5" }),
    ev("CCF", "case_closed", ["1"]),
  ];
  const f = project(events, [dep], rules);
  assert.equal(f.cases.length, 1);
  assert.equal(f.cases[0].status, "closed");
  assert.equal(f.notices.length, 1);
  assert.equal(f.notices[0].account, "GA");
});

test("trades go open → released and open → refunded", () => {
  const events = [
    ev("CESC", "trade_opened", ["1"], { amount: "5" }),
    ev("CESC", "trade_opened", ["2"], { amount: "5" }),
    ev("CESC", "trade_released", ["1"]),
    ev("CESC", "trade_refunded", ["2"]),
  ];
  const status = project(events, [dep], rules).trades.map((t) => t.status);
  assert.deepEqual(status, ["released", "refunded"]);
});

test("duplicate IDs and unknown contracts are dropped", () => {
  const e = ev("CCF", "case_opened", ["9"]);
  const f = project([e, { ...e }, ev("COTHER", "case_opened", ["8"])], [dep], rules);
  assert.equal(f.events.length, 1);
  assert.equal(f.cases.length, 1);
});

test("every rule set is listed and undeployed ones are marked", () => {
  const f = project([], [dep], rules);
  assert.equal(f.rule_sets.length, rules.length);
  for (const r of f.rule_sets) assert.equal(r.deployed, r.jurisdiction === dep.jurisdiction);
});

test("a seizure counts only when its escrow belongs to the same deployment", () => {
  const events = [
    ev("CESC", "trade_opened", ["3"], { amount: "5" }),
    ev("CCF", "seized", ["1", "GSELLER"], { escrow: "CESC", trade_id: "3", amount: "5", authority: "CourtOrder" }),
    ev("CESC", "trade_seized", ["3"]),
    ev("CCF", "seized", ["1", "GSELLER"], { escrow: "COTHER", trade_id: "9", amount: "5", authority: "CourtOrder" }),
    ev("CCF", "seized", ["1", "GSELLER"], { escrow: "CCF", trade_id: "10", amount: "5", authority: "CourtOrder" }),
  ];
  const f = project(events, [dep], rules);
  assert.deepEqual(f.actions.map((a) => [a.kind, a.trade_id]), [["seized", "3"]]);
  assert.equal(f.notices.length, 1);
  assert.equal(f.trades[0].status, "seized");
});

test("lifting one of several holds is recorded separately from unfreezing", () => {
  const event = ev("CCF", "hold_released", ["1", "GA"], { authority: "CourtOrder", remaining: 1 });
  const feed = project([event], [dep], rules);
  assert.deepEqual(feed.actions.map(a => [a.kind, a.case_id, a.account]), [["hold_released", "1", "GA"]]);
  assert.equal(feed.notices.length, 0);
  assert.equal(feed.actions[0].remaining_holds, 1);
});
