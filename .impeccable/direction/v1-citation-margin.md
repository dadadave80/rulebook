# Rulebook design direction — The citation margin

## 1. Thesis

**Put the evidence beside the decision.** Every consequential action gets a plain-language outcome and a narrow margin showing what supports it. This rules out both the current enforcement imagery and the generic enterprise dashboard of summary cards, activity charts and unexplained status lights.

The visual signature is a fine vertical rule separating an outcome from its source. It appears beside a testnet account on the landing page, beside a transaction in the ledger, and beside the evidence in the replay. On a phone, the source moves directly below the outcome and keeps its left rule.

Here is the system applied to **one recorded case**. These three rows deserve equal typographic weight and different evidence labels.

| Decision | Citation margin |
|---|---|
| **900 RBK frozen** · `GATP…H4YG` · Case `1796033914` | **Ledger event** · FIU instruction · Ledger `6,002,077` · 30 Nov 2026, 10:20:30 UTC · Inspect transaction |
| **Clawback refused** · Same case and authority | **CLI simulation** · `AuthorityNotPermitted` · `Error(Contract, #5)` · Refused before submission |
| **Notice drafted** · CBN and NFIU | **Watcher draft** · `26.18.4; Schedule 7` · Due 1 Dec 2026, 10:20:30 UTC · Officer review required |

That distinction is the reason to buy into the product idea. An officer can explain what happened, what the contract prevented, and what still requires human action.

## 2. References

| Reference | What Rulebook borrows |
|---|---|
| **Stripe Disputes** | A reviewer starts with the reason, deadline and available action. Apply that order to a notice and to a trade awaiting action. Put the deadline at the point of work. [Stripe’s dispute review guidance](https://docs.stripe.com/disputes/responding) |
| **IBM Carbon data tables** | Filters belong to the collection. An action on one record belongs to that row, with room for its form to expand. Use that discipline for case filters, clawback amounts and the seizure case picker. [Carbon data table guidance](https://carbondesignsystem.com/components/data-table/usage/) |
| **Edward Tufte’s sidenotes** | Keep supporting material within the reader’s line of sight. Borrow the alignment and proximity of a sidenote. At narrow widths, keep the evidence visible in reading order. [Tufte CSS](https://edwardtufte.github.io/tufte-css/) |

## 3. Intent by surface

| Surface | First impression | What the person should be able to do |
|---|---|---|
| **Landing** | An issuer can see precisely where an officer’s authority ends. A real watcher record occupies the first viewport. | Inspect an account, try the authority check, read a recorded case or enter the wallet app. |
| **App** | A working compliance desk. The active environment, signer, available action and source of the data are legible at a glance. | Open a case, act on a specific hold or trade, understand a refusal and copy a notice draft without losing context. |
| **Replay** | A case brief someone could forward to a second reviewer. | Read the freeze receipt, inspect the refused burn and reconcile the draft deadline offline. |

## 4. Design tokens

### Colour

**One light scheme.** Warm off-white around the work, white for records and fields, near-black text, and a deep violet for navigation, actions and source links. Status colours occupy small, labelled areas. The app’s action panel is white.

The four neutral surfaces below are also the complete set of backgrounds for ordinary text. Values are computed WCAG sRGB contrast ratios, rounded to two decimals. Every listed text combination clears 4.5:1, including captions, placeholders and disabled labels. [WCAG contrast calculation](https://www.w3.org/WAI/WCAG22/Understanding/contrast-minimum.html)

| Text token and use | Sheet `#FFFFFF` | Canvas `#F8F7F4` | Well `#EFEEF2` | Selected `#EEE9F5` |
|---|---:|---:|---:|---:|
| Ink `#231F2B` · headings, outcomes, field values | 16.12 | 15.05 | 13.96 | 13.52 |
| Body `#45414D` · prose, notes, secondary values | 9.92 | 9.26 | 8.59 | 8.32 |
| Muted `#605C67` · metadata, placeholders, disabled labels | 6.51 | 6.08 | 5.64 | 5.46 |
| Accent `#533A78` · links, selection, wordmark detail | 9.36 | 8.73 | 8.10 | 7.85 |

Use **Sheet** for the header, inputs, evidence records and work panels. Use **Canvas** for the page ground, **Well** for table heads, code, neutral badges and disabled controls, and **Selected** for selected choices and text selection. Links in running text are underlined.

| Semantic role | Foreground | Wash | On wash | On white | Required visible cue |
|---|---|---|---:|---:|---|
| Frozen / hold in force | `#284E77` | `#EAF1F8` | 7.54 | 8.58 | Pause bars and explicit hold state |
| Released / permitted | `#185846` | `#E7F3ED` | 7.31 | 8.32 | Check and the actual verb |
| Refused / error | `#8D2839` | `#FAECEF` | 7.34 | 8.42 | Barred circle for refusal, alert triangle for failure, distinct text |
| Pending / due soon | `#69501C` | `#F8F1DE` | 6.74 | 7.60 | Clock and specific wording |
| Overdue | `#792C12` | `#FCEDE4` | 8.42 | 9.62 | Clock with exclamation and “Overdue by …” |

Keep text within a semantic wash in its matched foreground. Put supporting notes, links and code on the adjacent white record. Ordinary recorded events such as “Closed” or “Seized” use neutral ink. A successful seizure is a recorded disposition and needs no celebratory green.

| Remaining token | Value and rule |
|---|---|
| Primary fill | White text on default `#533A78` **9.36:1**, hover `#432C64` **11.78:1**, pressed `#322149` **14.49:1**. |
| Destructive fill | White text on default `#8D2839` **8.42:1**, hover `#721C2C` **10.95:1**, pressed `#591523` **13.49:1**. |
| Divider | `#D9D5DC`, 1px. For grouping, table rules and the citation margin. Meaningful boundaries use the stronger edge. |
| Control edge | `#827B89`, 1px. On Sheet, Canvas, Well and Selected it measures **4.08, 3.81, 3.53 and 3.42:1** respectively. |
| Focus | 2px white separation and a 2px solid `#533A78` outer outline. The outer ring reaches at least **7.85:1** on the four neutral surfaces and **8.16:1** on the semantic washes. Respect system focus colours in forced-colours mode. |

### Typography

**Spectral** gives the public-facing question and the recorded case a recognisable editorial voice. **Source Sans 3** carries the whole operating interface, including its headings. **IBM Plex Mono** identifies values someone may need to compare or copy. Use `Georgia, serif`, `system-ui, sans-serif` and `ui-monospace, monospace` as the respective fallbacks.

Sizes below are CSS-pixel equivalents at a 16px root. Implement sizes in `rem` and line heights as unitless ratios. Size pairs are size/line height.

| Role | Face and weight | Desktop | Phone | Tracking |
|---|---|---:|---:|---:|
| Landing headline | Spectral 500 | 64/68 | 40/44 | −0.03em |
| Replay title / landing section | Spectral 500 | 44/50 | 32/38 | −0.025em |
| App page title | Source Sans 3 600 | 30/36 | 26/32 | −0.02em |
| Panel heading / wordmark | Source Sans 3 600 | 22/28 | 22/28 | −0.015em |
| Intro | Source Sans 3 400 | 20/30 | 18/27 | 0 |
| Reading text | Source Sans 3 400 | 16/25 | 16/25 | 0 |
| UI, rows, fields, buttons | Source Sans 3 400 / 600 | 15/22 | 16/24 | 0 |
| Labels, sources, status | Source Sans 3 400 / 600 | 13/19 | 14/20 | 0 |
| IDs, hashes, methods, JSON | IBM Plex Mono 400 | 13/20 | 13/20 | 0 |

Use sentence case. Keep prose to 62–68 characters per line. Use tabular figures for amounts, case numbers, ledger heights, countdowns and UTC timestamps. Right-align comparable amounts and retain all significant decimals from `units()`. Keep the currency unit visible. Preserve both ends of shortened identifiers, the full explorer destination, and access to the full value by keyboard and touch. Address-entry fields are 16px on phones.

### Geometry and density

- **Spacing:** 4, 8, 12, 16, 24, 32, 48, 64 and 96px. Field label to input 4px, input to hint 4px, fields 16px apart, panel padding 24px desktop and 16px mobile. Landing sections use 64px vertical spacing, 48px on mobile.
- **Radii:** 0 for tables and record edges, 4px for badges, 6px for controls and 8px for a bounded panel. Rows share dividers. Persistent surfaces have no shadow.
- **Density:** 40px minimum desktop fields and secondary controls, 44px primary controls, 32px compact desktop row actions, 44px primary and row actions on touch. Every interactive target, including a source or copy icon, gets at least 24×24px without overlapping a neighbour.
- **Rows:** 40px table header, 48px minimum trade row, 64px minimum two-line ledger row. These are minimums. A wrapped source title, inline form or large-text setting increases the row height.

## 5. Component language

| Component | Implementation direction |
|---|---|
| **Brand and navigation** | Set **Rulebook** in mixed case. Give it a 24px mark derived from the citation margin. On a 24-unit grid, put three left-aligned horizontal lines at y=7, 12 and 17, ending at x=13, 13 and 10. Put a vertical rule at x=17 from y=5 to 19 with one short rightward tick at y=8. Use the same geometry in the favicon and replay. The active app tab has a 2px violet underline, heavier text and an announced selected state. |
| **Page headers** | One page title, then the context needed to interpret it. On Ledger, show the feed source, last ledger, read age and existing event count. Say “Saved snapshot” for the fallback and “Watcher paused” when the existing staleness condition applies. Report supplied coverage gaps where relevant. A fresh page render alone cannot establish a fresh ledger read. |
| **Buttons** | Primary for the next write or connection. Secondary uses ink on white with the control edge. Ghost uses accent text on the containing neutral surface and Well on hover. Use the destructive fill for the actual clawback or seizure submission. Their entry controls can stay compact. Preserve “sign in Freighter” on wallet submissions and identify demo-service signing separately. Disabled controls use Muted on Well at full opacity with the existing prerequisite nearby. |
| **Fields and selects** | Visible label, native control, persistent hint. Use a native select for a case, authority or expiry. Keep address lists resizable and pasteable. Associate validation with its field and focus the first invalid field. Place the computed SHA-256 beside the reference input. The user enters a reference and the browser hashes it. An upload affordance would misrepresent the operation. |
| **Badges and identity** | Small rectangular labels with a word and a meaningful glyph. Reserve them for states that affect interpretation. The wallet chip contains the explorer-linked short address and the actual Officer or Holder role once read. While reading the account, leave the role unresolved. Keep “you” on the person’s own address links. |
| **Case and authority** | Set `Case 1796033914` and “FIU instruction” on adjacent lines or one shared baseline. Put account, balance and action in the reading column. Put the available reference hash, source, timestamp and transaction in the margin. A closed case row whose timestamp is `opened_at` must still say **Opened** next to that time. |
| **Tables and audit rows** | Real table headers for comparative trade data. A list for events with variable-length explanations. Lead each event with the outcome and affected object. Align sources to a common right column, with 16px inset after its rule. Put actions with their own row. A freeze event remains visible after release. Use “Hold in force” only when the current hold calculation supports it. |
| **Rule verdict** | Same white result area for **Permitted**, **Refused** and **Rule pending**. Give each a matched icon and status label, the authority/action pairing, one sentence of consequence, then the exact rule file, entry, reference and source supplied. Identify the landing result as a rule-set check. In the app, an actual simulation refusal adds the returned reason and code. |
| **Notice deadlines** | Show **both** “Due in 1h 20m” and the exact deadline in UTC. Keep the action, case, recipients, reference and copy-draft control together. Use the existing `noticeState()` boundaries for draft, under 12 hours, under 2 hours and overdue. Preserve “Rule pending,” “without delay” where supplied, and submitted stages where applicable. An expired trade and an overdue regulator notice have different labels. |
| **Feedback** | Wrong network and account-read errors persist below the header. A frozen-account banner names the case and explains its consequences. Use a stable polite live region for transaction progress and copy feedback. Keep refused and failed actions visible with their details. For loading, name the operation, such as “Looking for Freighter” or “Reading your account.” Give distinct empty states for no deployment, no events, no filter matches, no open notices and no trades. |

**Transaction progress is part of the work.** Keep Simulate → Sign in Freighter → Submit → Confirm, followed by the chain re-read. Preserve the separate demo-service working state, the returned hash when available, and reconciliation with the watcher row. A refusal before signing gets its reason and citation. A failed submission keeps its transaction link when one exists. Reserve transient feedback for low-consequence actions such as copying.

## 6. Landing page

Use a **1200px content width**, centred, with minimum side gutters of 32px desktop, 24px tablet and 16px phone. The first screen uses a five-column text block beside a seven-column account record on a twelve-column grid. Carry the account record’s alignment into the checker below.

| Section | Layout and copy direction |
|---|---|
| **Header** | Wordmark, the four existing section anchors, Stellar Testnet and ledger freshness, then **Open the app**. At phone width, put the section anchors in a native “Sections” disclosure and keep the app link visible. |
| **Hero** | Headline **“What does this order authorize?”** Lead with the mechanism. “Rulebook checks the legal authority on a case before an issuer can freeze access to its Stellar asset, claw back funds or seize an escrow trade. The watcher drafts regulator notices from ledger time.” Primary **Connect a testnet wallet** goes to `/app`, where Freighter connection happens. Secondary **Read the recorded case** opens the existing `/replay.html`. |
| **Hero evidence** | On white, lead with the watcher-selected account as a prominent, linked identifier. Below, show the existing maximum of three case rows, each with its case ID, authority and hold state. The summary uses the full active-hold count even when fewer rows are displayed. Keep the all-released outcome, empty state, watcher attribution and **Inspect case_freeze** link. On mobile, the headline and entrance to the app come before the record. |
| **Authority check** `#check` | Heading **“Check an authority against the rule set.”** Rule set, authority and action are three labelled groups. Keep all four authorities, all three actions, both jurisdiction choices from data, and the current default. Choices wrap. A selected option gets a visible check and selected styling. Place the verdict immediately beside the controls on desktop and directly below on mobile. Keep the explanation that seizure uses the clawback list. |
| **Case sequence** `#case` | Heading **“Two orders can hold one account.”** A five-row worked example pairs each step with its existing contract call. Show the atomic open-and-freeze, second independent hold, refused clawback, first release with a hold remaining, and final release and closure. Label this as the worked sequence. The adjacent watcher-selected account can have a different history. |
| **Escrow** | Heading **“A case can reach a single trade.”** Retain the four-row matrix of state, signer or submitter, and contract checks. Keep the seven-day limit, signed `release_message`, seller freeze check, refund destination and trade-specific burn. On mobile, keep the column names visible as field labels. |
| **Rule sets** `#rules` | Heading **“Each jurisdiction supplies its rules.”** Lead with the actual rule-set entries. Keep deployed or pending state, source-check date, authority counts, notice hours, the deployed JSON excerpt and the explanation of adding another jurisdiction. Names and codes are data values. |
| **Contracts** `#chain` | Heading **“Inspect the testnet deployment.”** Use one compact table with the present `case_freeze`, `p2p_escrow`, token and admin rows, descriptions and explorer links. Keep the token admin role and the 2-of-3 multisig detail legible. |
| **Scope and close** | Pair **Available on testnet** with **Demo limits**. Retain officer actions, holder onboarding, escrow and draft notices alongside manual filing, mocked identity checks, demo role grants, and the limits around custody, audits and mainnet. Finish with **Connect a testnet wallet and open a case**, the GitHub source link and **“Testnet demo. Nothing here is production-ready.”** |

At **900px and below**, stack the hero and checker in reading order. Let the primary CTA stay near the headline even when a long authority name or source title increases the height of the record.

## 7. Wallet-connected app

Keep **Ledger, Escrow and Rule sets** as the three destinations. Keep cases in the ledger. A case filter, its opening record and its contextual actions already provide a coherent way into the work.

### Responsive shell

| Width | Composition and action access |
|---|---|
| **Desktop · 1200px and up** | 64px header. Below it, a fluid work area and 352px action panel with 32px between them. At 1440px with 32px outer gutters, that gives the work area 992px. Move filters into its toolbar. The white action panel starts level with the page title, ends with its content and stays reachable while scrolling. If taller than the available viewport, let the panel scroll with all controls keyboard reachable. |
| **Tablet · 768–1199px** | One full-width work area with 24px gutters. Place the existing action panel in a labelled disclosure immediately below the page header, before results. Wallet and onboarding gates open by default when action is needed. An officer sees a 44px **Open a case** or **Open a trade** summary. Keep filters and notice access above history. At 1100px the form never displaces filters below a tall left column. |
| **Phone · below 768px** | 16px gutters. Brand and wallet access on the first header line, the three tabs on the next. Keep network and freshness visible in the page context. Place the gate or action disclosure before filters and history. The existing **Actions** shortcut opens and focuses it. Use the same mounted form across widths so rotating the device preserves entered data. Stack sources below outcomes. |

**Ledger.** Order the work area as title and freshness, case/account/event filters, notices due, current operation, then newest-first history. Keep all six event controls visible through wrapping. The notice summary shows the earliest outstanding deadline immediately. Expanding it shows the existing first five open notices in deadline order with each copy control. Identify these as deployment notices because the case and account filters apply to history. When two notices share a case and recipient, show the account or source transaction from the notice so the officer can distinguish the drafts.

**Cases.** The panel keeps every state from Freighter detection through installation, connection, network correction, funding, demo officer-role grant and open case. For officers, retain authority, capability hint, reference, hash preview, optional batch of up to 20 accounts, and the separate holder authorization form. Keep freeze and close on open-case rows. Keep release and clawback on active holds. An attempted clawback marked **not permitted** must remain exercisable so the evaluator can see the contract refuse it. Keep the inline amount/account forms and Cancel. After a release, say exactly whether another hold remains or authorization was restored.

**Escrow.** Above the trades, present **Your account** as a compact checklist with Friendbot funding, trustline, authorization, balance and the existing 20-test-token action. The open-trade panel retains buyer, amount, balance hint, every expiry option and signing CTA. For trades, retain ID, seller, buyer, amount, expiry, status and eligible actions. Keep attested release, expired refund and officer seizure distinct. Expand the seizure case picker across the full row with the case ID, authority, Seize and Cancel. At a **table container width below 720px**, reflow each trade into labelled fields with actions on the final line. This prevents the case picker or Refund button from disappearing off the right edge.

**Rule sets.** Render one continuous reference section per data-supplied jurisdiction. Its heading contains the name, deployment state and checked date. Each entry aligns key, value, note, legal reference and linked source. Preserve raw structured values and explicit unpublished values. The existing action panel remains available. Place the active jurisdiction’s name and code inside rule-set context in the work area, keeping the global header and footer jurisdiction-neutral.

## 8. Offline replay

Use a **1040px case brief**. The masthead contains Rulebook and **Stellar Testnet · recorded case**. Keep **“One order. Two decisions.”** as the Spectral title. Put the case number, full authority and jurisdiction in the case introduction. The reader should encounter those facts before choosing an exhibit.

Keep the three native fragment links, **Freeze receipt**, **Burn check** and **Draft notice**, with their current `#freeze`, `#burn` and `#notice` destinations. The active link gets the violet underline and `aria-current="step"`. Each exhibit has an explanation at left and a white evidence record at right. Below 768px, show the outcome, key evidence and sources first, then the expandable raw material.

- **Freeze receipt.** Show 900 RBK, account, case, authority, UTC time and ledger. Retain both explorer links, explicitly identifying the contract freeze and the separate full trustline revocation.
- **Burn check.** Show **Refused in simulation**, the exact error, the authorities allowed to claw back under that rule set, the balance assertion link and the original CLI output disclosure.
- **Draft notice.** Show the originating timestamp, 24-hour window, absolute UTC deadline, recipients and draft status. Preserve the complete original JSON, rule note, source and footer citation. The recorded deadline stays fixed whenever the file is opened.

Keep fragment navigation, browser Back/Forward, native disclosures and the existing print behaviour that exposes all three exhibits. Embed the used font subsets as base64 WOFF2 data URIs, retain their licence notices, inline the CSS, script, icons and favicon, and keep all case evidence local. Opening `file://` or switching exhibits must issue **zero network requests**. Explorer, legal and source links remain ordinary links a reader can deliberately follow online.

## 9. Motion, icons and keyboard behaviour

- **Motion:** 120ms for hover and press colour; at most 160ms for a copy-confirmation icon change. Verdicts, transaction stages and notice urgency update in place. A feed refresh preserves focus, scroll position and open inputs. Reduced motion makes transitions instantaneous.
- **Icons:** hand-author inline SVG on a 24×24 grid with a consistent 1.75-unit stroke, round caps and joins, `currentColor` and no fill. Render at 16px beside text and 20px in a standalone control. Use one drawing each for external link, copy, check, clock, overdue, hold, refusal, alert and disclosure. Text carries the decision.
- **Keyboard:** provide a skip link and one main landmark. Use arrow keys and Home/End for the app tablist, native keyboard behaviour for selects and disclosures, and visible focus throughout. Opening an inline form focuses its first field. Cancel returns focus to its trigger. Associate hints and errors programmatically. Announce the officer’s stage changes and the checker’s verdict once. Background ledger refreshes should stay quiet.
- **Reflow:** at 320 CSS px and at 200% text size, controls and citations wrap, hash values remain accessible, and sticky elements leave the focused target visible. Preserve all wallet actions with keyboard alone.

## 10. What goes, and what the critique changed

Remove the orange ticket, cords, eyelet, perforations, struck-through case IDs, stamp typography, repeated VOID film, animated pulls, heavy header rules and full-height graphite dock. Remove the mobile notice carousel and the desktop filter column. Their replacements are the account record, explicit hold language, labelled outcomes, a source margin, a filter toolbar and a reachable action panel.

**The skeptical buyer’s objection:** “Can I tell which of these things actually happened?” The answer is visible in each record. The checker cites a rule, a refusal cites simulation, a confirmed action links to its transaction, and a notice identifies itself as a watcher draft. The saved-snapshot label, exact UTC deadline and demo limits are visible where someone might otherwise infer a stronger claim.

**The design director’s objection:** “A violet button and a serif headline could belong to any fintech.” The recognisable element is the repeated alignment between decision and evidence. It survives in monochrome and at 390px. The hero uses an actual account with independently held cases. The app uses the same alignment for dense daily work, with the serif confined to reading surfaces. An acceptance test for the visual direction is to hide the logo and colour: a reviewer should still recognise the three surfaces as Rulebook from how they present a decision.

## 11. File-by-file implementation order

| Order | File or surface | Work |
|---:|---|---|
| 1 | [Dashboard instructions](/Users/dadadave/Dev/Stellar/rulebook/apps/dashboard/AGENTS.md) and `apps/dashboard/node_modules/next/dist/docs/` | Before implementation, read the installed Next 16.4 guides for fonts, layouts, server/client boundaries and request-time rendering. Inventory current controls, destinations, citations and screenshot states as the parity baseline. |
| 2 | [layout.tsx](/Users/dadadave/Dev/Stellar/rulebook/apps/dashboard/app/layout.tsx) and [globals.css](/Users/dadadave/Dev/Stellar/rulebook/apps/dashboard/app/globals.css) | Load the specified faces through `next/font/google`. Set the light theme colour, tokens, type roles, focus treatment, control states, record layout and responsive grids. Replace old style rules as their consumers migrate. |
| 3 | [mark.tsx](/Users/dadadave/Dev/Stellar/rulebook/apps/dashboard/app/mark.tsx), [icon.svg](/Users/dadadave/Dev/Stellar/rulebook/apps/dashboard/app/icon.svg) and [ui.tsx](/Users/dadadave/Dev/Stellar/rulebook/apps/dashboard/app/ui.tsx) | Implement the mark and matching favicon. Align the existing copy/success/failure icons, targets and announcements. Preserve clipboard behaviour and the visible-tab refresh mechanism. |
| 4 | [check.tsx](/Users/dadadave/Dev/Stellar/rulebook/apps/dashboard/app/check.tsx) | Build the three verdict appearances first. Keep selection defaults, authority lists, seizure mapping and citation construction. Give the result a stable announcement region. |
| 5 | [Landing page](/Users/dadadave/Dev/Stellar/rulebook/apps/dashboard/app/page.tsx) | Replace the ticket with the watcher-derived account record. Apply the section sequence, preserve anchor IDs and destination links, and verify zero-, one- and multiple-hold presentations. |
| 6 | [console.tsx](/Users/dadadave/Dev/Stellar/rulebook/apps/dashboard/app/app/console.tsx) and [app route](/Users/dadadave/Dev/Stellar/rulebook/apps/dashboard/app/app/page.tsx) | Implement shell and loading fallback, wallet gates, ledger and notices, then escrow and rule sets. Update inline styles along with CSS. Keep the existing five-second refresh, row reconciliation, signing handlers, role checks, busy gates, validations and case picker. |
| 7 | [feed.ts](/Users/dadadave/Dev/Stellar/rulebook/apps/dashboard/lib/feed.ts), [chain.ts](/Users/dadadave/Dev/Stellar/rulebook/apps/dashboard/lib/chain.ts) and [wallet.ts](/Users/dadadave/Dev/Stellar/rulebook/apps/dashboard/app/app/wallet.ts) | Use these as the data and behaviour contract. Bind the UI to existing source, timestamp, deadline, role, address and amount values. The redesign requires no schema migration, transaction change or npm dependency. |
| 8 | [replay.html](/Users/dadadave/Dev/Stellar/rulebook/apps/dashboard/public/replay.html), [replay test](/Users/dadadave/Dev/Stellar/rulebook/apps/dashboard/test/replay.test.mjs) and [replay preview](/Users/dadadave/Dev/Stellar/rulebook/apps/dashboard/public/replay-preview.png) | Restyle the standalone file and embed its assets. Bind the evidence test to a stable case identifier in the markup. Keep its deployment, balance, recipient, deadline, hash and error assertions. Refresh the README preview from the finished replay. |
| 9 | All three surfaces | Verify at 1440, 1100, 768, 390 and 320px. Exercise missing wallet, wrong network, holder onboarding, officer case creation, independent releases, refusal, failed submission, notice copying and escrow actions. Test keyboard, zoom, reduced motion, stale/empty feeds, offline replay, deep links and print. Run the dashboard build, lint and tests, plus the repository’s watcher, contract and revoke-script suites before implementation sign-off. |

**Verification in this phase:** No files were edited. Palette ratios were calculated. Three existing dashboard tests passed. The replay test failed because it searches for the obsolete text `Nigeria / Case …`; I independently matched the recorded freeze, ledger, deadline, recipients and refusal code against the published snapshot.

The proposed layouts and keyboard flows still require rendered verification during implementation.