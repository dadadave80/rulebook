// Shared by the build-week shell tools and the RBREL1 mock signer.
import { createHash } from "node:crypto";
import { existsSync, readFileSync } from "node:fs";
import { pathToFileURL } from "node:url";

export function archivedV1Policy(path) {
  const bytes = readFileSync(path);
  const policy = JSON.parse(bytes.toString("utf8"));
  if ("schema_version" in policy) {
    throw new Error("This v1 tool requires an archived build-week policy. Use v2 tooling for a versioned policy.");
  }
  const digest = createHash("sha256").update(bytes).digest("hex");
  const archivePath = `rules/archive/${digest}.json`;
  const archive = new URL("../" + archivePath, import.meta.url);
  if (!existsSync(archive) || !readFileSync(archive).equals(bytes)) {
    throw new Error("Unrecognised build-week policy. Supply an exact copy from rules/archive/.");
  }
  return { policy, archivePath };
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  try {
    console.log(archivedV1Policy(process.argv[2]).archivePath);
  } catch (error) {
    console.error(error.message);
    process.exitCode = 1;
  }
}
