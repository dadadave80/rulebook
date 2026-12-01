import { Networks } from "@stellar/stellar-sdk";
import { manifestRows, verifiedPolicy } from "../../../lib/deployments";
import { Client } from "../../../lib/generated/case_freeze/client";

export async function GET(request: Request) {
  const params = new URL(request.url).searchParams;
  const contractId = params.get("contract");
  const method = params.get("method");
  const noStore = { headers: { "Cache-Control": "no-store" } };
  if (method !== "policy_hash" && method !== "get_case")
    return Response.json({ error: "Choose a supported contract query." }, { status: 400, ...noStore });
  const caseId = params.get("caseId") ?? "";
  if (
    method === "get_case" &&
    (!/^\d{1,20}$/.test(caseId) || BigInt(caseId) > 0xffffffffffffffffn)
  )
    return Response.json({ error: "Enter an unsigned 64-bit case number." }, { status: 400, ...noStore });

  try {
    const deployment = (await manifestRows()).find((d) => d.contracts.case_freeze === contractId);
    if (!deployment)
      return Response.json({ error: "Unknown testnet case contract." }, { status: 404, ...noStore });
    await verifiedPolicy(deployment);
    const client = new Client({
      contractId: deployment.contracts.case_freeze,
      networkPassphrase: Networks.TESTNET,
      rpcUrl: "https://soroban-testnet.stellar.org",
    });
    const [policy, record] = await Promise.all([
      client.policy_hash(),
      method === "get_case" ? client.get_case({ case_id: BigInt(caseId) }) : null,
    ]);
    const digest = Buffer.from(policy.result).toString("hex");
    if (digest !== deployment.policy_hash)
      return Response.json({ error: "The on-chain policy differs from this deployment." }, { status: 502, ...noStore });
    const ledger = (record ?? policy).simulation?.latestLedger;
    if (!ledger) throw new Error("Missing simulation ledger");
    const headers = { "Cache-Control": "no-store" };
    if (!record) return Response.json({ result: digest, ledger }, { headers });
    const item = record.result;
    const result = item
      ? { ...item, reference_hash: Buffer.from(item.reference_hash).toString("hex") }
      : null;
    return Response.json({ result, ledger }, { headers });
  } catch {
    return Response.json({ error: "The live testnet query could not be verified. Please retry." }, { status: 502, ...noStore });
  }
}
