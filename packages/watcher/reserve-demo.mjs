// Acceptance checks for the fresh, reserve-enabled public testnet deployment.
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { join } from "node:path";
import { setTimeout as delay } from "node:timers/promises";
import { Address, Contract, StrKey, rpc, scValToNative } from "@stellar/stellar-sdk";

async function horizon(path) {
  const response = await fetch(new URL(path, "https://horizon-testnet.stellar.org/"), { signal: AbortSignal.timeout(15000) });
  assert(response.ok, "Testnet Horizon HTTP " + response.status);
  return response.json();
}

export async function verifyOpening(asset, transactions, jurisdiction, locked) {
  const create = transactions["Create isolated accounts"];
  const setup = transactions["Enable issuer controls and two independent 2-of-3 accounts"];
  const handover = transactions[jurisdiction + " Hand SAC administration to case controls"];
  const lock = transactions[jurisdiction + " Lock zero-supply issuer"];
  const checkpoint = locked ? lock : transactions[jurisdiction + " Onboard escrow"];
  const deadline = Date.now() + 60_000;
  let ledger;
  do {
    ledger = (await horizon("")).history_latest_ledger;
    if (ledger >= checkpoint.ledger) break;
    assert(Date.now() < deadline, "Horizon did not reach the opening-supply checkpoint");
    await delay(1200);
  } while (true);
  const [accountHistory, assets] = await Promise.all([
    horizon("accounts/" + asset.issuer + "/transactions?order=asc&limit=200"),
    horizon("assets?asset_code=" + asset.code + "&asset_issuer=" + asset.issuer),
  ]);
  const history = accountHistory._embedded.records, records = assets._embedded.records;
  assert(history.length > 0 && history.length < 200, "Incomplete issuer history");
  assert.equal(history[0].hash, create.tx);
  const expected = [create, setup, handover, ...(locked ? [lock] : [])].map((r) => r.tx);
  const allowed = new Set([...expected, ...["Create eligible trustlines", "Deploy Stellar Asset Contract",
    "Onboard buyer", "Onboard seller", "Onboard escrow"].map((label) => transactions[jurisdiction + " " + label].tx)]);
  assert(history.every((r) => r.successful && allowed.has(r.hash)), "Unexpected issuer transaction");
  assert(expected.every((hash) => history.some((r) => r.hash === hash)), "Issuer history missing a required transaction");
  assert.equal(records.length, 1);
  const row = records[0];
  assert.equal(row.asset_issuer, asset.issuer);
  assert.equal(row.asset_code, asset.code);
  const balances = { authorized: row.balances.authorized, unauthorized: row.balances.unauthorized,
    maintain_liabilities: row.balances.authorized_to_maintain_liabilities,
    claimable: row.claimable_balances_amount, pools: row.liquidity_pools_amount, contracts: row.contracts_amount };
  assert(Object.values(balances).every((amount) => typeof amount === "string" && /^0(?:\.0+)?$/.test(amount)),
    "The opening supply must be zero across all balance categories");
  assert.equal(row.num_claimable_balances, 0);
  return { checkpoint_ledger: checkpoint.ledger, horizon_through_at_least: ledger,
    issuer_transactions: history.map((r) => r.hash), balances };
}

export function mintEvents(receipt, deployment, to, amount) {
  const events = receipt.events.contractEventsXdr.flat();
  const find = (contract, name) => events.find((e) => e.contractId && StrKey.encodeContract(e.contractId.value) === contract
    && scValToNative(e.body.v0.topics[0]) === name && scValToNative(e.body.v0.topics[1]) === to);
  const guard = find(deployment.contracts.reserve_guard, "minted");
  const sac = find(deployment.token, "mint");
  assert(guard && sac, "Missing guard or SAC mint event for recipient");
  const issued = scValToNative(guard.body.v0.data);
  assert.equal(issued.amount, amount);
  assert.equal(issued.issued_upper, amount);
  assert.equal(scValToNative(sac.body.v0.data), amount);
  return { recipient: to, guard_event_xdr: guard.toXDR("base64"), sac_event_xdr: sac.toXDR("base64") };
}

export function guardError(receipt, guard, code) {
  const event = (receipt.diagnosticEventsXdr ?? []).find(({ event }) => {
    if (!event.contractId || StrKey.encodeContract(event.contractId.value) !== guard) return false;
    return event.body.v0.topics.some((t) => t.type === "scvError" &&
      t.error.type === "sceContract" && t.error.contractCode === code);
  });
  assert(event, "Included receipt is missing the guard's contract error " + code);
  return { contract: guard, code, diagnostic_xdr: event.toXDR("base64") };
}

export async function exerciseReserves({ d, deploymentFile, root, custodian, pub, read, send, time, operation, simulate, tickNow }) {
  const config = d.constructors.reserve_guard;
  const ratio = BigInt(config.min_reserve_bps);
  const maxAge = BigInt(config.max_age_secs);
  const amount = 10_000_000n;
  const required = (units) => (ratio * units + 9999n) / 10000n;
  const covered = required(amount + 1n);
  const to = pub.buyer;
  const mint = (units) => operation("mint", { to, amount: units });
  const balance = () => read(new Contract(d.token).call("balance", new Address(to).toScVal()));
  const issued = () => read(operation("issued_upper", {}));
  const snapshot = async () => {
    const [supply, credited] = await Promise.all([issued(), balance()]);
    return { issued_upper: String(supply), holder_balance: String(credited) };
  };
  const unchanged = { issued_upper: String(amount), holder_balance: String(amount) };
  const results = {};
  const attest = async (label, reserves) => {
    const observedAt = BigInt(await time());
    const signed = JSON.parse(execFileSync(process.execPath, [
      join(root, "contracts/reserve_guard/mock-custodian.mjs"), "--manifest", deploymentFile,
      "--rules", join(root, d.rules), "--contract", d.contracts.reserve_guard, "--token", d.token,
      "--amount", String(reserves), "--observed-at", String(observedAt), "--reader", pub.relay,
    ], { input: custodian.secret(), encoding: "utf8", stdio: ["pipe", "pipe", "inherit"] }));
    assert.equal(signed.mock, true);
    await send(label, "relay", [operation("attest_reserves", { amount: reserves, observed_at: observedAt,
      signature: Buffer.from(signed.signature, "hex") })], { smart: true });
    assert.deepEqual(await read(operation("get_reserves", {})), { amount: reserves, observed_at: observedAt, epoch: 1 });
    return observedAt;
  };

  await attest("Fresh mock reserve report", covered);
  const success = await send("Covered mint", "minter", [mint(amount)], { smart: true });
  const credited = await snapshot();
  assert.deepEqual(credited, unchanged);
  results.covered = { tx: success.txHash, ledger: success.ledger, mint_amount: String(amount), reserves: String(covered),
    ...credited, ...mintEvents(success, d, to, amount) };

  async function refusal(name, code, update) {
    const op = mint(1n);
    let observed, simulatedLedger;
    // An ordinary prepared mint can lose eligibility before its ledger closes.
    const receipt = await send(name, "minter", [op], { smart: true, expected: "FAILED", beforeSubmit: async () => {
      observed = await update();
      const sim = await simulate(op);
      assert(rpc.Api.isSimulationError(sim) && new RegExp("Error\\(Contract, #" + code + "\\)").test(sim.error),
        "Expected " + name + " (contract error " + code + "), received " + (sim.error ?? "success"));
      simulatedLedger = sim.latestLedger;
    } });
    const report = await read(operation("get_reserves", {}));
    const age = BigInt(receipt.createdAt) - observed;
    assert.equal(report.observed_at, observed);
    assert(age >= 0n);
    if (code === 7) assert(age <= maxAge && report.amount < required(amount + 1n));
    if (code === 6) assert(age > maxAge && report.amount >= required(amount + 1n));
    const state = await snapshot();
    assert.deepEqual(state, unchanged);
    const diagnostic = guardError(receipt, d.contracts.reserve_guard, code);
    const failure = receipt.resultXdr.result.results[0].tr.invokeHostFunctionResult.type;
    assert.equal(failure, "invokeHostFunctionTrapped");
    results[name] = { tx: receipt.txHash, ledger: receipt.ledger, closed_at: receipt.createdAt,
      mint_amount: "1", post_mint_if_allowed: String(amount + 1n), required_reserves: String(covered),
      observed_at: String(observed), age_secs: String(age), reserves: String(report.amount), max_age_secs: String(maxAge),
      inclusion_result: failure, result_xdr: receipt.resultXdr.toXDR("base64"), inclusion_diagnostic: diagnostic, simulated_contract_error: code, simulation_ledger: simulatedLedger, ...state };
  }
  await refusal("InsufficientReserves", 7, () => attest("Mock report one base unit below the next mint floor", covered - 1n));
  const renewed = await attest("Renew covered mock report", covered);
  await refusal("StaleReport", 6, async () => {
    const deadline = Date.now() + (Number(maxAge) + 30) * 1000;
    while (BigInt(await time()) <= renewed + maxAge) {
      assert(Date.now() < deadline, "Testnet ledger clock did not reach expiry");
      await delay(1500);
    }
    return renewed;
  });
  const feed = await tickNow();
  assert(feed.watcher.complete && feed.watcher.gaps.length === 0 && !feed.watcher.last_error, JSON.stringify(feed.watcher));
  assert.equal(feed.events.filter((e) => e.contract === d.contracts.reserve_guard && e.name === "minted").length, 1);
  const row = feed.reserves.find((r) => r.contract === d.contracts.reserve_guard);
  assert(row && row.status === "stale" && row.issued_upper === String(amount));
  return results;
}
