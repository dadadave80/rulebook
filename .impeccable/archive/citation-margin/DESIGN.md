---
name: Rulebook
description: "A Stellar testnet workspace for issuer controls, case authority and ledger evidence."
colors:
  ink: "#19182A"
  body: "#393B4C"
  muted: "#57596B"
  canvas: "#F6F7FB"
  sheet: "#FFFFFF"
  well: "#EFF0F6"
  line: "#DCDDE8"
  edge: "#777888"
  accent: "#43269D"
  brand: "#6840DA"
  rail: "#211938"
  selected: "#EEEAFC"
  rail-selected: "#482E72"
  rail-indicator: "#C7AEFF"
  hero-emphasis: "#CAB8FF"
  frozen: "#284E77"
  frozen-wash: "#EAF1F8"
  released: "#185846"
  released-wash: "#E7F3ED"
  refused: "#8D2839"
  refused-wash: "#FAECEF"
  pending: "#69501C"
  pending-wash: "#F8F1DE"
  overdue: "#792C12"
  overdue-wash: "#FCEDE4"
  rail-text: "#EEE8F8"
  rail-muted: "#C7BCD9"
  rail-hover: "#322841"
  rail-line: "#554762"
  hero-end: "#453073"
  hero-body: "#E3DFF0"
  hero-note: "#D1CADE"
  accent-hover: "#342078"
  accent-pressed: "#29185F"
  destructive-hover: "#721C2C"
typography:
  display: {fontFamily: "Instrument Sans, system-ui, sans-serif", fontWeight: 620, fontSize: "clamp(48px, 5vw, 74px)", lineHeight: 1.02, letterSpacing: "-0.04em"}
  headline: {fontFamily: "Instrument Sans, system-ui, sans-serif", fontWeight: 620, fontSize: "clamp(30px, 3.2vw, 46px)", lineHeight: 1.08, letterSpacing: "-0.04em"}
  app-title: {fontWeight: 650, fontSize: "36px", lineHeight: 1.2, letterSpacing: "-0.04em"}
  panel: {fontWeight: 650, fontSize: "20px", lineHeight: 1.2, letterSpacing: "-0.035em"}
  body: {fontFamily: "Instrument Sans, system-ui, sans-serif", fontSize: "16px", fontWeight: 400, lineHeight: 1.55}
  row: {fontSize: "15px", fontWeight: 650, lineHeight: 1.45}
  control: {fontSize: "14px", fontWeight: 600, lineHeight: 1.35}
  source: {fontSize: "13px", fontWeight: 400, lineHeight: 1.5}
  mono: {fontFamily: "IBM Plex Mono, ui-monospace, monospace", fontWeight: 400, fontFeature: "tnum"}
spacing:
  label: "4px"
  inline: "8px"
  margin-inset: "12px"
  stack: "16px"
  panel: "24px"
  desktop-gutter: "32px"
  mobile-gutter: "16px"
  section: "72px"
  mobile-section: "44px"
rounded:
  table: "0"
  status: "4px"
  input: "5px"
  button: "6px"
  panel: "8px"
  round: "50%"
components:
  rules: {line: "1px", evidence: "2px", indicator: "3px"}
  environment: {fill: "{colors.selected}", text: "{colors.accent}", radius: "{rounded.status}", fontSize: "12px"}
  primary: {fill: "{colors.accent}", text: "{colors.sheet}", height: "44px", radius: "{rounded.button}"}
  secondary: {fill: "{colors.sheet}", text: "{colors.ink}", border: "{colors.edge}"}
  destructive: {fill: "{colors.refused}", text: "{colors.sheet}"}
  field: {fill: "{colors.sheet}", border: "{colors.edge}", height: "42px"}
  navigation: {fill: "{colors.rail}", selected: "{colors.rail-selected}", indicator: "{colors.rail-indicator}"}
  evidence: {fill: "{colors.sheet}", rule: "2px solid {colors.brand}", inset: "{spacing.margin-inset}"}
  focus: {outline: "3px solid {colors.brand}", offset: "2px", gap: "{colors.sheet}"}
  status: {radius: "{rounded.status}", cue: "Word and glyph"}
---

# Rulebook design system

## Overview

Rulebook connects an issuer’s exercise of contract powers to the case and legal authority behind it. The landing page leads with the same two-column record the officer reads in the app. A short violet rule attaches a transaction, simulation result or rule citation to its outcome. The replay applies the same treatment to one recorded case.

The brand mark compresses this layout into a violet square with three white lines and a citation margin. Keep environment, signer, authority and freshness legible. All surfaces refer to Stellar Testnet. Jurisdiction names and codes appear in case and rule-set content.

## Colours

White sheets sit on a cool neutral workspace. Deep violet marks writes and source links. The brighter violet carries the mark, focus and citation rule. On the dark rail, a pale violet bar marks the selected tab with enough contrast against its selected fill.

WCAG sRGB ratios, rounded to two decimals. The edge row describes control boundaries. Fine dividers are decorative.

| Token | White | Canvas | Well | Selected |
|---|---:|---:|---:|---:|
| ink | 17.42 | 16.27 | 15.32 | 14.78 |
| body | 11.03 | 10.30 | 9.70 | 9.35 |
| muted | 6.89 | 6.44 | 6.06 | 5.85 |
| accent | 10.49 | 9.79 | 9.22 | 8.89 |
| brand | 6.30 | 5.88 | 5.54 | 5.34 |
| edge | 4.35 | 4.06 | 3.83 | 3.69 |

| Meaning | Ink | Wash | Ink on wash | Ink on white |
|---|---|---|---:|---:|
| frozen | `#284E77` | `#EAF1F8` | 7.54 | 8.58 |
| released | `#185846` | `#E7F3ED` | 7.31 | 8.32 |
| refused | `#8D2839` | `#FAECEF` | 7.34 | 8.42 |
| pending | `#69501C` | `#F8F1DE` | 6.74 | 7.60 |
| overdue | `#792C12` | `#FCEDE4` | 8.42 | 9.62 |

White on the primary fill is 10.49:1 and on the destructive fill 8.42:1. Rail body text and secondary text measure 13.91:1 and 9.22:1. The active-tab indicator measures 5.72:1 against the selected rail item. Against the lightest hero stop, white measures 10.92:1, lilac display type 6.14:1, supporting text 8.36:1 and the wallet note 6.87:1.

## Type

Instrument Sans carries the headline, navigation, record and form. The headline uses its variable weight and tight tracking at display sizes only. At 390px it is approximately 41px. Case numbers, deadlines and comparable quantities use tabular figures. Use IBM Plex Mono for addresses, transaction hashes, contract names and JSON. Keep row headings and the officer’s action in mixed case. Cap hero paragraphs, ledes, case introductions and replay introductions at 34em (544px at 16px). Keep display tracking at or above −0.04em. Keep amounts with their units and multi-part durations together. Set case references as “Case 1796033914” or “under case 1796033914” with tabular figures. Short transaction links show six leading and four trailing characters around an ellipsis. Use regular-weight mono for machine identifiers, including those inside headings and prose.

## Layout

- **Landing.** A 1280px content width holds the value statement and a feed-backed account preview. The preview masthead names the issuer workspace and Testnet. The governance strip distinguishes contract controls from the issuer signers’ authority outside Rulebook. Its three columns become stacked rows at 900px. Case-sequence headings, descriptions and contract calls share row tracks on desktop. Below 900px, the copy and preview stack. Each preview row keeps the transaction beside its case, even at phone width.
- **App.** A persistent 208px rail holds the three destinations. The workspace header pairs the watcher source and ledger number with the signer and role, or the wallet’s actual connection state. At 1200px and above, operations use the right panel. Below that width, the form’s disclosure becomes the page’s primary action before history and the rail narrows to 180px. Below 768px, the rail becomes a two-line masthead. Trade reflow follows the table’s available width.
- **Replay.** A dark masthead and an introduction naming the case lead into three fragment links. Place the case narrative on the reading side and its source fields against a violet rule. Below 800px the evidence follows the explanation. The skip link focuses the main reading area and preserves the selected exhibit. The single HTML file carries its own Latin font subsets, SVGs, CSS and script.
- **Density.** Primary controls occupy at least 44px. Compact desktop table controls occupy at least 32px. A line of citations can wrap and a row can grow. Keep any unavailable prerequisite near its control.

## Elevation

Use white, line and spacing for work panels. The white landing preview is flush against the dark hero. The change in surface colour supplies its edge. Use the 8px panel radius consistently and keep the preview free of an outer border or shadow. A keyboard outline is distinct from the accent border. Use a light separation around the focus ring and system colours in forced-colours mode.

## Components

- **Workspace navigation.** Ledger, Escrow and Rule sets use one tablist with arrow-key movement. The selected tab carries a bar and stronger text. All Stellar Testnet badges use deep violet text on the selected wash, a 4px radius and no indicator dot. Signer details come from the connected wallet and the role from the account read.
- **Record and citation margin.** Place the affected object and outcome first. State whether the evidence is a ledger event, case record, rule-set check, simulation or watcher draft. Link genuine transaction hashes to their corresponding testnet transactions.
- **Buttons and fields.** Use one prominent action for each operation. White bordered controls carry secondary actions. A pressed filter uses a full inset ring and tinted fill. The visible form owns its submit action. Opening a collapsed operation panel focuses its first field. Connect and Get Freighter appear in the page header for their respective wallet states. Use visible headings to name the action and notice regions. A destructive submit names the operation. Keep field labels visible, preserve pasted values and show validation by the relevant form.
- **Verdicts and events.** Use the status word and an outlined glyph. A contract refusal describes the reason and displays the returned code. Long citations wrap onto white. A pending rule has no affirmative verdict.
- **Notices.** Keep case, recipients, the ledger-derived deadline, urgency and draft copy action together. When the queue exceeds five drafts, state how many of the total are shown and that the earliest deadlines come first. Keep the disclosure chevron in its first row. Show UTC for the absolute time and identify conditional recipients where supplied. A copied draft still needs officer review and filing.
- **Tables.** Name each quantity and retain the source precision. In the desktop trades table, leave 20px at the start of Expiry to separate it from the right-aligned amount. Use the interface sans for the case filter, including “All cases”. A trade’s actions stay with its row. The expanded seizure form includes the case and authority.
- **Wallet and feedback.** Distinguish detection, connection, funding, role assignment, simulation, Freighter signing, submission and confirmation. Show persistent errors with their transaction when present. Keep copied or failed clipboard feedback accessible.
- **Icons.** Use hand-authored inline paths in a 24-unit coordinate system with a 1.75-unit stroke and rounded ends. The logo is a separate mark. Decorative icons remain hidden from assistive technology.

## Motion

Use 120ms colour and border changes on interactive controls. Transaction progress, receipt updates and refusal results appear in place. Reduced-motion users receive immediate changes. Keep focus and disclosure state stable across periodic reads.

## Do’s and don’ts

- Put authority and provenance within the same reading unit as the decision.
- Keep the visible distinction between contract events, simulations and watcher output in print and forced colours.
- Preserve each action, rule reference, external destination, raw exhibit and testnet limitation.
- Use the footer text “Testnet demo. Nothing here is production-ready.”
- Avoid fake workspace destinations, invented metrics, sign-off badges and implied regulator filing.
- Keep national emblems and country names out of product chrome. Keep legal source titles intact within records.
- Keep status textures, oversized stamps and ornamental dividers out of reading and working surfaces.
