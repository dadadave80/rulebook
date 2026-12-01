import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { archivedV1Policy } from "../../../scripts/v1-policy.mjs";
import { Keypair } from "@stellar/stellar-sdk";
import { releaseMessage, sign } from "./attest.ts";

// Same fixture and vector as contracts/p2p_escrow/src/test.rs.
const ESCROW_C = "CDS6LZPF4XS6LZPF4XS6LZPF4XS6LZPF4XS6LZPF4XS6LZPF4XS6KCXD";
const BUYER_C = "CCYLBMFQWCYLBMFQWCYLBMFQWCYLBMFQWCYLBMFQWCYLBMFQWCYLA6LP";
const MSG_HEX =
  "0000001000000001000000060000000f00000006524252454c3100000000000d000000200000000000000000000000000000000000000000000000000000000000000000000000120000000" +
  "1e5e5e5e5e5e5e5e5e5e5e5e5e5e5e5e5e5e5e5e5e5e5e5e5e5e5e5e5e5e5e5e50000000500000000000000010000001200000001b0b0b0b0b0b0b0b0b0b0b0b0b0b0b0b0b0b0b0b0b0b0b0b0b0b0b0b0b0b0b0b000000005000000006553f100";
const SIG_HEX =
  "b5c1db714519fdbd33809517d467e75fd741290b85fb3c9dd2deb46a43bf873a0f7f70cd6d9bb7b3681f2d626982ebd322ab07b9a791760400d1feeb46d4b600";

test("release message matches the contract's bytes", () => {
  const msg = releaseMessage(ESCROW_C, 1n, BUYER_C, 1_700_000_000n, new Uint8Array(32));
  assert.equal(msg.toString("hex"), MSG_HEX);
});

test("signature matches the contract test vector", () => {
  const secret = Keypair.fromRawEd25519Seed(Buffer.alloc(32, 7)).secret();
  assert.equal(sign(secret, Buffer.from(MSG_HEX, "hex")).toString("hex"), SIG_HEX);
});

test("build-week entry points accept only unversioned archive bytes", () => {
  const archive = new URL("../../../rules/archive/", import.meta.url);
  for (const file of readdirSync(archive).filter((file) => file.endsWith(".json"))) {
    const path = new URL(file, archive);
    const policy = JSON.parse(readFileSync(path, "utf8"));
    if ("schema_version" in policy) {
      assert.throws(() => archivedV1Policy(path), /requires an archived build-week policy/);
    } else {
      assert.deepEqual(archivedV1Policy(path), { policy, archivePath: "rules/archive/" + file });
    }
  }
});
