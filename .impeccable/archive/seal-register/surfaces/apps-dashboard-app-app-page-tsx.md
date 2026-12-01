---
version: 1
slug: "apps-dashboard-app-app-page-tsx"
primary_target: "apps/dashboard/app/app/page.tsx"
related_targets: []
---

Scope: the Rulebook app at `/app` (Operate), inside the Seal Register world set by the landing page. One wallet-connected screen for officers and holders on Stellar Testnet.

Audience: issuer compliance officers doing case work, and evaluators trying every flow once. Tasks: connect Freighter on testnet; take the demo officer role; open a case and freeze accounts under a named authority; release, claw back, seize and close; onboard a holder (Friendbot, trustline, authorization, test RBK); open, release and refund escrow trades. Proof: every row is a chain event or a fresh contract read; every write shows its stages and its explorer link. Constraints: testnet only, nothing called production-ready, jurisdiction-neutral copy outside rule-set data.

Unresolved: none.

## Direction contract

THESIS: The officer's record is one ledger of chain events, and each event carries the action that answers it. The screen refuses the dApp dashboard default of stat tiles over a table: it leads with the event column, refusals printed as VOID rows, and a docked form for the next case.

OWN-WORLD: The landing's world held to four things. Type: Barlow Condensed 800 caps for event kinds and section names, Barlow body, Martian Mono only for addresses, hashes and case serials. Palette: zinc ground #e4e6e1, recessed panel #d5d8d2, row paper #f3f4f1, graphite ink #1c2023, seal orange #ff5b1f for live holds and the one primary action, void red #b0142a only for refusals. Density: 15px body, 16px row padding. Signature move: a refused call is printed into the ledger as a VOID row carrying the contract error and the rule it breaks.

STORY: The visitor connects, sees their role and network, and acts from the docked form or a row's action. Each write runs simulate, sign, submit, confirm in place, then the ledger re-reads the chain. A refusal the simulation catches never asks for a signature: it lands as a VOID row. Motion grammar: a new row slides in once (short travel, exponential ease-out) and VOID film wipes across a refused row; nothing else moves.

FIRST VIEWPORT: A printed top bar with a 6px graphite rule: wordmark, tabs Ledger, Escrow, Rule sets, then network and ledger status and the wallet chip with its role. Left: filters (case, account, event kind chips) and the watcher's status. Middle: the ledger, newest first, each row an event kind in condensed caps, one line of what happened, one line of authority, time and tx link, and its action at the right. Right: a graphite panel docking OPEN A CASE (authority from the rule set, reference document hashed in the browser, 1 to 20 accounts, primary orange button that names the wallet).

FORM: Case ledger, position 2 of 3 on the surface roll, seed: d94562de88085744.

FINISH: unreviewed and undocumented is unfinished; this build ends with the finish review, the verdict, DESIGN.md, and every shipping raster carrying its provenance
