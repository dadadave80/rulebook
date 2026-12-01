// Shared by the build-week shell tools and the RBREL1 mock signer.
import { createHash } from "node:crypto";
import { existsSync, readFileSync } from "node:fs";
import { pathToFileURL } from "node:url";

export class PolicyError extends Error {}

export function demoAuthorities(lists) {
  const freeze = lists?.freeze ?? [], clawback = lists?.clawback ?? [];
  const both = freeze.find((authority) => clawback.includes(authority));
  const freezeOnly = freeze.find((authority) => !clawback.includes(authority));
  if (!both || !freezeOnly) throw new PolicyError("The selected policy does not support both build-week demo scenarios.");
  return { both, freezeOnly };
}

export function archivedV1Policy(path) {
  const bytes = readFileSync(path);
  const policy = JSON.parse(bytes.toString("utf8"));
  if ("schema_version" in policy) {
    throw new PolicyError("This v1 tool requires an archived build-week policy. Use v2 tooling for a versioned policy.");
  }
  const digest = createHash("sha256").update(bytes).digest("hex");
  const archivePath = `rules/archive/${digest}.json`;
  const archive = new URL("../" + archivePath, import.meta.url);
  if (!existsSync(archive) || !readFileSync(archive).equals(bytes)) {
    throw new PolicyError("Unrecognised build-week policy. Supply an exact copy from rules/archive/.");
  }
  return { policy, archivePath };
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  try {
    const { archivePath, policy } = archivedV1Policy(process.argv[2]);
    if (process.argv[3] === "--demo-authorities") {
      console.log(JSON.stringify(demoAuthorities(policy.case_authorities.value)));
    } else {
      console.log(archivePath);
    }
  } catch (error) {
    console.error(error instanceof PolicyError ? error.message : "Cannot read the selected build-week policy.");
    process.exitCode = 1;
  }
}
