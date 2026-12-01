# Rulebook · The decision junction

Phase A · Design review · 1 December 2026

| Target | Desktop | Phone |
|---|---|---|
| Recorded case on the landing page | [1440 × 900](../comps/landing-1440.png) | [390 × 844](../comps/landing-390.png) |
| Officer ledger | [1440 × 900](../comps/app-1440.png) | [390 × 844](../comps/app-390.png) |

## The proposition

A compliance officer needs to know how far an instruction reaches. Draw its reach. On a dark ink field, one engraved line divides into two decisions. One branch passes through a ring beside a confirmed freeze. The other reaches a hard stop beside a refused clawback. Give both claims the same size and each its own source.

**What v1 missed.** Three released holds advertise a state an officer can already read in one line. The competing indigo rectangles around the navigation, states, filters and submit button give a signer little sense of priority. A large title coupled to a regular procession of two-column bands gives the landing page an editorial rhythm even when the content is interactive. The cost is clearest on a phone, where six event filters precede the first receipt.

I agree with the critique on the opening case, the ambiguity of the case timestamps and the wasted vertical space. I depart from its treatment of the hero as a violet field lit behind a white card. The dark area now *is the case*. The reader can follow the actual decision through its geometry. The light working surface extends across the rest of the page. I also separate a read time from an indexing claim. The feed supplies a generation timestamp and a last ledger number. Neither establishes the moment an individual event was indexed.

**At thumbnail size** the landing has three masses: an oversized dark claim on porcelain, a midnight plate crossed by a two-ended engraving, and a bright docket across the foot of that plate. In the app, the ink area contracts to the reporting interval between the ledger event and the notice deadline. Reserve the full fork for two actual outcomes. A single receipt gets its terminal or source glyph.

## Scene, sources and material

An evaluator opens a link on a laptop during a meeting. A bright room and a projected screen favour a light surround, dark claim and an isolated dark exhibit that retains its outline in low contrast. An officer works in a lit office with an explorer, an order and a wallet window open together. The app uses a white reading surface, a warmer rail and dock, and a dark strip reserved for the next reporting deadline. The offline replay uses the same light ground for reading and printing. These are three deliberately composed light experiences with local ink fields.

| Source in the supplied board | Decision Rulebook takes |
|---|---|
| Stripe Payments hero and analytics | Show a decision someone can inspect in the first viewport. Give evidence enough width to read its source without magnifying the picture. |
| Stripe performance cards | Put the explanatory drawing directly against its conclusion. Here one case earns the entire exhibit area. |
| TRM vendor exposure review | Connect each finding to the relationship that supports it. The ring has a ledger receipt. The stop has CLI output. |
| TRM hero | Give one piece of meaningful geometry enough uninterrupted ground to be recognised across a room. |
| Linear review and intake | Separate the persistent work list from the operation currently receiving attention. Align the receipt column even when case descriptions vary. |
| Intaglio lines on financial instruments | Several fine contours print as one decisive shape at distance and separate under magnification. The line count is optical. Only the **two destinations** encode data. |

The original register mark survives in cobalt. Its ruled silhouette identifies Rulebook in a tab and on a narrow rail. The new engraving belongs to the case, so the identity can also live on a perfectly quiet account form. Icons, diagram and wordmark can all ship as SVG geometry and selectable HTML text. The four PNGs are review material.

## Colour and contrast

Use opaque sRGB tokens. In the tables, N denotes neutral and B denotes blue. Text can use only the combinations in the contrast matrices. Body, helpers, placeholders and disabled labels share the same contrast floor. A status glyph inherits the foreground of its accompanying word.

| Step | Neutral | Use | Step | Cobalt | Use |
|---|---|---|---|---|---|
| N0 | #FFFFFF | Working sheet, inverse text | B0 | #F1F4FF | Checker settling wash |
| N1 | #FAFAF6 | Operation dock, reference background | B1 | #E4EAFE | Selected filter, selection highlight |
| N2 | #F6F5EF | Landing canvas, rail | B2 | #CAD7FF | Engraving highlight |
| N3 | #EBECE5 | Neutral hover, pressed and disabled surfaces, day groups | B3 | #9EB7FD | Engraving upper midtone |
| N4 | #D6DED7 | 1px content seam | B4 | #6489EF | Engraving intermediate tone |
| N5 | #BDC8C2 | Inset track highlight | B5 | #3B64DE | Engraving inlet |
| N6 | #74857E | Essential field outlines, scrollbar thumb | B6 | #244AC9 | Brand, links, action, caret, outer focus outline |
| N7 | #55655F | Secondary text, placeholders | B7 | #19399E | Action/link hover |
| N8 | #405255 | Body and supporting text | B8 | #112A78 | Action/link press |
| N9 | #294347 | Hover on inverse controls | | | |
| N10 | #14272A | Primary text, inverse control press | | | |
| N11 | #102528 | Evidence field, selected destination, inverse control | | | |

On N11 use **#C0D0CA** for text one step below white, **#ADF2ED** for the confirmed branch and **#F3D79A** for the simulation branch. **#8AA7A2** draws the reporting scale. The ruling within the case header can be N8. The engraved strokes interpolate from cobalt to ice or buff. Keep all changing pigment outside the text boxes. The end ring and stop carry the distinction in monochrome.

Ratios below use WCAG relative sRGB luminance and are rounded to two decimals. Each number is a ratio to 1. “Canvas” means N2, “Porcelain” N1, “Pressed / group” N3, “Selected” B1. The same values apply in the standalone replay.

| Text | White | Porcelain | Canvas | Pressed / group | Selected | Checker wash B0 |
|---|---:|---:|---:|---:|---:|---:|
| Ink N10 | 15.52 | 14.83 | 14.21 | 13.05 | 12.93 | 14.13 |
| Body N8 | 8.22 | 7.85 | 7.52 | 6.91 | 6.85 | 7.48 |
| Secondary N7 | 6.15 | 5.88 | 5.63 | 5.17 | 5.13 | 5.60 |
| Link B6 | 7.25 | 6.93 | 6.63 | 6.09 | 6.04 | 6.60 |
| Link hover B7 | 9.90 | 9.47 | 9.07 | 8.33 | 8.25 | 9.02 |
| Link pressed B8 | 12.91 | 12.34 | 11.82 | 10.86 | 10.76 | 11.76 |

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
Routine closed, authorized, released and refunded records use normal body text on the sheet. Active holds, policy refusals, outstanding signatures, technical failures and overdue drafts earn a semantic tint. Use the ink and tint in the same table row. A destructive confirmation can invert its pair with white text on error ink (8.58). The secondary destructive button uses error ink on white or its own tint. The 1px N6 field boundary is 3.89 against white and 3.56 against the canvas. Quiet separators carry no essential state.

## Type

**Manrope** gives the display and case amounts open, almost circular counters against a compact lowercase. **Public Sans** gives authority names, UI and long-form reading a more open rhythm at 14–16px. **IBM Plex Mono** stays regular and belongs to machine strings. Use the Latin variable builds of the two sans families and the Latin 400 mono subset via `next/font/google`. Fallbacks are system-ui and ui-monospace. Sizes below are CSS pixels. Set body to 1rem and scale text with the reader’s default font size.

| Role | Desktop size / leading | Phone size / leading | Weight | Tracking |
|---|---|---|---:|---:|
| Claim, Manrope | 78 / 84 | 42 / 47, 36 / 41 at 320 | 650 | −.036em |
| Workspace title | 48 / 54 | 38 / 44 | 620 | −.030em |
| Main narrative heading | 42 / 48 | 32 / 38 | 630 | −.028em |
| Plate heading, two equal outcomes | 32 / 39 | 22 / 27 | 630 | −.026em |
| Reference heading / operation form | 28 / 35 | 24 / 30 | 620 | −.025em |
| Subhead / activity | 24 / 31 | 22 / 28 | 640 | −.022em |
| Hero paragraph | 20 / 30 | 16 / 24 | 400 | 0 |
| App base, field value and record decision | 16 / 23 | 16 / 23 | 400 / 600 | 0 |
| Authority and button label | 14 / 21 and 15 / 20 | Same | 400 / 600 | 0 |
| Provenance, field helper and absolute time | 13 / 19 | 13 / 19 | 400 / 500 | 0 |
| Scale annotation, environment and inline code | 12 / 17 minimum | 12 / 18 minimum | 500 / mono 400 | 0 |

Neither sans needs an optical-size axis. Choose its cut by role and apply the tracking above at the actual size. Set `font-optical-sizing:auto` for capable fallback faces, `font-synthesis:none` for all faces. Use lining tabular figures for case numbers, amounts, deadlines, clock labels and comparable dates. A shaping check of the real fonts gave all ten tabular digits the same advance within each face. Keep prose numbers proportional. Separate a quantity from its unit with a nonbreaking space. Give a multi-part duration one unbroken text span. Prose measure is 34em. Source addresses, order hashes, contract calls, rule keys, error symbols, CLI and JSON use mono. “You”, “then”, “refused”, “All cases”, placeholders naming an action, and “Pending” use Public Sans.

## Geometry and material

| Level | Where | Edges and elevation |
|---|---|---|
| Canvas | Landing, rail, ledger, reference sections | Opaque flat fills, zero shadow. One N4 rule between areas with a real change of function. Flush list rows have square corners. |
| Working sheet | Hero and replay decision exhibit | 16px outer radius; one shadow stack `0 2px 4px rgb(16 37 40 / .06), 0 14px 32px -8px rgb(16 37 40 / .18)`. Dark proof and white docket are two fills clipped by the **same** perimeter. The white edge is the highlight. |
| Working sheet, seated | Notice clock, checker, tables, forms | 14px clock radius, 12px checker radius. Either use contrasting fill alone or a 1px N4 outline on a white inset. The ledger and desktop dock use their shared seam, with no enclosing card. Recent operations in Escrow are plain rows. |
| Overlay | Open mobile section list, genuine floating menu | 12px radius. `0 2px 6px rgb(16 37 40 / .10), 0 18px 44px -10px rgb(16 37 40 / .24)`. No perimeter stroke beneath the shadow. Use an outline when forced colours suppress shadows. |

A freestanding button or field has 8px corners, a small chip 6px, status inset 4px. For concentric nested edges, outer radius equals inner radius plus the gap. A 16px outer edge inset by 8px gives an 8px inner edge. At 24px content padding, independent fields keep their own 8px radius. No side bars on rounded objects, grid overlays, foil textures, picture grain or backdrop filters. Reserve 1px for separators, 1.5px for field interaction outlines, 2px for selected/focus structure. The visual scale in the engraving may exceed these UI weights.

**Space.** 2, 4, 8, 12, 16, 20, 24, 32, 48, 64, 80, 96px. Use 2 for optical adjustments, 4 between a source and its date, 8 within control groups, 12 between control and explanation, 24 for panel padding, 32 between work areas and 64–96 between landing chapters. Compact sheets use 16px padding at ≤600. Desktop forms have 24px padding on all sides. The app root is 16px. Only named secondary roles get smaller.

**Density.** An ordinary row is 62px on desktop, with a 16/23 decision and a 14/21 description, and its own two-line evidence cell. Let inline operations, source notes and translated text grow the row. On mobile budget 96–116px for an ordinary entry including its 44px evidence link. Rows may grow with 200% text, a different locale or long sources. Desktop controls are 40–44px, primary actions 46–50px. Every independent touch target is at least 44×44px at phone widths, including “All”, copy, hashes, selectors and disclosure affordances. Space adjacent hit boxes so they cannot overlap.

## Landing

At **1440×900**, use 64px outer margins, an 80px navigation track, a roughly 500px claim and a 770px case exhibit. Its left edge sits at x606, top near y124. Balance the first line of the heading against the case number. Set the claim on three lines, with “case authority.” together. The lower edge of the exhibit is a white strip that belongs to the same sheet. At **390×844**, the claim becomes two lines, the wallet prerequisite sits beside the CTA and the exhibit starts around y348. Both decisions, their sources and the deadline fit before y742. The read link comes immediately after the docket. At 320, allow another headline line, use 12px outside the plate and 56–70px for the engraving track. Keep the source text as HTML at its native size. Never scale down a desktop image to fit the phone.

**How to draw the junction.** Allocate the left 49–52% of the ink area to the engraving at desktop, about 30–34% on the phone. Set the case title and recording label in the masthead, followed by “FIU instruction” inside the record. A group of fine contours enters horizontally and divides once. Curves settle to horizontal for the final 20px. Upper terminal is an open ring of 16–18px diameter at desktop, 10–12px on mobile. Lower terminal is a vertical 16–18px stop of equal optical mass. Align each terminal with the optical middle of its decision title. Start at 9–11 contours per branch on desktop, 5–7 on phones, 1–1.35px strokes. Thin the count before reducing the gap below 2px at 1×. Draw both paths in one inline SVG, with a `viewBox` that changes on narrow screens. The adjacent labelled decisions supply the accessible equivalent. The number and thickness of contours encode no amount, probability or elapsed time.

**The evidence contract.** Pin the historical exhibit to case **1796033914**, holder `GATP…H4YG` and the recorded FIU instruction. The selection is deliberate and independent of the latest watcher poll.

| Visible decision | Source and selection | Where the reader goes |
|---|---|---|
| 900 RBK frozen | Recorded `frozen` event for this case, account and transaction, ledger **6,002,077**, **30 Nov 2026 10:20:30 UTC**. The 900 RBK is the recorded balance. | Transaction `85b4c4…7225` opens the existing full testnet transaction URL. The separate two-signer trustline revoke has its own explorer link in Freeze receipt. |
| Clawback refused | Recorded Stellar CLI run under that same case. `AuthorityNotPermitted`, contract error 5. No burn was submitted. Never synthesize an event or search the ledger for the refusal. | The code and arrow open `/replay.html#burn` and its raw CLI evidence. |
| Draft notice due | Match the recorded freeze notice by originating event, case and account. Occurrence plus its **24-hour** window gives **1 Dec 2026 10:20:30 UTC**. Recipients for this FIU instruction are CBN and NFIU. Rule 26.18.4 and Schedule 7. | Make the deadline an accessible link to `#notice` in the replay. “Read the recorded case” opens the full account from its beginning. |

Use the existing archived exhibit if the active feed rolls over, is unavailable or contains another deployment. The label “Recorded · Stellar Testnet” persists. Display no current-balance or present-tense hold claim for these archived values. Keep the actual feed’s sample, selected account and its receipts with the independent-holds section. Keep its watcher source, most recent ledger, timestamp, gap or unavailable indication and contract inspection link there. The recorded exhibit, feed preview and operational workspace refer to different kinds of evidence. [Recorded exhibits](../../apps/dashboard/public/replay.html) · [Archived feed](../../deployments/testnet-feed.json) · [Issuer limitations](../../README.md)

**Page sequence**

1. **Hero.** “Tie asset freezes to case authority.” One primary route into the existing wallet workspace. The cobalt action, Freighter prerequisite and inspectable evidence share the viewport. Preserve the header app link and all four original section anchors.
2. **Governance.** Three unboxed statements of unequal width. Give the middle statement the longest measure. Keep the 2-of-3 admin’s officer allowlist, the two issuer signers’ full revoke, their power to change trustline flags outside Rulebook and the watcher’s inability to attribute those changes. At ≤900px change to a list, each heading alongside its explanation, then above it at phone width.
3. **Authority check, `#check`.** This is the largest interactive section. Group the authority and jurisdiction controls; align the selected action with the verdict on the same row on desktop. Follow the verdict immediately with rule clause, legal source and checked date from the chosen rule set. On phones use source order selection → verdict → citation. State that this reads rule data and submits no transaction. Keep all actions including escrow seizure and the deployed, pending, permitted and refused paths.
4. **Two independent holds, `#case`.** Give each case a labelled horizontal track. Five columns correspond to the existing sequence: first hold begins; second hold begins; attempted burn refused; first hold ends; final hold ends and the cases close. Under the refusal, both hold tracks continue uninterrupted. A bracket beneath the final interval identifies when authorization returns. At phone widths transpose the axes into five vertical stops and two named hold tracks with words such as “in force” and “released”. Use the existing ordered-list descriptions as the accessible reading order. The five-step example explains a mechanism; only attach a real case ID or receipt when it matches the depicted authority, action **and** account.
5. **Escrow.** A compact reference with the existing state/signer/condition table. Keep the seven-day bound, exact attestation, expiry, stored seller and single-trade seizure conditions. No additional giant headline.
6. **Jurisdiction data, `#rules`.** “Countries are data, not code.” Line up the deployment state, published authorities, deadlines and dates. Keep Ghana pending, Nigeria deployed, and the instructions for another jurisdiction. Put the existing raw example under “Inspect rule-set JSON”. A null field reads “Pending operating rules”.
7. **Deployment inventory, `#chain`.** Columns are Deployment item, Role and Address. The admin row is a multisig account. Keep the full explorer destination and expose the complete identifier through a native disclosure available to touch and keyboard users. The first column stays distinct from the address even when the rows stack.
8. **Close.** Give “Available on testnet” and **“Not built”** equal heading size and contrast. Preserve every list item, including the demo grant, mocked identity checks, actual filing, custody, audits and mainnet. Finish on one surface. Put a normal-sized “Open the testnet workspace” action and a link to the recorded case near these limits. Put GitHub and **“Testnet demo. Nothing here is production-ready.”** in the same closing area.

## Issuer workspace

**Desktop, ≥1200px.** A warm 176–184px rail carries the mark, exactly Ledger, Escrow and Rule sets, and the environment at its foot. Select a destination with a full ink fill and heavier text. The 56–60px crossbar shows the source ledger, dated feed generation time and actual signer/role. The Ledger heading opens directly onto the next notice. A 320–386px dock at the right shares a seam with the working area. Its single submit button belongs to its form. Filters sit inside Case activity. Use labelled case/account inputs and an inline event selection. Give the evidence column at least 195px. A row can yield room to a long authority by wrapping; never ellipsize its decision away.

**Tablet, 768–1199px.** Keep an identifiable 144–164px navigation rail while the remaining reading width is ≥560px. Collapse the dock into the existing operation disclosure below the deadline. Fold filters as soon as they would push evidence off-screen. Put source beneath outcome when the list container falls below 640px. Switch to the horizontal phone navigation when the rail would leave less than 560px. No icon-only destinations or new views.

**Phone.** Brand and environment share the first row. All three text tabs occupy the next. The top utility row can wrap ledger/freshness separately from signer and role. Then Ledger, next notice, operation disclosure, Case activity with a 44px Filters button, and the first receipt. “Filters” names any active selection, for example “Filters · Frozen”; preserve account and case selection in the disclosure summary or its accessible description. In the 390 comp the first record finishes near y650. At 320 stack the hash beneath its descriptive timestamp when necessary. Keep mobile section selections, focus restoration, the wallet chip, no-wallet gate, and the single primary affordance at each width.

**Feed and clock.** Use `feed.last_ledger` for ledger identity, `generated_at` for the feed timestamp and `read_at` for existing due/overdue calculations. Expose date and UTC when a time could be read as today. Show existing snapshot, stale, unavailable and coverage-gap indications next to this provenance. An older feed remains inspectable with its source stated.

The notice band takes the earliest outstanding draft under the existing ordering and carries the real queue length. Show its absolute UTC deadline, case and mandatory/conditional recipients. The compact ruler uses only `occurred_at`, `deadline` and `generated_at`. First tick is the ledger event; the end cap is the deadline. A solid point labelled “Feed” locates the time of the feed used for this display. For the pictured draft the interval runs from 30 Nov 10:18:40 to 1 Dec 10:18:40 UTC. The feed was generated at 19:12:16 UTC on 30 Nov, **37.06%** through that interval. The point is a read reference. The textual due state always comes from the current request. Display the existing relative due wording with the absolute time in the expanded queue and its accessible summary. With no deadline, a pending rule, a missing occurrence, an invalid interval, or an out-of-range generation time, omit the inapplicable geometry. Preserve “Without delay”. With an overdue draft, say **Overdue** and give its absolute deadline, even if the feed point lands earlier on the ruler. Always keep the difference between CBN and “NFIU if relevant”.

Opening the queue reveals existing drafts in deadline order. If more than five exist, show five with “Show all 10” using the actual total. This is a local disclosure of records already in memory. All ten keep the existing copy-draft and legal-source controls. Preserve submission states and filtering for submitted/submitted-late drafts. An empty queue in a known feed says “No notices open”.

**Ledger and cases.** Keep the current chronology, event groups, officer gates and inline actions. In a case row, pair the current state with the case ID. Under it show authority, order hash and officer. Across from it, “Opened 19:10:05 UTC” identifies what happened at that time, and its adjacent transaction is the **opening** receipt. “Opened” filters case openings regardless of current state. Explain that in the filter’s accessible description. Other entries use action time, ledger and transaction. A seized trade uses its own glyph and burned quantity. Show remaining hold count, other-trades scope and notice links where they exist. Fold long supporting detail beneath a named row disclosure on phones, with the decision, authority, source type and receipt always visible. A day group is based on the row’s own UTC time.

The desk comps use the owner’s saved working feed as of **30 Nov 2026 19:12:16.069 UTC**, ledger **6,008,457**. “29 deployment events” counts feed actions; cases are additional records in the list. Case **1796065797** is closed. It opened at 19:10:05 UTC under a court order, tx `bb4ccc…bf75`. The next pictured cases have opening receipts `861dfe…da6c` and `c42320…5618`. Trade 8’s seizure burned 1 RBK under case 1796056048 in ledger 6,006,486, tx `9ba53f…a99f`. These dates are the historical frame of the comp. The build consumes the actual feed. Use six leading and four trailing hash characters with one ellipsis. Keep the full address/hash in its existing destination. [Working feed](../../data/feed.json) · [Record construction](../../apps/dashboard/app/app/console.tsx) · [Feed fields](../../apps/dashboard/lib/feed.ts)

**Escrow.** Keep account readiness, the open-trade operation, attest/release, refund-after-expiry, case selection for seizure and every current gate. Present trades as rows with right-aligned quantities, at least 20px between amount and expiry, machine-address links, state word and actions. Handle seven-decimal source precision through the existing formatter. Give Expiry the recorded UTC expiry for a settled trade. Its status column already says Released, Refunded or Seized. At tight container widths each row becomes a labelled record. Place recent operations as siblings of the trades, sharing the activity-row component.

**Rule sets.** The active jurisdiction is data in the view. Keep cited source titles, clauses, dates, deployed/pending state, conditional recipients and identity requirements together. An ordinary sentence in a pending entry uses the text face. Put only its real JSON in the mono disclosure. Preserve the current rule data and any officer operation available from this destination.

## Replay

Open with “One order. Two decisions.” In the next sentence identify case 1796033914 and the FIU instruction. Show a compact two-branch summary and the draft deadline **above** the exhibit switcher so a reader arriving at Freeze can already understand the refused burn. At phone width place the facts before narrative and explorer links. This is a recorded example with UTC dates, not a current-balance view.

Keep `#freeze`, `#burn`, `#notice`, the stable case identifier, `aria-current="step"` and a focusable `main#case`. Each stage inspects the matching source. Freeze presents 900 RBK, the holder, authority, time, ledger and both distinct explorer links. Burn presents simulation, named error, assertion link and raw CLI disclosure. Notice presents the original recipients, exact UTC deadline, citation and full JSON disclosure. A skip or unrecognised fragment leaves the current stage intact. Keep the CBN §37.3 link in case content and the exact testnet disclaimer in the footer.

Deliver one HTML document with inline SVG/CSS/JS and Latin WOFF2 subsets embedded as data URIs with OFL notices. Use Public Sans for the replay titles as well as body, and IBM Plex Mono 400 for the machine values. That gives the offline reader the same metrics for records and lets the two-face file stay small. Disable synthetic weights. Print all three stages and their evidence in document order, with dark ink on white and actionable source text. Preserve outbound links for deliberate activation. Opening the file offline must make zero automatic network requests.

## Controls, icons and browser surfaces

| Component | Rest, selection and interaction |
|---|---|
| Primary | B6 fill, white label, 8px corners, 16px horizontal padding. B7 on hover, B8 during press. Pointer-down moves the face 1px inside the same hit box. The width of the signing control stays stable while its status changes. |
| Secondary and ghost | N10 text on white/canvas. A secondary control gets a 1px N6 outline. Ghost relies on space and its label. Hover N3. On press keep N3, strengthen label/outline to N10 and apply the same 1px physical response. Dark navigation reverses to white on N11, hover N9 and press N10. |
| Destructive | Name the actual operation and affected asset/trade. Error ink on its own tint on hover; pressed state uses white on error ink. Preserve the existing review, simulation and wallet signing path. Policy refusal has its own rust tone and stop glyph. |
| Text, select and textarea | Persistent label and appropriate example. 12px inline padding, 8px corners, N6 outline. Accent caret, no coloured glow. Keep the actual select and native picker. Draw the 16px chevron 12px from the end with 36px end padding. Restore native appearance in forced colours. Textarea has three visible lines, grows for pasted lines when supported and keeps vertical resizing on desktop. |
| Chips and event segments | Plain sober labels in a single logical group, with 4px between targets. Active gets the complete B1 fill, B6 label and heavier weight. Press temporarily adds a full inset B6 outline and a 1px positional response. Keep `aria-pressed`. The tablist uses its own `aria-selected` semantics, arrow keys, Home and End. |
| Disclosure and filter | Use the full named heading as the hit target, chevron in its own grid column. An open disclosure points up. A closed filter displays active selections. Closing returns focus to the opener when focus would otherwise be hidden. The workspace’s explicit operation launch focuses its first editable field and retains it through refresh. |
| Address, amount and sources | Short addresses and hashes keep their full destinations. Use the existing precision and verified identifier. Give the source word or identifier plus its arrow **one** accessible name. Allow long raw values to break inside their reading area. Group digits and units in amounts and durations. |
| Wallet | Keep signer and role together in the utility row. Show “Checking wallet”, “Freighter not found”, “Wallet disconnected”, testnet signer or wrong-network state from the existing gate. The environment is text and the same network glyph, with no activity dot. Use at most one primary Get/Connect action at any width. |

**Glyph family.** Hand-authored inline SVG with 20×20 optical masters, render at 18–20px with a 1.5px stroke, round joins and consistent caps. The compact 14×14 master uses the same 1.5px rendered stroke; simplify its external arrow to a corner, shaft and open square. Draw on half-pixel centres where the raster needs it, then check at 1×. Align inline evidence glyphs about .08em below the text baseline, 6px from the identifier. Source glyphs distinguish a case document, ledger event, two-ended rule junction, simulation stop and draft clock. Seizure gets a separated trade glyph, release an opening and check, frozen a hold symbol. Words carry every distinction. Keep SVGs inside labels decorative to assistive technology.

**Focus and selection.** One recipe across all three surfaces: 2px white isolation gap followed by a 3px B6 perimeter, 2px external offset from the control where possible. Use the same two strokes over dark surfaces. Ensure container overflow and sticky headers cannot clip the outer ring or obscure focused content. Selection fill B1, text N10. Within inputs use the B6 caret. Deep ink text is never an editable field. Underline source links at .18em with 1px thickness; raise to 2px on hover or focus with no layout shift. Show inline links through an underline at rest even if an arrow also appears. Use N6 thumbs on N2 tracks with native scrollbar width and keyboard scrolling. Give the operation dock room at its edge; use `scrollbar-gutter:stable` only where the scrollbar would change the field measure.

In forced colours, suppress artwork backgrounds, shadows and duplicated ornamental layers; reveal no pseudo-element over text. Use Canvas, CanvasText, LinkText, ButtonText and Highlight. Give selected items a 2px solid full perimeter and heavier label; give keyboard focus an **external** 3px dashed Highlight outline with 3px clearance. The current replay step also has an underline and its programmatic step state. Let the system draw native controls, selection and scrollbars. When graphical strokes disappear, all decisions, times and labels still read correctly.

## Motion and operation states

**The one authored moment** belongs to the rule checker. On an explicit change that produces a different verdict, update the verdict, reason and accessible status immediately. In a small fixed diagram next to that verdict, extend the last **18px** of the selected branch to its ring/stop over **220ms** with `cubic-bezier(.16,1,.3,1)`. Let a background wash in the evidence area resolve from B0 to white during the same interval; place it behind the text. The dark link and source remain fully visible. Apply the final state immediately on keyboard activation, rapid reversals, reduced motion and forced colours. No orchestration library, playback on page load, polling animation or delayed legal result.

| Interaction | Timing and intention |
|---|---|
| Hover | Hover-capable pointers only. Fill/colour changes over 100ms, ease-out. Source underline changes immediately. |
| Press / release | Down 1px over 70ms, release over 100ms with the same ease-out. Use on enabled buttons, chips, ghost and secondary actions. Keep disabled, keyboard and reduced-motion controls static. |
| Focus / tab switch | Immediate. Preserve scroll position and active field across the five-second data refresh. |
| Panel open / close | Commit expanded state and enable its controls immediately. Optional inner content travels 3px to rest over 150ms; reverse over 90ms for pointer close. No layout animation over a focused field. When supporting CSS is unavailable, native disclosure with immediate layout is the correct fallback. |
| Status / dismissal | Replace local status text immediately. Leave durable receipts in place. Copy confirmation can temporarily replace the existing copy label for 1.5s without stealing focus. Keep errors and confirmations relevant to a transaction at the originating operation. |
| Reduced motion | Final geometry on the first frame, static indicators, no transforms, auto-scroll or press movement. Network events never initiate animation. |

| State | What the officer sees and can do |
|---|---|
| Loading | Real navigation and heading, reserved receipt and form space, plain status “Reading case activity…” or “Checking Freighter…”. Show the recorded landing case independently. No placeholder quantities or fake case rows. |
| Empty vs unavailable | For no filter matches, show the active filters and **Clear filters**. For a known empty deployment, show “No case activity recorded” and point to the existing case form if eligible. A missing/unreadable feed says what could not be read and retains the snapshot/source indication where available. |
| Local input error | Associate the existing validation result with its field via `aria-invalid` and `aria-describedby`. Keep the pasted list and other inputs. Focus the first invalid field after the explicit submission attempt. |
| Simulating / signature / submission | Reuse the existing in-flight operation and stage. Keep its name, case when known, signer and local message in a reserved slot under the initiating control. “Checking the contract”, “Awaiting your signature in Freighter”, “Submitting to Stellar Testnet”, “Awaiting ledger confirmation”. Preserve one write at a time. For a server-signed demo action, identify the demo service instead. |
| Confirmed | Local “Confirmed”; ledger and transaction when supplied. While the feed catches up, keep the existing local receipt and deduplication behaviour. An opened-and-closed case still identifies the opening transaction by name. |
| Refused | Rust stop symbol, “Refused in simulation”, named error and applicable rule. Show the existing wording about no signature/submission when supported. Provide the rule evidence on the spot. |
| Decline / RPC error / chain failure / unknown confirmation | Wallet decline belongs to the signing step and retains the form. Explain a read/network error where it occurred. A failed on-chain transaction shows its hash. A confirmation timeout with a hash reads **Confirmation pending · Inspect transaction**. A hash alone cannot distinguish these last two cases. Preserve the existing error and the reported failure reason; never auto-retry a write. |
| Wallet missing / disconnected / wrong network | Distinguish install from connect. On wrong network name the actual network and direct the user to Stellar Testnet. Keep read-only views available and all existing write gates in force. |
| Assistive technology | A single polite live region announces an operation stage. Its stable visible counterpart stays at the initiating control, including inline operations. Immediate validation/failure uses an associated error; avoid two simultaneous announcements of the same event. |

The existing operation runner already knows the transient stage. A presentation-only origin key can associate its display with a specific form or inline action. Freeze that association for the operation’s lifetime, including switching tabs and completing a feed refresh. Display distinct timeout/confirmed-failure wording from the existing reasons that originate in the submitter, including at the screen-reader announcement. Do not infer a successful write from a local display state or introduce a contract call to resolve ambiguity. [Existing stages](../../apps/dashboard/app/app/console.tsx) · [Existing confirmation outcomes](../../apps/dashboard/lib/stellar.ts)

## Critique disposition and build acceptance

| Cause or finding | Design decision and acceptance check |
|---|---|
| 1 · Least interesting fact leads | Pin case 1796033914. At both hero widths identify the FIU instruction, confirmed freeze and refused simulation before scrolling. Exactly one on-chain proof for the two decisions. Operational freshness moves with the actual feed. |
| 2 · Finding work crowds out doing it | Put the next deadline directly below Ledger. Fold phone filters. Two-line 62px ordinary records separate current state and opening time. A keyboard user can inspect all ten available drafts. |
| 3 · Light and sheet are unrelated | The exhibit itself is the ink field. Its engraving terminates at the two actual outcomes. The only raised object is the entire exhibit including its docket; no unrelated background lighting. |
| 4 · Uniform landing bands | Give the checker and two-hold diagram narrative space. Escrow and deployment remain compact tables. Raw jurisdiction JSON is disclosed. Show the actual expiry on settled trades and allow full deployment IDs to be inspected on touch. |
| 5 · Typography, badges and icons compete | Manrope varies scale by task, Public Sans separates decision, authority and source. Routine outcomes are words. A 14px optical icon master replaces tiny scaled-down external marks. |
| 6 · Signing state and uncertainty go missing | Show the existing operation stage locally and keep its receipt in the ledger. Distinguish a requested signature, declined signature, contract refusal, confirmed failure and unknown confirmation. A loading frame reserves space. Filtered and unavailable states give different explanations. |
| 7 · Controls and browser finish | A native picker carries a house chevron. Textareas expand. All independent phone actions have 44px targets. Selection, caret, scrollbars, focus, reduced motion and system colours have explicit treatments. |
| 8 · Replay conceals the second decision | Read both outcomes and the deadline up front; use fragments to inspect evidence. Preserve case ID, skip link, original payloads, print output and offline use. |
| 9 · Last CTA reads like an ad | Link the decision to enter the workspace directly to the honest capability lists. Use a normal button with replay, source and disclaimer in the same area. |
| One-sided bars and redundant kickers | Full selected fill and text, actual headings only. Attach state to its record. No tab bar, side stripe or redundant panel masthead. Date groups label a set of events. |
| Mono prose, nested panels, radius | Mono only for actual machine values. Recent operations are sibling rows. Large surfaces 12–16px, with independent 8px controls. |
| App base / panel padding | App base 16px. Main panel/dock padding 24px, compact exception 16px at ≤600. Dense rows and the toolbar have separately specified insets. |
| Three focus treatments | One two-colour focus token and one forced-colours override shared with replay. Test rails, links, tabs, wallet controls, forms and disclosures. |
| Incomplete press / missing wide utility | Define interaction states for all control variants. Where the current button uses `.btn.wide`, explicitly set its inline size to 100% of its form track. |
| Unused rail token / replay drift | Retire `rail-line`; the rail uses the standard N4 boundary. Keep one canonical map of tokens and mirror its used subset as literal values in the offline file. Verify foreground, fill, focus, type sizes and radii against that map. |

### What the comparisons changed

The first image-generation pass carried the evidence but still had poster-sized UI. Its desktop seizure row even inherited a closed-case state. Its phone landing added a spurious link and compressed the evidence into a miniature desktop landscape. Those drafts were rejected. I set the paper, case plate, form and real records to measured desktop and phone artboards, then used those as input to a second image-generation pass.

| Final at native scale | Reference beside it | Correction retained in the final |
|---|---|---|
| Landing 1440×900 | Stripe product hero and TRM hero | The claim has a complete reading column. A broader engraved junction occupies the left half of the dark exhibit. Sources align exclusively with their own terminus. The signer limitation retains a full-length column. |
| Ledger 1440×900 | Stripe analytics and TRM findings | The weakest first pass was the list of oversized fields above four overly tall records. The new time ruler earns its space with actual timestamps. Filters now occupy a short toolbar, leaving room for six records. Seizure carries its burned amount. |
| Landing 390×844 | 390px native crops of Stripe’s purchase sheet and TRM’s diagram | Recompose on a real phone artboard, simplify the curves and retain full-size source text. Inspect either decision before the footer docket. |
| Ledger 390×844 | 390px native crops of Linear review and Stripe analytics | Expose the conditional recipient and the opening receipt beside its event. Collapse the filters. Preserve the source link and opened time for each of the first two cases. |

All comparison boards used 1:1 pixels before shrinking the combined board for overview. Phone references are crops of the supplied desktop images; they support a local density comparison only. At 2×, I inspected the circle/stop against the decision baseline, the event rows against their evidence column, chevrons, external arrows and the plate-to-docket corners. The diagram reads in monochrome. The small linked arrows are still the least even part of the generated pixels. Build them from the optical SVG master. The comp specifies their placement; the token table specifies their weight.

**Build boundary.** These comps define the visual target at the specified dimensions. The gradients belong only to the drawn paths. Slight luminance variation in generated paper, softened text edges and small variations in mark geometry are raster artefacts. Build flat fields, real text and the existing mark. Keep recorded copy, amounts and identifiers tied to the source. No image asset or npm dependency is necessary.

**Phase B checks.** Review the built pages at 320, 390, 768, 1100 and 1440px, at 200% text size, by keyboard, in forced colours and with reduced motion. Inspect each stage in the originating control through a refresh, exercise null/overdue/without-delay notice layouts, and verify every view, route, link, error path and wallet gate against v1. Compare offline exhibits, deliberate external links, print-all content and zero automatic network requests over `file://`. The static comps establish the layout and colour targets. Functional and accessibility acceptance belong to the HTML build.
