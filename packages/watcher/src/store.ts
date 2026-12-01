import { isDeepStrictEqual } from "node:util";
import { DatabaseSync } from "node:sqlite";
import {
  closeSync,
  fchmodSync,
  existsSync,
  fsyncSync,
  mkdirSync,
  openSync,
  readFileSync,
  renameSync,
  writeFileSync,
} from "node:fs";
import { dirname } from "node:path";
import type { Config } from "./config.ts";
import { requireFact, sha256 } from "./config.ts";
import { eventKey, project } from "./project.ts";
import type { Deployment, Ev } from "./project.ts";
import type { Notice, RuleSet, Submission } from "./notice.ts";
import { stage } from "./notice.ts";

export type Gap = { from_ledger: number; to_ledger: number; detected_at: string };
export type Stream = {
  key: string;
  d: Deployment;
  cursor: string | null;
  through: number;
  hash: string | null;
  tip: number;
  anchor_ledger?: number;
  gaps: Gap[];
  verified: boolean;
};
export type First = Notice & { detected_at: string | null };
export const streamKey = (d: Deployment) => eventKey(d.network_epoch, d.contracts.case_freeze!, "");
const read = (path: string) => JSON.parse(readFileSync(path, "utf8"));
export const now = () => new Date().toISOString();
export function atomic(path: string, data: unknown) {
  mkdirSync(dirname(path), { recursive: true });
  const tmp = path + "." + process.pid + ".tmp";
  const fd = openSync(tmp, "w", 0o600);
  try {
    writeFileSync(fd, JSON.stringify(data, null, 2) + "\n");
    fsyncSync(fd);
  } finally {
    closeSync(fd);
  }
  renameSync(tmp, path);
  const parent = openSync(dirname(path), "r");
  try {
    fsyncSync(parent);
  } finally {
    closeSync(parent);
  }
}
type Status = {
  active: string[];
  published: string[];
  last_ok_at: string | null;
  last_error: string | null;
  consecutive_failures: number;
};
const initial: Status = {
  active: [],
  published: [],
  last_ok_at: null,
  last_error: null,
  consecutive_failures: 0,
};
function verifiedSubmission(entry: unknown): Submission {
  requireFact(entry && typeof entry === "object", "invalid submission record");
  const { submitted_at, channel, receipt } = entry as Partial<Submission>;
  requireFact(
    typeof submitted_at === "string" &&
      /^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d(?:\.\d+)?(?:Z|[+-]\d\d:\d\d)$/.test(submitted_at) &&
      Number.isFinite(Date.parse(submitted_at)) &&
      typeof channel === "string" &&
      channel.trim() &&
      typeof receipt === "string" &&
      receipt.trim(),
    "invalid submission record",
  );
  return { submitted_at: new Date(submitted_at).toISOString(), channel, receipt };
}

export class Store {
  db: DatabaseSync;
  constructor(path: string) {
    if (path !== ":memory:") {
      mkdirSync(dirname(path), { recursive: true });
      const file = openSync(path, "a", 0o600);
      try {
        fchmodSync(file, 0o600);
      } finally {
        closeSync(file);
      }
    }
    this.db = new DatabaseSync(path);
    // The exclusive connection also owns publication of the derived feed between commits.
    this.db.exec("PRAGMA locking_mode=EXCLUSIVE; PRAGMA synchronous=FULL; BEGIN EXCLUSIVE;");
    for (const table of ["streams", "manifests", "policies", "events", "decisions", "abis", "meta"]) {
      this.db.exec("CREATE TABLE IF NOT EXISTS " + table + " (key TEXT PRIMARY KEY, value TEXT NOT NULL)");
    }
    this.db.exec("COMMIT");
  }
  close() {
    this.db.close();
  }
  transaction(body: () => void) {
    this.db.exec("BEGIN IMMEDIATE");
    try {
      body();
      this.db.exec("COMMIT");
    } catch (e) {
      this.db.exec("ROLLBACK");
      throw e;
    }
  }
  rows<T>(table: string): T[] {
    return this.db
      .prepare("SELECT value FROM " + table + " ORDER BY rowid")
      .all()
      .map((r) => JSON.parse(String(r.value)));
  }
  get<T>(table: string, key: string): T | undefined {
    const r = this.db.prepare("SELECT value FROM " + table + " WHERE key = ?").get(key);
    return r ? JSON.parse(String(r.value)) : undefined;
  }
  put(table: string, key: string, v: unknown, immutable = false) {
    this.db
      .prepare((immutable ? "INSERT OR IGNORE" : "INSERT OR REPLACE") + " INTO " + table + " VALUES (?,?)")
      .run(key, JSON.stringify(v));
  }
  status(): Status {
    return this.get<Status>("meta", "status") ?? structuredClone(initial);
  }
  configure(config: Config) {
    const keys = config.deployments.map(streamKey);
    const owner = new Set<string>();
    for (const d of config.deployments)
      for (const c of Object.values(d.contracts)) {
        if (!c) continue;
        const k = eventKey(d.network_epoch, c, "");
        requireFact(!owner.has(k), "ambiguous contract deployment");
        owner.add(k);
      }
    this.transaction(() => {
      for (const [hash, p] of config.policies) this.put("policies", hash, p.raw, true);
      for (const d of config.deployments) {
        const key = streamKey(d),
          old = this.get<Stream>("streams", key);
        const revision = sha256(JSON.stringify(d));
        if (old) {
          // The rule path and presentation metadata may move. Contract identity and constructor configuration cannot.
          for (const name of [
            "jurisdiction",
            "policy_hash",
            "ledger",
            "ledger_hash",
            "epoch_ledger",
            "abi_version",
            "token",
            "issuer",
            "asset",
            "contracts",
            "constructors",
            "wasm_hashes",
            "deployment_txs",
          ] as const) {
            requireFact(isDeepStrictEqual(old.d[name], d[name]), "deployment changed in place");
          }
        } else {
          this.put("streams", key, {
            key,
            d,
            cursor: null,
            through: d.ledger - 1,
            hash: null,
            tip: 0,
            gaps: [],
            verified: false,
          });
        }
        this.put("manifests", revision, d, true);
      }
      this.put("meta", "status", { ...this.status(), active: keys, published: [...config.policies.keys()] });
    });
  }
  policies(): RuleSet[] {
    return this.rows<string>("policies").map((raw) => ({ ...JSON.parse(raw), policy_hash: sha256(raw) }));
  }
  page(s: Stream, events: Ev[], detected: string | null) {
    const added: Ev[] = [];
    for (const e of events) {
      requireFact(
        Object.values(s.d.contracts).includes(e.contract) && e.network_epoch === (s.d.network_epoch ?? null),
        "event stream mismatch",
      );
      const key = eventKey(e.network_epoch, e.contract, e.id);
      const old = this.get<Ev>("events", key);
      if (old) {
        // Legacy records lack the original XDR. A rescan enriches them, preserving the first decision.
        if (old.xdr && e.xdr) requireFact(isDeepStrictEqual(old, e), "conflicting duplicate event");
        if (!old.xdr && e.xdr) this.put("events", key, e);
        continue;
      }
      this.put("events", key, e, true);
      added.push(e);
    }
    for (const n of project(added, [s.d], this.policies()).notices) {
      this.put(
        "decisions",
        eventKey(n.network_epoch, n.contract!, n.id),
        { ...n, detected_at: detected },
        true,
      );
    }
    this.put("streams", s.key, s);
  }
  // A projection cannot restore raw events, first decisions, archived ABIs or checkpoint hashes.
  private orphanedProjection(path: string) {
    if (this.get("meta", "migration") || !existsSync(path)) return null;
    const snapshot = read(path);
    if (snapshot.schema_version !== 2) return null;
    const published = snapshot.watcher?.last_ok_at || snapshot.last_ledger != null ||
      snapshot.events?.length || snapshot.notices?.length;
    return published ? snapshot : null;
  }
  migrate(source: string, feed: string) {
    if (this.get("meta", "migration")) return;
    requireFact(!this.orphanedProjection(feed), "restore the watcher database for this published history");
    const file = existsSync(source) ? source : existsSync(feed) ? feed : null;
    if (!file) {
      this.put("meta", "migration", "empty");
      return;
    }
    const old = this.get<Record<string, any>>("meta", "pending_legacy") ?? read(file);
    if (old.schema_version === 2 && file === feed) {
      this.put("meta", "migration", "new");
      return;
    }
    requireFact(!old.schema_version && Array.isArray(old.events), "unrecognized legacy state");
    const streams = this.rows<Stream>("streams").filter((s) => s.d.abi_version !== 2);
    this.transaction(() => {
      // Preserve the original evidence, including any unowned rows, before reconstructing decisions.
      this.put("meta", "legacy_snapshot", old, true);
      const matched = new Set<Ev>();
      const historic: (First & { submission?: Submission })[] = Object.values(old.notices ?? {});
      const receipts: Record<string, Submission> = {};
      for (const s of streams) {
        const events = (old.events as Ev[]).filter((e) => Object.values(s.d.contracts).includes(e.contract));
        if (!events.length && !old.indexed?.some((id: string) => Object.values(s.d.contracts).includes(id)))
          continue;
        for (const e of events) {
          matched.add(e);
          e.network_epoch = s.d.network_epoch ?? null;
        }
        s.gaps = old.gaps ?? old.watcher?.gaps ?? [];
        // Legacy cursors could skip an unfinished ledger. Rescan and deduplicate; keep hard retention gaps visible.
        this.page(s, events, null);
        for (const n of historic) {
          const e = events.find((e) => e.id === n.id && e.tx === n.tx);
          if (!e) continue;
          const key = eventKey(e.network_epoch, e.contract, e.id),
            base = this.get<First>("decisions", key);
          if (base && n.submission) receipts[key] = verifiedSubmission(n.submission);
          if (base)
            this.put("decisions", key, {
              ...base,
              ...n,
              network_epoch: e.network_epoch,
              contract: e.contract,
              policy_hash: s.d.policy_hash,
              detected_at: n.detected_at ?? null,
            });
        }
      }
      if (matched.size !== old.events.length) this.put("meta", "unassigned_legacy", true);
      this.put("meta", "validated_submissions", receipts);
      this.put("meta", "migration", "legacy");
    });
  }
  feed(path: string, submissionPath: string, mode: "normal" | "healthy" | "failure" = "normal", network: "testnet" | "local" = "testnet") {
    const status = this.status();
    const prior = this.orphanedProjection(path);
    if (prior) {
      requireFact(mode === "failure", "restore the watcher database for this published history");
      prior.watcher = {
        ...prior.watcher,
        complete: false,
        last_error: "restore the watcher database for this published history",
        consecutive_failures: status.consecutive_failures,
      };
      atomic(path, prior);
      return prior;
    }
    if (mode === "healthy")
      Object.assign(status, { last_ok_at: now(), last_error: null, consecutive_failures: 0 });
    const streams = this.rows<Stream>("streams"),
      active = streams.filter((s) => status.active.includes(s.key));
    const policies = this.policies().filter(
      (r) =>
        status.published.includes(r.policy_hash!) || streams.some((s) => s.d.policy_hash === r.policy_hash),
    );
    const projected = project(
      this.rows<Ev>("events"),
      streams.map((s) => s.d),
      policies,
      Date.now(),
      active.map((s) => s.d),
    );
    let manual;
    try {
      manual =
        mode !== "failure" && existsSync(submissionPath)
          ? read(submissionPath)
          : (this.get("meta", "validated_submissions") ?? {});
    } catch {
      requireFact(false, "invalid submission file");
    }
    requireFact(manual && typeof manual === "object" && !Array.isArray(manual), "invalid submission file");
    const decisions = this.rows<First>("decisions");
    const counts = new Map<string, number>();
    for (const n of decisions) counts.set(n.id, (counts.get(n.id) ?? 0) + 1);
    const notices = decisions.map((n) => {
      const key = eventKey(n.network_epoch, n.contract!, n.id);
      const entry =
        manual[key] ??
        (counts.get(n.id) === 1 &&
        streams.some((s) => s.d.abi_version !== 2 && Object.values(s.d.contracts).includes(n.contract))
          ? manual[n.id]
          : undefined);
      const submission = entry === undefined ? null : verifiedSubmission(entry);
      return { ...n, submission, stage: stage(n, submission, Date.now()) };
    });
    const gaps = streams.flatMap((s) =>
      s.gaps.map((g) => ({
        ...g,
        network_epoch: s.d.network_epoch ?? null,
        contract: s.d.contracts.case_freeze,
      })),
    );
    const through = active.length ? Math.min(...active.map((s) => s.through)) : null;
    const tip = active.length ? Math.max(...active.map((s) => s.tip)) : null;
    const epochs = new Set(active.map((s) => s.d.network_epoch ?? null));
    const orphaned = !!this.get("meta", "unassigned_legacy");
    const verified_deployments = active
      .filter((s) => s.d.abi_version === 2 && s.verified && s.hash)
      .map((s) => ({
        contract: s.d.contracts.case_freeze,
        epoch: s.d.network_epoch,
        ledger: s.anchor_ledger ?? s.through,
        hash: s.hash,
        policy_hash: s.d.policy_hash,
        wasm_hash: s.d.wasm_hashes?.case_freeze ?? null,
        creation_tx: s.d.deployment_txs?.case_freeze ?? null,
        constructor_digest: s.d.constructors?.case_freeze
          ? sha256(JSON.stringify(s.d.constructors.case_freeze))
          : null,
      }));
    const watcher = {
      verified_deployments,
      last_ok_at: status.last_ok_at,
      last_error: status.last_error ?? (orphaned ? "unassigned archived deployment" : null),
      consecutive_failures: status.consecutive_failures,
      scanned_to: through,
      tip,
      gaps,
      complete:
        !!active.length &&
        !orphaned &&
        !gaps.length &&
        !status.last_error &&
        active.every((s) => s.verified && s.through >= s.tip),
    };
    const result = {
      schema_version: 2,
      network,
      network_epoch: epochs.size === 1 ? [...epochs][0] : null,
      generated_at: now(),
      last_ledger: through,
      cursor: active.length === 1 ? active[0].cursor : null,
      watcher,
      ...projected,
      events: projected.events.map(({ xdr, ...event }) => event),
      notices,
    };
    if (!this.get("meta", "migration") && existsSync(path)) {
      const previous = read(path);
      if (!previous.schema_version && Array.isArray(previous.events))
        this.put("meta", "pending_legacy", previous, true);
    }
    atomic(path, result);
    this.transaction(() => {
      if (mode !== "failure") {
        const validated = Object.fromEntries(
          notices
            .filter((n) => n.submission)
            .map((n) => [eventKey(n.network_epoch, n.contract!, n.id), n.submission]),
        );
        this.put("meta", "validated_submissions", validated);
      }
      this.put("meta", "status", status);
    });
    return result;
  }
}
