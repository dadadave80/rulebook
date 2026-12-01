// Mock attester for p2p_escrow. Testnet demo only: the identity checks are mocked as passed.
// Usage: stellar keys secret rb-attester | node src/attest.ts --rules rules/archive/<sha256>.json \
//   --contract C... --trade N --buyer G... --expiry N --expected <release_message hex> [--network-id <64 hex>]
import { readFileSync } from "node:fs";
import { archivedV1Policy, PolicyError } from "../../../scripts/v1-policy.mjs";
import { parseArgs } from "node:util";
import { Address, Keypair, Networks, hash, nativeToScVal, rpc, xdr } from "@stellar/stellar-sdk";

/** The bytes p2p_escrow::release verifies, matching the contract's `message()`. */
export function releaseMessage(contract: string, tradeId: bigint, buyer: string, expiry: bigint, networkId: Uint8Array): Buffer {
  return Buffer.from(
    xdr.ScVal.scvVec([
      nativeToScVal("RBREL1", { type: "symbol" }),
      nativeToScVal(networkId),
      new Address(contract).toScVal(),
      nativeToScVal(tradeId, { type: "u64" }),
      new Address(buyer).toScVal(),
      nativeToScVal(expiry, { type: "u64" }),
    ]).toXDR(),
  );
}

export function sign(secret: string, msg: Buffer): Buffer {
  return Buffer.from(Keypair.fromSecret(secret.trim()).sign(msg));
}

async function main() {
  const { values: a } = parseArgs({
    options: {
      rules: { type: "string" }, contract: { type: "string" }, trade: { type: "string" },
      buyer: { type: "string" }, expiry: { type: "string" }, expected: { type: "string" },
      "network-id": { type: "string" },
    },
  });
  const { policy: rules } = archivedV1Policy(a.rules!);
  const check = rules.p2p_identity_check;
  if (check.value === null) {
    console.error(`${rules.jurisdiction}: no identity check defined. ${check.note}`);
    process.exit(1);
  }
  const networkId = hash(Buffer.from(Networks.TESTNET));
  if (a["network-id"] !== undefined && a["network-id"].toLowerCase() !== Buffer.from(networkId).toString("hex")) {
    console.error("The mock signer requires the Stellar testnet network ID.");
    process.exit(1);
  }
  const msg = releaseMessage(a.contract!, BigInt(a.trade!), a.buyer!, BigInt(a.expiry!), networkId);
  if (msg.toString("hex") !== a.expected) {
    console.error("refusing to sign: message does not match the on-chain release_message");
    process.exit(1);
  }
  const server = new rpc.Server("https://soroban-testnet.stellar.org");
  if ((await server.getNetwork()).passphrase !== Networks.TESTNET) {
    console.error("The mock signer requires Stellar testnet.");
    process.exit(1);
  }
  const secret = readFileSync(0, "utf8");
  console.log(JSON.stringify({
    checks: (check.value as string[]).map((field) => ({ field, result: "match (mocked)" })),
    attestation: msg.toString("hex"),
    signature: sign(secret, msg).toString("hex"),
  }));
}

if (import.meta.main) {
  main().catch((error) => {
    console.error(error instanceof PolicyError ? error.message : "Mock signer refused. Check testnet access, arguments, archived policy and key on stdin.");
    process.exitCode = 1;
  });
}
