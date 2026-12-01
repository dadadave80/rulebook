import { existsSync, readFileSync, readdirSync } from "node:fs";
import type { RuleSet } from "../src/notice.ts";

const archive = new URL("../../../rules/archive/", import.meta.url);
const directory = existsSync(archive) ? archive : new URL("../../../rules/", import.meta.url);
export const legacyRules: RuleSet[] = readdirSync(directory)
  .filter((f) => f.endsWith(".json"))
  .map((f) => JSON.parse(readFileSync(new URL(f, directory), "utf8")))
  .filter((r) => !r.schema_version);
