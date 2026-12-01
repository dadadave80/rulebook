import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { registerHooks } from "node:module";
import test from "node:test";

test("public contract queries validate inputs and report verified simulation results", async () => {
  const manifest = JSON.parse(readFileSync(new URL("../../../deployments/testnet.json", import.meta.url)));
  const deployment = manifest.find((entry) => entry.abi_version === 2);
  const client = `export class Client {
    async policy_hash() { return { result: Buffer.from("${deployment.policy_hash}", "hex"), simulation: {latestLedger: 99} }; }
    async get_case({case_id}) { return { result: case_id === 1n ? { open: true, reference_hash: Uint8Array.of(42) } : null, simulation: {latestLedger: 100} }; }
  }`;
  const hooks = registerHooks({
    resolve(specifier, context, next) {
      if (specifier === "../../../lib/deployments")
        return next(new URL("../lib/deployments.ts", import.meta.url).href, context);
      if (specifier === "../../../lib/generated/case_freeze/client")
        return { shortCircuit: true, url: "data:text/javascript," + encodeURIComponent(client) };
      return next(specifier, context);
    },
  });
  try {
    const { GET } = await import("../app/api/contract/route.ts");
    const call = (method, caseId = "", contract = deployment.contracts.case_freeze) =>
      GET(new Request("https://dashboard.example/api/contract?" + new URLSearchParams({ method, caseId, contract })));
    assert.equal((await call("close_case")).status, 400);
    assert.equal((await call("get_case", "18446744073709551616")).status, 400);
    assert.equal((await call("policy_hash", "", "unlisted")).status, 404);
    assert.deepEqual(await (await call("policy_hash")).json(), { result: deployment.policy_hash, ledger: 99 });
    assert.deepEqual(await (await call("get_case", "1")).json(), { result: { open: true, reference_hash: "2a" }, ledger: 100 });
    assert.deepEqual(await (await call("get_case", "0")).json(), { result: null, ledger: 100 });
    const other = manifest.find((entry) => entry.abi_version === 2 && entry.policy_hash !== deployment.policy_hash);
    assert.equal((await call("get_case", "1", other.contracts.case_freeze)).status, 502);
  } finally {
    hooks.deregister();
  }
});
