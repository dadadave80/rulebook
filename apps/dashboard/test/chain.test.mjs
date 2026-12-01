import assert from "node:assert/strict";
import test from "node:test";
import { frozenNow, identicon, noticeState, span, units } from "../lib/chain.ts";

test("amounts, spans and notice states read the way the desk shows them", () => {
  assert.equal(units("10000000000"), "1,000");
  assert.equal(units("200000001"), "20.0000001");
  assert.equal(units(null), "unknown");
  assert.equal(span(45_000), "45s");
  assert.equal(span(3 * 3600_000 + 20 * 60_000 + 5_000), "3h 20m");
  assert.equal(span(2 * 86400_000 + 30_000), "2d");
  const at = Date.parse("2026-11-30T10:00:00Z");
  assert.equal(noticeState({ deadline: "2026-11-30T09:00:00Z" }, at).label, "Overdue");
  assert.equal(noticeState({ deadline: "2026-11-30T11:00:00Z" }, at).due, "due in 1h");
  assert.equal(noticeState({ deadline: "2026-11-30T09:00:00Z", stage: "submitted" }, at).label, "Submitted");
  assert.equal(noticeState({ deadline: null }, at).label, "Rule pending");
});

test("an account stays frozen until every case releases its hold", () => {
  const a = (kind, case_id, account = "GA") => ({ kind, case_id, account, jurisdiction: "J1" });
  assert.equal(frozenNow([a("frozen", "1"), a("frozen", "2"), a("hold_released", "1")]).size, 1);
  assert.equal(frozenNow([a("frozen", "1"), a("frozen", "2"), a("hold_released", "1"), a("unfrozen", "2")]).size, 0);
  assert.equal(frozenNow([a("frozen", "1"), a("frozen", "1", "GB"), a("unfrozen", "1")]).size, 1);
});

test("identicons are stable and mirrored", () => {
  const { hue, cells } = identicon("GATPDIZTD2E7KGFJRXKQW2GS43J3GLH5XNWUSP27LSDSG3JRHQTNH4YG");
  assert.deepEqual(identicon("GATPDIZTD2E7KGFJRXKQW2GS43J3GLH5XNWUSP27LSDSG3JRHQTNH4YG"), { hue, cells });
  for (const [x, y] of cells) assert.ok(cells.some(([u, v]) => u === 4 - x && v === y));
});
