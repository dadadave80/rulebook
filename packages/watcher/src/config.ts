import { existsSync, readdirSync, readFileSync } from "node:fs";
import { basename, isAbsolute, join } from "node:path";
import { fileURLToPath } from "node:url";
import { isDeepStrictEqual } from "node:util";
import { Networks, StrKey } from "@stellar/stellar-sdk";
import type { Deployment } from "./project.ts";
import { policyFile, requireFact, sha256 } from "./policy.ts";
import type { Policy } from "./policy.ts";
export { policyBytes, policyFile, requireFact, sha256, WatchError } from "./policy.ts";

export const ROOT = fileURLToPath(new URL("../../../", import.meta.url));
const digest = (v: unknown) => typeof v === "string" && /^[a-f0-9]{64}$/.test(v);
export type Config = { deployments: Deployment[]; policies: Map<string, Policy> };

export function loadConfig(manifest: string, root = ROOT, rulesDir = join(root, "rules"), local = false): Config {
  const deployments: Deployment[] = JSON.parse(readFileSync(manifest, "utf8"));
  requireFact(Array.isArray(deployments), "invalid deployment list");
  const policies = new Map<string, Policy>();
  // The two unversioned documents recorded at build week. Every later publication must declare v2.
  const buildWeek = new Set([
    "3ab06defef7ae811a237787e9ae547210cd506257e773b7f9cc09c7384db4ca6",
    "f4f150b34db29c9ae6d17a743245da20e89ff648243acb4ed7b1577322401210",
  ]);
  const add = (file: string) => {
    const policy = policyFile(file);
    requireFact(
      policy.rule.schema_version === 2 || buildWeek.has(policy.rule.policy_hash!),
      "unrecognized unversioned rule",
    );
    policies.set(policy.rule.policy_hash!, policy);
    return policy;
  };
  for (const file of readdirSync(rulesDir).filter((f) => f.endsWith(".json"))) add(join(rulesDir, file));
  for (const d of deployments) {
    requireFact(
      Number.isSafeInteger(d.ledger) && d.ledger > 0 && d.contracts && d.contracts.case_freeze,
      "invalid deployment",
    );
    requireFact(
      Object.entries(d.contracts).every(
        ([role, id]) =>
          ["case_freeze", "p2p_escrow", "reserve_guard"].includes(role) &&
          (id === null || StrKey.isValidContract(id)),
      ),
      "invalid application contract",
    );
    const version = d.abi_version ?? 1;
    requireFact(version === 1 || version === 2, "unsupported deployment ABI");
    let path = isAbsolute(d.rules) ? d.rules : join(root, d.rules);
    if (!existsSync(path) && d.rules.startsWith("rules/")) {
      path = join(rulesDir, d.rules.slice(6));
      if (!existsSync(path) && !d.rules.slice(6).includes("/")) {
        const name = readdirSync(rulesDir).find((f) => f.toLowerCase() === basename(path).toLowerCase());
        if (name) path = join(rulesDir, name);
      }
    }
    // Published files can move on. The manifest names the immutable digest for this deployment.
    if (
      version === 2 &&
      digest(d.policy_hash) &&
      (!existsSync(path) || sha256(readFileSync(path)) !== d.policy_hash)
    ) {
      path = join(rulesDir, "archive", d.policy_hash! + ".json");
      requireFact(existsSync(path), "pinned policy archive unavailable");
    }
    let p = add(path).rule;
    if (version === 1 && p.schema_version === 2) {
      // A v1 manifest has no digest. Resolve its recorded rule from the immutable v1 archive.
      const archive = join(rulesDir, "archive");
      const matches = readdirSync(archive)
        .filter((f) => f.endsWith(".json"))
        .map((f) => policyFile(join(archive, f)))
        .filter(
          (p) =>
            !p.rule.schema_version &&
            buildWeek.has(p.rule.policy_hash!) &&
            p.rule.jurisdiction === d.jurisdiction,
        );
      requireFact(matches.length === 1, "missing or ambiguous archived v1 policy");
      p = matches[0].rule;
      policies.set(p.policy_hash!, matches[0]);
    }
    requireFact(
      (p.schema_version ?? 1) === version && p.jurisdiction === d.jurisdiction,
      "policy deployment mismatch",
    );
    if (version === 2) {
      requireFact(
        p.policy_hash === d.policy_hash &&
          digest(d.network_epoch) &&
          digest(d.ledger_hash) &&
          d.network_passphrase === (local ? Networks.STANDALONE : Networks.TESTNET) &&
          Number.isSafeInteger(d.epoch_ledger) &&
          d.epoch_ledger! <= d.ledger,
        "deployment anchor mismatch",
      );
      const governor = d.admin ?? d.constructors?.case_freeze?.admin;
      requireFact(
        typeof governor === "string" && StrKey.isValidEd25519PublicKey(governor),
        "invalid governor account",
      );
      for (const [role, id] of Object.entries(d.contracts)) {
        if (!id) continue;
        const args = d.constructors?.[role];
        requireFact(args?.admin === governor, "constructor governor mismatch");
        requireFact(
          digest(d.wasm_hashes?.[role]) &&
            digest(d.deployment_txs?.[role]) &&
            args?.policy_hash === p.policy_hash &&
            args.token === d.token,
          "invalid public constructor",
        );
        if (role === "case_freeze") {
          const emptyPolicy = {
            freeze: null,
            unfreeze: null,
            clawback: null,
            unfreeze_hold_authorities: null,
            clawback_requires_hold: null,
          };
          requireFact(
            isDeepStrictEqual(args.policy, p.case_authorities.value ?? emptyPolicy) &&
              args.escrow === (d.contracts.p2p_escrow ?? null) &&
              args.guard === (d.contracts.reserve_guard ?? null),
            "case constructor policy mismatch",
          );
        } else if (role === "p2p_escrow") {
          requireFact(
            args.identity_enabled === (p.p2p_identity_check.value !== null),
            "escrow constructor policy mismatch",
          );
        } else {
          requireFact(
            args.min_reserve_bps === p.min_reserve_bps.value && args.case_freeze === d.contracts.case_freeze,
            "guard constructor policy mismatch",
          );
        }
      }
    }
    d.policy_hash = p.policy_hash;
  }
  return { deployments, policies };
}
