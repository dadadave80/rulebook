import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { draft } from "./notice.ts";
import type { Action, RuleSet } from "./notice.ts";

const dir = new URL("../../../rules/", import.meta.url);
const rules: RuleSet[] = readdirSync(dir).map((f) => JSON.parse(readFileSync(new URL(f, dir), "utf8")));
const withValue = rules.find((r) => r.freeze_notice.value !== null)!;
const pending = rules.find((r) => r.freeze_notice.value === null)!;

const action = (kind: string, rs: RuleSet): Action => ({
  id: "1", jurisdiction: rs.jurisdiction, kind, case_id: "7", account: "GACCOUNT", amount: "100",
  balance: "1000", authority: "CourtOrder", reference_hash: "ab", officer: "GOFFICER",
  ledger: 1, at: "2026-11-30T10:00:00.000Z", tx: "tx",
});

test("frozen action uses the rule set's deadline and recipients", () => {
  const n = draft(action("frozen", withValue), withValue)!;
  const v = withValue.freeze_notice.value as { within_hours: number; to: string[] };
  assert.equal(Date.parse(n.deadline!) - Date.parse(n.occurred_at), v.within_hours * 3_600_000);
  assert.deepEqual(n.to, v.to);
  assert.equal(n.rule_ref, withValue.freeze_notice.ref);
  assert.equal(n.status, "draft");
  assert.match(n.body, /balance 1000/);
});

test("clawback notice includes the amount", () => {
  assert.match(draft(action("clawed_back", withValue), withValue)!.body, /amount 100/);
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
