import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { draft } from "./notice.ts";
import type { Action, RuleSet } from "./notice.ts";

const dir = new URL("../../../rules/", import.meta.url);
const rules: RuleSet[] = readdirSync(dir).filter((f) => f.endsWith(".json")).map((f) => JSON.parse(readFileSync(new URL(f, dir), "utf8")));
const withValue = rules.find((r) => r.freeze_notice.value !== null)!;
const pending = rules.find((r) => r.freeze_notice.value === null)!;

type Recipients = { within_hours?: number; without_delay?: boolean; to: string[]; to_if_relevant?: string[]; ref?: string };
type NoticeRule = Recipients & { within_hours: number; by_authority?: Record<string, Recipients> };
const v = withValue.freeze_notice.value as NoticeRule;
const AUTHORITIES = ["CourtOrder", "RegulatoryDirective", "FiuInstruction", "SanctionsDesignation"];
const plain = AUTHORITIES.find((x) => !v.by_authority?.[x])!;

const action = (kind: string, rs: RuleSet, authority = plain): Action => ({
  id: "1", jurisdiction: rs.jurisdiction, kind, case_id: "7", account: "GACCOUNT", amount: "100",
  balance: "10000000000", authority, reference_hash: "ab", officer: "GOFFICER", trade_id: "4",
  ledger: 1, at: "2026-11-30T10:00:00.000Z", tx: "tx",
});

test("default authority uses the rule set's deadline and recipients", () => {
  const n = draft(action("frozen", withValue), withValue)!;
  assert.equal(Date.parse(n.deadline!) - Date.parse(n.occurred_at), v.within_hours * 3_600_000);
  assert.deepEqual(n.to, v.to);
  assert.deepEqual(n.to_if_relevant, v.to_if_relevant ?? []);
  assert.equal(n.rule_ref, withValue.freeze_notice.ref);
  assert.equal(n.status, "draft");
  assert.match(n.body, /balance 1000\b/);
});

test("per-authority entries replace the default recipients and timing", () => {
  for (const [authority, o] of Object.entries(v.by_authority ?? {})) {
    const n = draft(action("frozen", withValue, authority), withValue)!;
    assert.deepEqual(n.to, o.to, authority);
    assert.deepEqual(n.to_if_relevant, o.to_if_relevant ?? [], authority);
    assert.equal(n.without_delay, !!o.without_delay, authority);
    if (o.without_delay) assert.equal(n.deadline, n.occurred_at, authority);
    else assert.equal(Date.parse(n.deadline!) - Date.parse(n.occurred_at), (o.within_hours ?? v.within_hours) * 3_600_000);
    assert.equal(n.rule_ref, o.ref ?? withValue.freeze_notice.ref, authority);
  }
});

test("clawback and seizure notices give the amount in asset units", () => {
  const a = { ...action("clawed_back", withValue), amount: "1005000000" };
  assert.match(draft(a, withValue)!.body, /amount 100\.5\b/);
  assert.match(draft({ ...a, kind: "seized" }, withValue)!.body, /escrow trade 4, amount 100\.5\b/);
});

test("null rule value gives a pending notice", () => {
  const n = draft(action("frozen", pending), pending)!;
  assert.equal(n.status, "rule_pending");
  assert.equal(n.deadline, null);
  assert.deepEqual(n.to, []);
  assert.equal(n.rule_ref, pending.freeze_notice.ref ?? null);
  assert.equal(n.rule_note, pending.freeze_notice.note);
});

test("unfreeze does not need a notice", () => {
  assert.equal(draft(action("unfrozen", withValue), withValue), null);
});
