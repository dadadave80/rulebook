---
name: Rulebook
description: "Issuer decisions and their evidence on Stellar Testnet"
colors:
  ink: "#14272A"
  text-2: "#405255"
  muted: "#55655F"
  rail: "#102528"
  rail-hover: "#294347"
  sheet: "#FFFFFF"
  porcelain: "#FAFAF6"
  canvas: "#F6F5EF"
  well: "#EBECE5"
  line: "#D6DED7"
  inset: "#BDC8C2"
  edge: "#74857E"
  accent: "#244AC9"
  accent-hover: "#19399E"
  accent-pressed: "#112A78"
  selected: "#E4EAFE"
  inlet: "#3B64DE"
  plate-lit: "#244447"
  plate-shade: "#132F32"
  plate-edge: "#1A393B"
  plate-rule: "#56716E"
  engraving-mid: "#6489EF"
  engraving-light: "#9EB7FD"
  engraving-highlight: "#CAD7FF"
  inverse-muted: "#C0D0CA"
  scale: "#8AA7A2"
  ice: "#ADF2ED"
  buff: "#F3D79A"
  frozen: "#164D61"
  frozen-wash: "#DDF3F5"
  released: "#205846"
  released-wash: "#E2F1E8"
  refused: "#7F351D"
  refused-wash: "#FFE7D6"
  pending: "#694C04"
  pending-wash: "#FBEDBF"
  overdue: "#80273C"
  overdue-wash: "#FCE3E8"
  error: "#852D40"
  error-wash: "#FCE6EC"
typography:
  claim: {family: "Schibsted Grotesk", size: "clamp(48px, 4.85vw, 70px)", weight: 650, leading: 1.045, tracking: "-0.036em"}
  heading: {family: "Schibsted Grotesk", size: "clamp(30px, 3vw, 42px)", weight: 630, leading: 1.12, tracking: "-0.028em"}
  title: {family: "Schibsted Grotesk", size: "3rem", weight: 650, leading: 1.13, tracking: "-0.03em"}
  decision: {family: "Schibsted Grotesk", size: "clamp(21px, 2.1vw, 32px)", weight: 630, leading: 1.16, tracking: "-0.026em"}
  subhead: {family: "Schibsted Grotesk", size: "24px", weight: 640, leading: 1.3, tracking: "-0.022em"}
  body: {family: "Public Sans", size: "16px", weight: 400, leading: 1.5}
  record: {family: "Public Sans", size: "16px", weight: 600, leading: 1.44}
  authority: {size: "14px", weight: 400, leading: 1.5}
  control: {size: "14px", weight: 600, leading: 1.35}
  evidence: {size: "13px", weight: 400, leading: 1.46}
  mono: {family: "IBM Plex Mono", weight: 400, minimum: "12px"}
spacing:
  scale: [2, 4, 5, 6, 8, 9, 10, 12, 14, 16, 18, 20, 22, 24, 28, 32, 42, 48, 56, 64, 80, 96]
  desktop-panel: "24px"
  desktop-dock: "28px 24px 32px"
  phone-panel: "16px"
  prose: "34em"
rounded:
  row: 0
  state: 4
  chip: 6
  mark: 7
  control: 8
  sheet: 16
components:
  button: {minHeight: "44px", radius: 8, paddingInline: "16px"}
  field: {minHeight: "44px", radius: 8, insetEndSelect: "36px"}
  ledger: {rowMinHeight: "62px", evidence: "Opened or Recorded UTC", paddingBlock: "8px", paddingInline: "12px"}
  exhibit: {radius: 16, shadow: "0 2px 4px rgb(16 37 40 / 6%), 0 14px 32px -8px rgb(16 37 40 / 18%)"}
  overlay: {radius: 16, shadow: "0 2px 6px rgb(16 37 40 / 10%), 0 18px 44px -10px rgb(16 37 40 / 24%)"}
  focus: {outline: "3px solid #244AC9", gap: "2px white"}
---

# The decision junction

## Overview

Trace an instruction from its authority to the limit of its reach. On the landing, an engraved line leaves the words “case authority” and divides on a dark plate. An open ring marks a confirmed freeze with its ledger receipt. A stop marks a refused clawback with its recorded simulation. Both outcomes carry equal typographic weight. In the workspace a straight, graduated line dates a reporting obligation. The reporting deadline and the prepared draft have separate labels. An officer can inspect the original notice or check a submitted transaction by hash.

Case 1796033914 anchors the introduction even when the watcher is unavailable. Its authority label reads “Simulated FIU instruction” at every viewport. The separate account sample follows the active feed. The offline replay carries the freeze, CLI refusal and original watcher draft. Keep the exact distinctions among simulated, submitted, confirmed, drafted and filed.

## Colours

Canvas (#F6F5EF) is the body background and workspace rail. Porcelain (#FAFAF6) distinguishes the checker section and the operation dock. White carries sustained work. Cobalt is the action colour. Reserve ink fields for the decision plate, the deadline scale and selected navigation. Ice identifies the confirmed branch and buff identifies its simulated counterpart. Each has a distinct terminal and a written decision. The landing paths run from inlet cobalt directly to ice or buff. The replay uses engraving-mid, engraving-light and engraving-highlight for its portable SVG. The jurisdiction belongs to the case or rule data. The shared chrome identifies Stellar Testnet.

The columns below use the named frontmatter surfaces. Ink N10 is the primary text, N8 the body text and N7 the secondary text. B6, B7 and B8 are the default, hovered and pressed cobalt. N11 is the darkest ink field. At the brightest point of the landing plate (#244447), supporting text measures 6.58:1, white 10.54:1, ice 8.38:1 and buff 7.53:1.

| Text | White | Porcelain | Canvas | Pressed / group | Selected |
|---|---:|---:|---:|---:|---:|
| Ink N10 | 15.52 | 14.83 | 14.21 | 13.05 | 12.93 |
| Body N8 | 8.22 | 7.85 | 7.52 | 6.91 | 6.85 |
| Secondary N7 | 6.15 | 5.88 | 5.63 | 5.17 | 5.13 |
| Link B6 | 7.25 | 6.93 | 6.63 | 6.09 | 6.04 |
| Link hover B7 | 9.90 | 9.47 | 9.07 | 8.33 | 8.25 |
| Link pressed B8 | 12.91 | 12.34 | 11.82 | 10.86 | 10.76 |

| Text | Ink field N11 | Ink hover N9 | Ink press N10 |
|---|---:|---:|---:|
| White N0 | 15.94 | 10.56 | 15.52 |
| Secondary / field label #C0D0CA | 9.96 | 6.60 | 9.69 |
| Ice #ADF2ED | 12.68 | 8.40 | 12.34 |
| Buff #F3D79A | 11.39 | 7.54 | 11.08 |

| Text | Rest B6 | Hover B7 | Pressed B8 |
|---|---:|---:|---:|
| White N0 | 7.25 | 9.90 | 12.91 |

| Meaning | Ink | Tint | Ink on tint | Ink on white |
|---|---|---|---:|---:|
| Frozen / active hold | #164D61 | #DDF3F5 | 8.03 | 9.26 |
| Released / confirmed | #205846 | #E2F1E8 | 7.06 | 8.25 |
| Refused by authority | #7F351D | #FFE7D6 | 7.27 | 8.64 |
| Signature / pending rule | #694C04 | #FBEDBF | 6.82 | 7.97 |
| Overdue | #80273C | #FCE3E8 | 7.61 | 9.24 |
| Read / chain error | #852D40 | #FCE6EC | 7.22 | 8.58 |
Routine workspace records use text on the sheet. The landing account archive gives “Hold released” a green inset and published rule-set data uses pale cobalt for “Deployed on testnet”. Active holds, policy refusals, outstanding signatures, technical failures and overdue drafts earn a semantic tint. Use the ink and tint in the same table row. Destructive submit buttons use white on error crimson (8.58:1), then white on petrol ink on hover and press. The 1px N6 field boundary is 3.89 against white and 3.56 against the canvas. Quiet separators carry no essential state.

## Type

Schibsted Grotesk sets the product name, display headings and the paired outcomes. At the same weight and pixel size, its open e and decisive R separated the letters of “900 RBK frozen” better against the engraving than Manrope or DM Sans. Public Sans sets the working text. It also sets replay titles so the portable file carries only two Latin subsets. IBM Plex Mono 400 identifies a machine string such as an address, hash, contract symbol or code excerpt. Use the surrounding sans for “you”, dates, units and instructions. The font specimen in the comp directory sets the same two lines in all three display candidates.

Use proportional lining numerals in prose and tabular figures for case IDs, dates, deadlines, counts and amounts. Keep the complete amount and unit together. Use the same six leading and four trailing characters for transaction links. Full destinations preserve the original identifier. Use the original tabular precision for seven-decimal asset values. The font stack permits the browser to select optical size where available. Disable synthetic faces. Minimum source size is 12px, including inline code in captions. Titles track at −.022 to −.036em, with −.04em reserved for the compact wordmark. Paragraph measure is 34em. Below 768px workspace titles use 2.375rem/1.16. At 700px and below the exhibit decisions use clamp(20px, 5.4vw, 27px). Desktop rail destinations use 15px at weight 550, or 650 when selected. Landing input values use 15px. Buttons and chips use 14px/1.35 at weight 600. Checker chips use weight 550.

## Layout and density

The main landing column stops at 1320px. The heading and the case sit on a common field. The inlet begins under the final phrase on wide screens. At 1440px, set “Tie asset freezes” and “to case authority.” on two lines. Start the inlet horizontally beneath the last third of the final phrase, 10px below the alphabetic baseline. Ease below the descender using the measured glyph depth. At 700px and below, start the fork inside the exhibit beneath its named authority, within a 48–64px lane. A shared stem divides into one path for each outcome. Leave 8–12px from terminal to decision. On phones put the Freighter prerequisite on one line below the app action. Use cobalt for the recorded-case link and its arrow. The ring and stop meet the optical middle of the actual outcome titles. Recalculate their positions when text wraps, fonts arrive or the user resizes. Signed and simulated decisions have equal space.

Follow the exhibit with a ruled definition list. Its short label column gives the longer issuer-signer limitation room to breathe. Give the checker its own dark work surface. Plot both holds on one elapsed-time axis derived from their ledger timestamps. Centre each opening ring and closing stop on its track. The recorded minute places the four transitions at 0, 40, 50 and 60 seconds. Use a solid line for the 50-second court-order hold and a dashed line for the 20-second regulatory hold. Mark the ten-second overlap with an inset-colour band and a labelled legend key. Above 800px, each plotted instant has a leader ending at its caption’s elapsed time. At 800px and below, each caption contains its own view of the same 60-second scale, showing the holds through that instant. Only its own elapsed label appears on that plot. Pair each exact UTC time with its ledger receipt. Link the subsequent FIU simulation beneath this timeline as a separate case. Group the three reference sections by function, with comparable state, signer, source and date columns. Expose raw JSON, the selected account’s receipts and full deployment identifiers through named disclosures. Available on testnet and Not built have equal title weight. At desktop widths the deployment table takes up to 850px opposite its heading. Use 20%, 61% and 19% columns for the item, role and expandable address. Leave 32–48px around this section. End on two equally weighted ruled lists, followed by the workspace and replay actions. Align GitHub with the disclaimer beneath them.

The issuer desk has a 180px persistent rail, a white record area and a 320–386px porcelain operation dock. At 768–1199px the rail compacts and the operation opens below the deadline. Below 768px the same three destinations span the masthead. Place the environment beside the identity and the signer beside the feed provenance. Label the feed generation instant separately from an event timestamp. A missing generation time or one older than 120 seconds makes the feed stale. Set the clock and “Feed stale” beside the ledger number, at 13px semibold, ahead of the generation time. Use square ledger rows with a 62px minimum and 8px by 12px padding. Notices, wrapping content and row actions can increase the height. The case disclosure holds the reference and officer. Date groups introduce related records. Use “Last recorded state” for case status. Label each case link “Opening receipt” and group its opening time with it. Event receipts keep ledger, UTC time and link together. The draft notice has its own line. A single Filters disclosure on phones counts active filters. Clearing filters moves focus back to the activity controls. An eligible operator can reach the dock, next deadline and first complete receipt without opening it.

Escrow leads with the recorded RBK balance, including zero, and reports authorization independently. An active hold names its case and the separate issuer revoke. A persistent status region announces the case when the asynchronous account read finds the hold. “View case activity” filters the ledger to that case. “What can still move” discloses the DEX interval and earlier claimable balances. Deployment notices follow, and the optional holder-to-officer panel starts collapsed. Explain the release-time check on the seller’s RBK authorization. Completed prerequisites share a quiet line. Incomplete ones retain the applicable recovery action. Keep the active jurisdiction within rule-set content. Tabular amounts align right, expiry uses the recorded time, and settled status sits beside the recorded update time. A settlement receipt links its available hash. Label the shared transaction and action column for both uses. Keep claim and receipt together when the table reformats into labelled rows. Rule sets are reference documents. Pair the legal source and last checked date with the applicable rule. Null values use ordinary “pending” text.

## Elevation and material

The page, rail, dock, tables and action rows use opaque flat fills and one functional seam. Only the case exhibit and a floating menu earn elevation. Use the two shadow recipes in frontmatter. A raised sheet has a single outer edge with no perimeter stroke. The landing’s white docket shares a 16px perimeter with the plate and leads into the replay. The replay’s ink docket binds the reporting deadline to the recorded exhibits. Both place “Reporting deadline” directly above the UTC time and give “Draft prepared” a separate line beneath it. Material comes from a directional change in the underlying pigment, from deep petrol through the ink base. Keep the light away from small text. The engraved contours are paths, drawn at native resolution. Only the destinations encode data. Never interpret their count as a balance. Navigation, fields and the deadline meter sit on their own surfaces without a floating-card effect.

Use 16px for the sheet, 8px for controls, 6px for chips, 4px for status insets, and square table seams. An inner component inset 8px within a 16px edge has an 8px radius. Independent controls in 24px of panel padding keep their control radius. The desktop operation dock uses 28px top, 24px inline and 32px bottom padding. At 768–1199px, the compact action body has a 24px horizontal inset. It uses 16px through 767px. The spacing scale covers shared layout decisions. Local optical exceptions include 1px baseline adjustments, 3px glyph gaps and 7px status insets. The landing composition also uses 13px row padding, 26–40px inset and separation values, and fluid section gaps with 84px, 90px or 112px maxima.

## Components

- **Actions.** A single cobalt primary action per task. Ink identifies the header entry or selected workspace destination. Secondary buttons use a visible edge and white fill. Ghost actions use cobalt on transparent at rest and ink on the well on hover. Inside the dark escrow account panel they use ink text on white, ice on hover, and a pale cobalt face with a cobalt edge on press. Disabled controls use muted light text on the lighter ink field. Destructive submit controls use white text on error crimson and switch to ink fill on hover and press. Hover darkens enabled actions, press moves the control 1px and focus remains a separately drawn outline. A wide button fills the form. Restore the appropriate form or disclosure focus after closing.
- **Fields and filters.** Fields have persistent labels and a house chevron on a native select with a 36px end inset. On desktop, landing chips are at least 40px tall, workspace filter chips 34px, and icon buttons, row actions, hold disclosures and draft-review disclosures 36px. Icon buttons share the 8px control radius. Phone actions reserve 44×44px, including receipt signers, draft review, legal citations and status recovery. Use the native picker and restore native appearance in forced colours. A textarea initially accommodates three lines and remains user-resizable. Preserve raw input across errors. Use one 44px field height. Reserve enough select width for the complete selected case ID. Keep chip widths stable across selection. Each authority-checker choice reserves 12px for a persistent selected checkmark. Arrange the four authority choices in two columns. Name the check in its heading, such as “Would refuse clawback”. Read the authority list from the selected rule-set file in the feed. Show the authority-specific reason and legal citation, and disclose the rule file, contract call and applicable error under “Technical detail”. Display “Rule data unavailable” for a missing rule set and “Rule pending” for a sourced unresolved entry. The case form labels its text field “Order reference” and explains browser-side hashing and the officer’s responsibility for checking the order, authority and target.
- **Evidence and state.** Give ordinary state words breathing room. Use semantic tints for active holds, unresolved signatures, pending rules, refusals, overdue reporting and errors. The account archive and deployed rule-set labels also use the recorded-release and selection tints. Distinguish the plain decision from the source record by glyph, wording and placement. One arrow and its full label form the evidence link. Hand-drawn outlined glyphs use a 24-unit master. Every external link uses the same 14-unit diagonal arrow and 1.5px stroke. Underline the label, with a separate gap and undecorated arrow. Inline phone account links keep their text baselines and extend their hit area outside the line box.
- **Notice scale.** Plot the event, available feed-generation instant and rule deadline on the recorded reporting interval. Use separate terminals for event and deadline. Keep dates as text even if a marker cannot be placed. Retain conditional recipient wording. Keep the reporting interval distinct from remaining time. Express windows longer than 48 hours in days. Preserve scale labels in forced colours and use proportional time separators. The expansion control stays in view. Label the band “Deployment notices” and its timestamp “Earliest reporting deadline”. Associate relative timing with the queue toggle for screen readers. Show the number overdue among its outstanding drafts. For a sourced without-delay obligation, show “Without delay from the ledger event” and the recorded UTC time. Each entry leads with action, case and account. Show lateness and exact UTC together. “Review draft” opens selectable watcher text, source transaction, rule window and labelled copy control, including without a wallet. Qualify stale overdue entries with the feed’s submission record.
- **Signing.** The originating control retains its context as Freighter opens, the signed transaction is submitted and the receipt arrives. Record the wallet’s signed-envelope hash before submission. A dock receipt belongs to the originating form across tab switches. Activity keeps other accounts’ receipts visible for inspection. Recovery controls belong to the original signer. For an inconclusive result, show “Submitted · confirmation unknown” with the original action, signer and explorer link at 8px intervals. Replace signing with “Check transaction status”. Each activation reads the original hash once, with a 15-second limit on the wait. Starting a new action remains available during that read. A confirmed lookup refreshes the account and ledger and applies the originating form’s normal success reset. For a multi-step demo grant, the receipt describes the individual authorization or transfer that its hash identifies. When session storage is available, retain the unresolved receipt across reloads in the same tab for its signer and deployment. A missing transaction or read error leaves the action unresolved. Restore signing after a definite result or an explicit decision to start a new action. A definite on-chain failure reads “Failed on chain” with the ledger error and transaction link. The activity record remains available for inspection. A declined signature, policy refusal, input error and a chain failure each have their own wording. Wallet absent, disconnected, wrong network and missing role retain their existing recovery actions.
- **Read states.** Reserve the work surface during a read and name the read in progress. A verified empty list, an unavailable feed and a filtered list with zero matches are different states. The last one offers Clear filters. Keep status announcements local and polite. Preserve input and focus on refresh.
- **Replay.** Open on the two decisions followed by the deadline. The two summary decisions use plain text with a ring or stop. Align the two evidence captions on one desktop column. Inspector source links keep a 6px gap between text and arrow. Three fragment links open the matching inspectors. Direct fragments bring the exhibit into view. Skip navigation preserves the selected fragment. Print every exhibit in dark ink with text and receipt spacing intact. Use actual confirmed and simulated evidence in their respective exhibits. Preserve raw output, original watcher JSON, all three printed stages and the unconditional testnet footer. Two embedded Latin WOFF2 files and inline SVG keep the complete offline reading path in one document.

## Motion and browser surfaces

A user-triggered change of checker verdict updates the text immediately and lets the evidence line settle for 200ms with cubic-bezier(.16,1,.3,1). Keep the glyph 12px from the verdict and animate the separate line. Place the legal source and clause beside the verdict. Technical metadata sits inside its disclosure. Disable settling for reduced motion and keyboard activation. Routine hover uses 100ms, press 80ms. Native disclosures open immediately. Pending state and receipt updates require no animated entrance. A refreshed watcher read leaves the focused control and its position intact.

Use one 3px cobalt focus outline with a 2px white gap. The current destination also has its own persistent fill. Selection uses dark text on pale cobalt. Editable fields use a cobalt caret. Keep native scrollbar width with an edge-coloured thumb. Underlines sit .2em below text. Forced colours uses system outlines and native field affordances. Drop decorative art and retain all decision and scale labels. Touch links and controls reserve 44×44px on phones.

## Do’s and don’ts

Use a ring and stop when one documented instruction supports both outcomes. Put each actual source next to the decision it substantiates. Use a straight calibrated scale for a single reporting interval. Keep jurisdiction names in the policy or case they describe. Reserve mono for strings a machine consumes or returns.

Do not suggest that a simulation reached the ledger, a notice was filed, a stale read reflects current state, or that Rulebook can attribute changes made outside its contracts. Avoid signifiers borrowed from official seals, decorative kickers, status dots on environment names, isolated side bars on rounded controls, ornamental grid lines, glass, noise filters, gradient text and stacked dummy sheets. All shipped product text and controls are HTML.
