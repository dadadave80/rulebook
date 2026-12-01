// Demo attester for p2p_escrow releases. Testnet only: the rule set's identity checks are mocked
// as passed. It signs only the exact bytes the contract's release_message returns for an open trade.
import { Address, Keypair, hash, nativeToScVal, xdr } from "@stellar/stellar-sdk";
import { getDeployments, getFeed } from "@/lib/feed";
import { ChainError, PASSPHRASE, errorsFor, explain, read } from "@/lib/stellar";

type Trade = { seller: string; buyer: string; amount: bigint; expiry: bigint; status: { tag: string } };

// Mirrors p2p_escrow's message(): purpose tag, network, contract, trade ID, buyer and expiry.
function releaseMessage(contractId: string, tradeId: bigint, buyer: string, expiry: bigint) {
  return Buffer.from(xdr.ScVal.scvVec([
    nativeToScVal("RBREL1", { type: "symbol" }),
    nativeToScVal(hash(Buffer.from(PASSPHRASE))),
    new Address(contractId).toScVal(),
    nativeToScVal(tradeId, { type: "u64" }),
    new Address(buyer).toScVal(),
    nativeToScVal(expiry, { type: "u64" }),
  ]).toXDR());
}

export async function POST(request: Request) {
  const { tradeId } = (await request.json().catch(() => ({}))) as { tradeId?: string };
  if (!tradeId || !/^\d+$/.test(tradeId)) return Response.json({ error: "Name a trade." }, { status: 400 });
  const [dep] = await getDeployments();
  const escrow = dep?.contracts.p2p_escrow;
  const secret = process.env.RULEBOOK_ATTESTER_SECRET;
  if (!escrow || !secret) return Response.json({ error: "The demo attester isn't configured on this server." }, { status: 500 });

  try {
    const id = BigInt(tradeId);
    const table = errorsFor("p2p_escrow");
    const trade = await read<Trade | undefined>(escrow, "get_trade", { trade_id: id }, table);
    if (!trade) throw new ChainError(table[3]);
    if (trade.status.tag !== "Open") throw new ChainError(table[4]);
    const onChain = Buffer.from(await read<Buffer>(escrow, "release_message", { trade_id: id }, table));
    const expected = releaseMessage(escrow, id, trade.buyer, trade.expiry);
    if (!onChain.equals(expected)) throw new ChainError("The on-chain release message doesn't match this trade. Not signing.");

    const rules = (await getFeed()).rule_sets.find((r) => r.jurisdiction === dep.jurisdiction);
    const fields = rules?.entries.p2p_identity_check?.value;
    if (!Array.isArray(fields)) throw new ChainError(`${dep.jurisdiction} has no identity check defined, so releases can't be attested.`);

    return Response.json({
      checks: (fields as string[]).map((field) => ({ field, result: "match (mocked)" })),
      attestation: expected.toString("hex"),
      signature: Buffer.from(Keypair.fromSecret(secret).sign(expected)).toString("hex"),
    });
  } catch (e) {
    return Response.json({ error: explain(e).message }, { status: 502 });
  }
}
