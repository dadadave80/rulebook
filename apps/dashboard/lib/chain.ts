// Pure display helpers, kept free of path aliases so test/chain.test.mjs can import this file.

const EXPLORER = "https://stellar.expert/explorer/testnet";
export const explorer = {
  tx: (hash: string) => `${EXPLORER}/tx/${hash}`,
  ledger: (n: number) => `${EXPLORER}/ledger/${n}`,
  // G… is a classic account, C… a contract.
  address: (id: string) => `${EXPLORER}/${id.startsWith("C") ? "contract" : "account"}/${id}`,
  asset: (asset: string) => `${EXPLORER}/asset/${asset.replace(":", "-")}`,
};

export const short = (s: string, head = 4, tail = 4) =>
  s.length > head + tail + 1 ? `${s.slice(0, head)}…${s.slice(-tail)}` : s;

// Stellar assets have 7 decimal places; amounts arrive as stroop strings.
const STROOPS = BigInt(10_000_000);
export function units(value: string | null) {
  if (value === null) return "unknown";
  const n = BigInt(value);
  const sign = n < BigInt(0) ? "-" : "";
  const abs = n < BigInt(0) ? -n : n;
  const frac = (abs % STROOPS).toString().padStart(7, "0").replace(/0+$/, "");
  return sign + (abs / STROOPS).toLocaleString("en-US") + (frac ? "." + frac : "");
}

// "3h 20m", "45s", "2d 4h": the two largest units.
export function span(ms: number) {
  const s = Math.round(Math.abs(ms) / 1000);
  if (s < 60) return `${s}s`;
  const parts: [number, string][] = [
    [Math.floor(s / 86400), "d"],
    [Math.floor(s / 3600) % 24, "h"],
    [Math.floor(s / 60) % 60, "m"],
  ];
  const i = parts.findIndex(([v]) => v > 0);
  return parts
    .slice(i, i + 2)
    .filter(([v]) => v > 0)
    .map(([v, u]) => `${v}${u}`)
    .join(" ");
}

export const ago = (iso: string, at: number) => `${span(at - Date.parse(iso))} ago`;

export type Tone = "ok" | "warn" | "bad" | "info" | "neutral";

// A notice's state at time `at`. The watcher's stage is only trusted for submissions, since it
// may be older than this read.
export function noticeState(n: { stage?: string; deadline: string | null }, at: number): { label: string; tone: Tone; due: string } {
  if (n.stage === "submitted") return { label: "Submitted", tone: "ok", due: "filed" };
  if (n.stage === "submitted_late") return { label: "Submitted late", tone: "warn", due: "filed late" };
  if (!n.deadline) return { label: "Rule pending", tone: "neutral", due: "no deadline yet" };
  const left = Date.parse(n.deadline) - at;
  if (left < 0) return { label: "Overdue", tone: "bad", due: `overdue by ${span(left)}` };
  if (left < 2 * 3600_000) return { label: "Due soon", tone: "bad", due: `due in ${span(left)}` };
  if (left < 12 * 3600_000) return { label: "Due within 12h", tone: "warn", due: `due in ${span(left)}` };
  return { label: "Draft", tone: "info", due: `due in ${span(left)}` };
}

// Accounts holding at least one active case hold, replaying the actions in ledger order.
// Each case holds independently: unfrozen and hold_released both end that case's hold.
export function frozenNow(actions: { kind: string; account: string | null; case_id: string | null; jurisdiction: string }[]) {
  const holds = new Set<string>();
  for (const a of actions) {
    const key = `${a.jurisdiction}|${a.account}|${a.case_id}`;
    if (a.kind === "frozen") holds.add(key);
    else if (a.kind === "unfrozen" || a.kind === "hold_released") holds.delete(key);
  }
  return new Set([...holds].map((k) => k.split("|").slice(0, 2).join("|")));
}

// A 5×5 mirrored identicon so the same account is recognisable across rows.
export function identicon(id: string) {
  let h = 2166136261;
  for (let i = 0; i < id.length; i++) h = Math.imul(h ^ id.charCodeAt(i), 16777619) >>> 0;
  const cells: [number, number][] = [];
  for (let i = 0; i < 15; i++) {
    if ((h >>> i) & 1) {
      const x = i % 3, y = Math.floor(i / 3);
      cells.push([x, y]);
      if (x < 2) cells.push([4 - x, y]);
    }
  }
  return { hue: (h >>> 15) % 360, cells };
}

export const AUTHORITIES = ["CourtOrder", "RegulatoryDirective", "FiuInstruction", "SanctionsDesignation"] as const;
const AUTHORITY_NAMES: Record<string, string> = {
  CourtOrder: "Court order",
  RegulatoryDirective: "Regulatory directive",
  FiuInstruction: "FIU instruction",
  SanctionsDesignation: "Sanctions designation",
};
export const authorityName = (a: string | null | undefined) => (a ? AUTHORITY_NAMES[a] ?? a : "Unknown authority");
