// Chain access shared by the browser and the server: contract reads, the write pipeline and
// classic trustline transactions. Holds no keys; callers pass a signer.
import {
  Asset,
  BASE_FEE,
  Networks,
  Operation,
  TransactionBuilder,
  contract,
  rpc,
} from "@stellar/stellar-sdk";

export const RPC_URL = "https://soroban-testnet.stellar.org";
export const PASSPHRASE = Networks.TESTNET;
export const server = new rpc.Server(RPC_URL);

export type Sign = contract.SignTransaction;
export type Stage = "simulating" | "signing" | "submitting" | "confirming";
export type Receipt = { hash: string; ledger: number; result?: unknown };

// A failed call, already in words an officer can act on.
export class ChainError extends Error {
  code?: number;
  hash?: string;
  constructor(message: string, code?: number, hash?: string) {
    super(message);
    this.code = code;
    this.hash = hash;
  }
}

const CASE_FREEZE: Record<number, string> = {
  1: "This wallet isn't an officer on case_freeze.",
  2: "A case with this ID already exists.",
  3: "No case with this ID exists.",
  4: "This case is closed.",
  5: "The case's authority doesn't permit this action under the rule set.",
  6: "Enter an amount above zero.",
  7: "The admin can't also be an officer.",
  8: "List between 1 and 20 accounts.",
  9: "This account is frozen by a case. Release its holds instead.",
  10: "This account has no hold under this case.",
  11: "Release every hold under this case before closing it.",
  12: "The escrow contract can't be frozen or clawed back; seize its trades instead.",
  13: "That isn't this deployment's escrow contract.",
  14: "The escrow is already registered.",
  15: "The token contract didn't answer the authorization lookup.",
};
const ESCROW: Record<number, string> = {
  1: "Enter an amount above zero.",
  2: "Pick an expiry in the future, at most 7 days out.",
  3: "No trade with this ID exists.",
  4: "This trade is already settled.",
  5: "This trade has expired. Refund it instead.",
  6: "This trade hasn't expired yet.",
  7: "The attestation doesn't match this trade.",
  8: "The seller is frozen, so the trade can't be released.",
};
// Errors raised by the Stellar asset contract itself.
const TOKEN: Record<number, string> = {
  10: "The balance is too low for this amount.",
  11: "This account isn't authorized to hold the token.",
  13: "This account has no trustline for the token.",
};

export function explain(e: unknown, table: Record<number, string> = {}): ChainError {
  if (e instanceof ChainError) return e;
  const text = e instanceof Error ? e.message : String(e);
  const m = /Error\(Contract, #(\d+)\)/.exec(text);
  if (m) {
    const code = Number(m[1]);
    return new ChainError(table[code] ?? TOKEN[code] ?? `The contract refused the call (error ${code}).`, code);
  }
  if (/declined|rejected|denied/i.test(text)) return new ChainError("You declined the request in your wallet.");
  if (/Account not found|getAccount/i.test(text)) return new ChainError("This account doesn't exist on testnet yet. Fund it with Friendbot first.");
  if (/txBadSeq/i.test(text)) return new ChainError("The account sequence moved on. Try again.");
  if (/insufficient|txInsufficientBalance|txInsufficientFee/i.test(text)) return new ChainError("Not enough XLM to pay the fee. Fund the account with Friendbot.");
  return new ChainError(text.split("\n")[0].slice(0, 240));
}
export const errorsFor = (kind: "case_freeze" | "p2p_escrow" | "token") =>
  kind === "case_freeze" ? CASE_FREEZE : kind === "p2p_escrow" ? ESCROW : TOKEN;

// One spec fetch per contract; clients for different signers share it.
const specs = new Map<string, Promise<contract.Spec>>();
function spec(contractId: string) {
  let s = specs.get(contractId);
  if (!s) {
    s = contract.Client.from({ contractId, rpcUrl: RPC_URL, networkPassphrase: PASSPHRASE }).then((c) => c.spec);
    s.catch(() => specs.delete(contractId));
    specs.set(contractId, s);
  }
  return s;
}

type Method = (args?: Record<string, unknown>) => Promise<contract.AssembledTransaction<unknown>>;
// Contract functions returning Result<T, Error> come back wrapped; unwrap throws the Err.
const unwrap = (x: unknown) =>
  x && typeof x === "object" && typeof (x as { unwrap?: unknown }).unwrap === "function" ? (x as { unwrap: () => unknown }).unwrap() : x;
async function assemble(contractId: string, method: string, args: Record<string, unknown>, publicKey?: string) {
  const c = new contract.Client(await spec(contractId), { contractId, rpcUrl: RPC_URL, networkPassphrase: PASSPHRASE, publicKey });
  const call = (c as unknown as Record<string, Method>)[method];
  const tx = await call(args);
  if (tx.simulation && rpc.Api.isSimulationError(tx.simulation)) throw new Error(tx.simulation.error);
  return tx;
}

export async function read<T>(contractId: string, method: string, args: Record<string, unknown> = {}, table?: Record<number, string>): Promise<T> {
  try {
    return unwrap((await assemble(contractId, method, args)).result) as T;
  } catch (e) {
    throw explain(e, table);
  }
}

// The simulated, assembled transaction, for sources that need more than one signature.
export async function prepared(contractId: string, method: string, args: Record<string, unknown>, source: string, table?: Record<number, string>) {
  try {
    return (await assemble(contractId, method, args, source)).built!.toXDR();
  } catch (e) {
    throw explain(e, table);
  }
}

// Builds and simulates, asks the signer, submits and waits for the ledger.
export async function invoke(
  contractId: string,
  method: string,
  args: Record<string, unknown>,
  source: string,
  sign: Sign,
  table: Record<number, string>,
  onStage: (s: Stage, hash?: string) => void = () => {},
): Promise<Receipt> {
  let xdr: string;
  let result: unknown;
  try {
    onStage("simulating");
    const tx = await assemble(contractId, method, args, source);
    result = unwrap(tx.result);
    onStage("signing");
    await tx.sign({ signTransaction: sign });
    xdr = tx.signed!.toXDR();
  } catch (e) {
    throw explain(e, table);
  }
  return { ...(await submit(xdr, onStage, table)), result };
}

export async function submit(xdr: string, onStage: (s: Stage, hash?: string) => void = () => {}, table: Record<number, string> = {}): Promise<Receipt> {
  onStage("submitting");
  const sent = await server.sendTransaction(TransactionBuilder.fromXDR(xdr, PASSPHRASE));
  if (sent.status === "ERROR") throw explain(new Error(`Submission refused: ${sent.errorResult?.result.type ?? "unknown"}`), table);
  onStage("confirming", sent.hash);
  for (let i = 0; i < 40; i++) {
    const got = await server.getTransaction(sent.hash);
    if (got.status === rpc.Api.GetTransactionStatus.SUCCESS) return { hash: sent.hash, ledger: got.ledger };
    if (got.status === rpc.Api.GetTransactionStatus.FAILED) {
      throw new ChainError("The transaction failed on chain.", undefined, sent.hash);
    }
    await new Promise((r) => setTimeout(r, 1000));
  }
  throw new ChainError("The network hasn't confirmed the transaction yet. Check it on the explorer.", undefined, sent.hash);
}

// A classic changeTrust, for holders who need a trustline before they can be authorized.
export async function trustlineXdr(address: string, asset: string) {
  const [code, issuer] = asset.split(":");
  try {
    const account = await server.getAccount(address);
    return new TransactionBuilder(account, { fee: BASE_FEE, networkPassphrase: PASSPHRASE })
      .addOperation(Operation.changeTrust({ asset: new Asset(code, issuer) }))
      .setTimeout(180)
      .build()
      .toXDR();
  } catch (e) {
    throw explain(e);
  }
}

export const authority = (tag: string) => ({ tag, values: undefined });

export async function sha256(text: string) {
  return new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text)));
}

// Browser-safe byte helpers; the SDK takes and returns Uint8Array.
export const toHex = (b: Uint8Array) => Array.from(b, (x) => x.toString(16).padStart(2, "0")).join("");
export const fromHex = (h: string) => Uint8Array.from(h.match(/../g) ?? [], (x) => parseInt(x, 16));

// "12.5" → 125000000n; null when it isn't a positive amount with at most 7 decimals.
export function toStroops(s: string): bigint | null {
  const m = /^(\d+)(?:\.(\d{1,7}))?$/.exec(s.trim());
  if (!m) return null;
  const v = BigInt(m[1]) * BigInt(10_000_000) + BigInt((m[2] ?? "").padEnd(7, "0"));
  return v > BigInt(0) ? v : null;
}

export async function accountExists(address: string) {
  try {
    await server.getAccount(address);
    return true;
  } catch {
    return false;
  }
}
