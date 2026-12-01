import assert from "node:assert/strict";
import { registerHooks } from "node:module";
import test from "node:test";

test("prepare returns controlled errors for opaque origins and unparseable input", async () => {
  // These requests end before any deployment or RPC call.
  const hooks = registerHooks({
    resolve(specifier, context, next) {
      if (specifier === "../../../lib/prepare")
        return { shortCircuit: true, url: "data:text/javascript,export class PreparationError extends Error {};export function prepare() { throw new Error('Unexpected call'); }" };
      return next(specifier, context);
    },
  });
  try {
    const { POST } = await import("../app/api/prepare/route.ts");
    const request = (body, origin) => new Request("https://dashboard.example/api/prepare", {
      method: "POST", headers: origin ? { origin } : {}, body,
    });
    const denied = await POST(request("{}", "null"));
    assert.equal(denied.status, 403);
    const marker = "synthetic-private";
    const invalid = await POST(request(marker));
    assert.equal(invalid.status, 422);
    assert.ok(!(await invalid.text()).includes(marker));
  } finally {
    hooks.deregister();
  }
});
