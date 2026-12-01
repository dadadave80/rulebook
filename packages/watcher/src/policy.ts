import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { basename } from "node:path";
import Ajv2020 from "ajv/dist/2020.js";
import addFormats from "ajv-formats";
import type { RuleSet, Rule } from "./notice.ts";

const ajv = new Ajv2020({ strict: false });
addFormats(ajv);
const validate = ajv.compile(
  JSON.parse(readFileSync(new URL("../../../docs/rule-set.schema.json", import.meta.url), "utf8")),
);
export const sha256 = (bytes: string | Uint8Array) => createHash("sha256").update(bytes).digest("hex");
export class WatchError extends Error {}
export function requireFact(value: unknown, reason: string): asserts value {
  if (!value) throw new WatchError(reason);
}
export type Policy = { raw: string; rule: RuleSet };

export function policyFile(path: string): Policy {
  return policyBytes(readFileSync(path), path);
}

export function policyBytes(bytes: Uint8Array, filename: string): Policy {
  const raw = new TextDecoder("utf-8", { fatal: true, ignoreBOM: true }).decode(bytes);
  const rule: RuleSet = JSON.parse(raw);
  const hash = sha256(bytes);
  requireFact(validate(rule), "invalid policy schema");
  const name = basename(filename, ".json");
  requireFact(name.toUpperCase() === rule.jurisdiction || name === hash, "policy filename mismatch");
  for (const value of Object.values(rule)) {
    if (!value || typeof value !== "object" || !("value" in value)) continue;
    const r = value as Rule;
    requireFact(Object.hasOwn(rule.sources, r.source), "unknown policy source");
    for (const [path, c] of Object.entries(r.citations ?? {})) {
      requireFact(Object.hasOwn(rule.sources, c.source), "unknown citation source");
      let point = r.value;
      for (const encoded of path.slice(1).split("/")) {
        const key = encoded.replace(/~1/g, "/").replace(/~0/g, "~");
        requireFact(
          point && typeof point === "object" && Object.hasOwn(point, key),
          "invalid citation pointer",
        );
        point = (point as Record<string, unknown>)[key];
      }
    }
  }
  return { raw, rule: { ...rule, policy_hash: hash } };
}
