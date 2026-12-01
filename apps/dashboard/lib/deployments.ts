import { readFile } from "node:fs/promises";
import { createHash } from "node:crypto";
import { isDeepStrictEqual } from "node:util";
import path from "node:path";
import type { DeploymentChoice } from "./officer-types";
export type Manifest = {
  jurisdiction: string;
  network_passphrase: string;
  network_epoch: string;
  epoch_ledger: number;
  abi_version: number;
  policy_hash: string;
  rules: string;
  admin: string;
  token: string;
  contracts: {
    case_freeze: string;
    p2p_escrow: string | null;
    reserve_guard: string | null;
  };
  wasm_hashes: { case_freeze: string };
  deployment_txs: { case_freeze: string };
  constructors: {
    case_freeze: {
      admin: string;
      token: string;
      escrow: string | null;
      guard: string | null;
      policy_hash: string;
      policy: {
        freeze: string[] | null;
        unfreeze: string[] | null;
        clawback: string[] | null;
      };
    };
  };
};
const base = path.resolve(process.cwd(), "../..");
const manifestPath = () =>
  process.env.RULEBOOK_DEPLOYMENTS ??
  process.env.DEPLOYMENTS ??
  path.join(base, "deployments/testnet.json");
export function hash(bytes: Uint8Array) {
  return createHash("sha256").update(bytes).digest("hex");
}
export async function manifestRows(): Promise<Manifest[]> {
  const entries: Manifest[] = JSON.parse(
    await readFile(/*turbopackIgnore: true*/ manifestPath(), "utf8"),
  );
  return entries.filter(
    (d) =>
      d.abi_version === 2 &&
      d.network_passphrase === "Test SDF Network ; September 2015" &&
      d.contracts.case_freeze,
  );
}
export async function verifiedPolicy(d: Manifest) {
  const archived = path.join(
    /*turbopackIgnore: true*/ path.dirname(manifestPath()),
    "rules",
    d.policy_hash + ".json",
  );
  const bytes = await readFile(/*turbopackIgnore: true*/ archived).catch(() =>
    readFile(path.resolve(/*turbopackIgnore: true*/ base, d.rules)),
  );
  if (hash(bytes) !== d.policy_hash)
    throw new Error("Policy file digest mismatch.");
  const policy = JSON.parse(bytes.toString("utf8")),
    ctor = d.constructors.case_freeze,
    published = policy.case_authorities.value,
    expected = published === null
      ? {
          freeze: null,
          unfreeze: null,
          clawback: null,
          unfreeze_hold_authorities: null,
          clawback_requires_hold: null,
        }
      : published;
  if (
    policy.jurisdiction !== d.jurisdiction ||
    !isDeepStrictEqual(ctor.policy, expected) ||
    ctor.policy_hash !== d.policy_hash ||
    ctor.token !== d.token ||
    ctor.admin !== d.admin ||
    ctor.escrow !== d.contracts.p2p_escrow ||
    ctor.guard !== d.contracts.reserve_guard
  )
    throw new Error("Deployment constructor differs from the archived policy.");
  return ctor.policy;
}
export async function deployments(): Promise<DeploymentChoice[]> {
  try {
    const rows = await manifestRows();
    return await Promise.all(
      rows.map(async (d) => {
        const p = await verifiedPolicy(d);
        return {
          id: d.contracts.case_freeze,
          jurisdiction: d.jurisdiction,
          epoch: d.network_epoch,
          freeze: p.freeze ?? [],
          authorities: [
            ...new Set([
              ...(p.freeze ?? []),
              ...(p.unfreeze ?? []),
              ...(p.clawback ?? []),
            ]),
          ],
          policy: d.policy_hash,
        };
      }),
    );
  } catch {
    return [];
  }
}
