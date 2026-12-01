// Testnet demo access. Stands in for the issuer's admin and onboarding desk so a visitor's own
// wallet can run every flow: officer role, Friendbot XLM, onboarding and test RBK.
// Keys come from .env.local and never leave the server.
import { Keypair, StrKey, TransactionBuilder, contract } from "@stellar/stellar-sdk";
import { getDeployments } from "@/lib/feed";
import { ChainError, PASSPHRASE, errorsFor, explain, invoke, prepared, read, submit } from "@/lib/stellar";

const GRANT = BigInt(200_000_000); // 20 RBK; the faucet is finite, since the issuer can no longer mint

function key(name: string) {
  const secret = process.env[name];
  if (!secret) throw new ChainError(`Demo access isn't configured on this server (${name} is missing).`);
  return Keypair.fromSecret(secret);
}

async function tokenState(token: string, account: string) {
  try {
    const authorized = await read<boolean>(token, "authorized", { id: account });
    const balance = await read<bigint>(token, "balance", { id: account });
    return { trustline: true, authorized, balance };
  } catch (e) {
    if (e instanceof ChainError && e.code === 13) return { trustline: false, authorized: false, balance: BigInt(0) };
    throw e;
  }
}

export async function POST(request: Request) {
  const { action, address } = (await request.json().catch(() => ({}))) as { action?: string; address?: string };
  if (!address || !StrKey.isValidEd25519PublicKey(address)) {
    return Response.json({ error: "Connect a Stellar account (G…) first." }, { status: 400 });
  }
  const [dep] = await getDeployments();
  if (!dep) return Response.json({ error: "No testnet deployment is configured." }, { status: 500 });
  const cf = dep.contracts.case_freeze;

  try {
    if (action === "friendbot") {
      const res = await fetch(`https://friendbot.stellar.org/?addr=${address}`);
      if (!res.ok && res.status !== 400) throw new ChainError("Friendbot didn't answer. Try again in a minute.");
      return Response.json({ ok: true, already: res.status === 400 });
    }

    if (action === "officer") {
      if (await read<boolean>(cf, "is_officer", { officer: address })) return Response.json({ ok: true, already: true });
      const admin = key("RULEBOOK_ADMIN_SECRET");
      const cosigner = key("RULEBOOK_ADMIN_COSIGNER_SECRET");
      const tx = TransactionBuilder.fromXDR(
        await prepared(cf, "set_officer", { officer: address, enabled: true }, admin.publicKey(), errorsFor("case_freeze")),
        PASSPHRASE,
      );
      tx.sign(admin, cosigner); // the admin account is 2-of-3
      const receipt = await submit(tx.toXDR());
      return Response.json({ ok: true, hash: receipt.hash, ledger: receipt.ledger });
    }

    if (action === "rbk") {
      const state = await tokenState(dep.token, address);
      if (!state.trustline) return Response.json({ error: "Add the RBK trustline first." }, { status: 409 });
      const steps: { label: string; hash: string }[] = [];
      if (!state.authorized) {
        if ((await read<bigint | undefined>(cf, "frozen_by", { account: address })) != null) {
          return Response.json({ error: errorsFor("case_freeze")[9] }, { status: 409 });
        }
        const officer = key("RULEBOOK_OFFICER_SECRET");
        const r = await invoke(cf, "authorize", { officer: officer.publicKey(), account: address }, officer.publicKey(),
          contract.basicNodeSigner(officer, PASSPHRASE).signTransaction, errorsFor("case_freeze"));
        steps.push({ label: "Authorized by the demo officer", hash: r.hash });
      }
      if (state.balance < GRANT) {
        const faucet = key("RULEBOOK_FAUCET_SECRET");
        const r = await invoke(dep.token, "transfer", { from: faucet.publicKey(), to: address, amount: GRANT - state.balance },
          faucet.publicKey(), contract.basicNodeSigner(faucet, PASSPHRASE).signTransaction, errorsFor("token"));
        steps.push({ label: "Test RBK sent", hash: r.hash });
      }
      return Response.json({ ok: true, steps });
    }

    return Response.json({ error: "Unknown action." }, { status: 400 });
  } catch (e) {
    const err = explain(e);
    return Response.json({ error: err.message, hash: err.hash }, { status: 502 });
  }
}
