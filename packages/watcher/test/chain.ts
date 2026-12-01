import { Networks } from "@stellar/stellar-sdk";
import { sha256 } from "../src/config.ts";
import { CursorRejected } from "../src/stellar.ts";
import type { Chain } from "../src/stellar.ts";
import type { Deployment, Ev } from "../src/project.ts";
import type { RuleSet } from "../src/notice.ts";

export const rule = (value: unknown) => ({
  value,
  source: "document",
  ref: "Article 1",
  checked: "2026-11-30",
  note: "Test fixture for the cited action.",
});
export const policy: RuleSet = {
  schema_version: 2,
  jurisdiction: "AA",
  name: "Test jurisdiction",
  checked: "2026-11-30",
  sources: {
    document: { title: "Fixture document", issuer: "Fixture issuer", url: "https://example.org/rules" },
  },
  case_authorities: rule(null),
  freeze_notice: rule({ within_hours: 24, to: ["Office"] }),
  unfreeze_notice: rule(null),
  clawback_notice: rule(false),
  p2p_identity_check: rule(null),
  min_reserve_bps: rule(null),
};
export const raw = JSON.stringify(policy),
  hash = sha256(raw);
export const dep: Deployment = {
  jurisdiction: "AA",
  rules: "AA.json",
  abi_version: 2,
  ledger: 10,
  ledger_hash: sha256("10"),
  network_epoch: sha256("8"),
  epoch_ledger: 8,
  policy_hash: hash,
  network_passphrase: Networks.TESTNET,
  token: "CTOKEN",
  asset: "UNIT",
  issuer: "GISSUER",
  contracts: { case_freeze: "CCASE", p2p_escrow: "CESC" },
};
export const config = () => ({
  deployments: [structuredClone(dep)],
  policies: new Map([[hash, { raw, rule: { ...policy, policy_hash: hash } }]]),
});
export function event(name: string, ledger: number, n: number): Ev {
  return {
    id: ledger + "-" + n,
    contract: "CCASE",
    network_epoch: dep.network_epoch,
    name,
    topics: ["1", "GA"],
    data: {
      authority: "Example",
      officer: "GO",
      balance: "49000000",
      amount: "1",
      reference_hash: sha256("ref"),
    },
    at: "2026-11-30T00:00:00.000Z",
    tx: sha256(name),
    ledger,
    xdr: { topics: [name], data: "fixture" },
  };
}
export class FixtureChain implements Chain {
  oldest = 8;
  latest = 13;
  rejected = false;
  badReset = false;
  failCursor = false;
  async network() {
    return Networks.TESTNET;
  }
  async health() {
    return { oldestLedger: this.oldest, latestLedger: this.latest };
  }
  async hash(n: number, previous = false) {
    return sha256(String(n - Number(previous)) + (this.badReset ? "reset" : ""));
  }
  async verify() {
    return {};
  }
  async abi() {
    return [];
  }
  async page(d: Deployment, from: number, cursor: string | null) {
    if (this.failCursor && cursor && !this.rejected) {
      this.rejected = true;
      throw new CursorRejected();
    }
    if (from === 10 && cursor !== "unfinished") {
      return { cursor: "unfinished", through: 9, events: [event("frozen", 10, 1)] };
    }
    if (from === 10) {
      return {
        cursor: "end-11",
        through: 11,
        events: [event("unfrozen", 10, 2), event("clawed_back", 11, 1)],
      };
    }
    return { cursor: "end-" + this.latest, through: this.latest, events: [] };
  }
}
