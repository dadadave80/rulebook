---
name: Rulebook
description: "Case-bound freezes, clawbacks and escrow seizures on Stellar, checked against pluggable jurisdiction rule sets. A Stellar Testnet demo."
colors:
  zinc: "#e4e6e1"
  panel: "#d5d8d2"
  paper: "#f3f4f1"
  rule: "#c9cdc6"
  rule-2: "#b8bdb6"
  ink: "#1c2023"
  ink-2: "#3c4442"
  muted: "#4a5250"
  faint: "#5f6866"
  orange: "#ff5b1f"
  orange-ink: "#c2410c"
  orange-wash: "#fff3ec"
  void: "#b0142a"
  dark: "#1c2023"
  dark-2: "#2a3033"
  dark-rule: "#4a5250"
  on-dark: "#e4e6e1"
  on-dark-2: "#b8bdb6"
typography:
  display:
    fontFamily: "Barlow Condensed, Arial Narrow, sans-serif"
    fontSize: "clamp(48px, 7vw, 92px)"
    fontWeight: 800
    lineHeight: 0.95
    letterSpacing: "0.01em"
  headline:
    fontFamily: "Barlow Condensed, Arial Narrow, sans-serif"
    fontSize: "clamp(40px, 5vw, 56px)"
    fontWeight: 800
    lineHeight: 0.95
    letterSpacing: "0.01em"
  title:
    fontFamily: "Barlow Condensed, Arial Narrow, sans-serif"
    fontSize: "34px"
    fontWeight: 800
    lineHeight: 0.95
    letterSpacing: "0.01em"
  kind:
    fontFamily: "Barlow Condensed, Arial Narrow, sans-serif"
    fontSize: "20px"
    fontWeight: 800
    lineHeight: 1.55
    letterSpacing: "0.03em"
  serial:
    fontFamily: "Barlow Condensed, Arial Narrow, sans-serif"
    fontSize: "22px"
    fontWeight: 700
    lineHeight: 1.55
    letterSpacing: "0.03em"
    fontFeature: "tnum"
  body:
    fontFamily: "Barlow, system-ui, sans-serif"
    fontSize: "16px"
    fontWeight: 400
    lineHeight: 1.55
  button:
    fontFamily: "Barlow, system-ui, sans-serif"
    fontSize: "15px"
    fontWeight: 600
    lineHeight: 1.55
  label:
    fontFamily: "Barlow, system-ui, sans-serif"
    fontSize: "13px"
    fontWeight: 600
    lineHeight: 1.55
  caption:
    fontFamily: "Barlow, system-ui, sans-serif"
    fontSize: "13px"
    fontWeight: 400
    lineHeight: 1.55
  mono:
    fontFamily: "Martian Mono, ui-monospace, monospace"
    fontSize: "0.8em"
    fontWeight: 400
    fontFeature: "tnum"
  code:
    fontFamily: "Martian Mono, ui-monospace, monospace"
    fontSize: "12.5px"
    fontWeight: 400
    lineHeight: 1.75
rounded:
  xs: "4px"
  sm: "6px"
  md: "8px"
  lg: "12px"
  full: "50%"
spacing:
  field-gap: "6px"
  control-gap: "8px"
  stack: "16px"
  row-y: "16px"
  row-x: "20px"
  gutter: "24px"
  gutter-mobile: "16px"
  split-row: "40px"
  split-col: "48px"
  band: "88px"
  band-mobile: "64px"
components:
  button-primary:
    backgroundColor: "{colors.orange}"
    textColor: "{colors.ink}"
    typography: "{typography.button}"
    rounded: "{rounded.md}"
    padding: "10px 16px"
    height: "44px"
  button-primary-hover:
    backgroundColor: "#ff7440"
  button-primary-disabled:
    backgroundColor: "{colors.rule}"
    textColor: "{colors.faint}"
  button-ink:
    backgroundColor: "{colors.ink}"
    textColor: "{colors.on-dark}"
    typography: "{typography.button}"
    rounded: "{rounded.md}"
    padding: "10px 16px"
    height: "44px"
  button-ink-hover:
    backgroundColor: "#000"
  button-ghost:
    backgroundColor: "transparent"
    textColor: "{colors.ink}"
    rounded: "{rounded.md}"
    padding: "8px 14px"
    height: "40px"
  chip:
    backgroundColor: "transparent"
    textColor: "{colors.ink}"
    rounded: "{rounded.md}"
    padding: "10px 14px"
    height: "44px"
  chip-selected:
    backgroundColor: "{colors.ink}"
    textColor: "{colors.on-dark}"
  chip-small:
    rounded: "{rounded.sm}"
    padding: "5px 10px"
    height: "34px"
  input:
    backgroundColor: "{colors.paper}"
    textColor: "{colors.ink}"
    rounded: "{rounded.md}"
    padding: "9px 11px"
    height: "42px"
  input-on-dark:
    backgroundColor: "{colors.dark-2}"
    textColor: "{colors.on-dark}"
  seal:
    backgroundColor: "{colors.ink}"
    textColor: "{colors.on-dark}"
    typography: "{typography.serial}"
    rounded: "{rounded.md}"
    padding: "10px 14px"
  seal-cut:
    backgroundColor: "{colors.rule}"
    textColor: "{colors.ink}"
  seal-void:
    backgroundColor: "{colors.void}"
    textColor: "#fff"
  seal-pending:
    backgroundColor: "transparent"
    textColor: "{colors.ink}"
  ledger-row:
    backgroundColor: "{colors.paper}"
    textColor: "{colors.ink}"
    typography: "{typography.body}"
    padding: "16px 20px"
  ledger-row-pending:
    backgroundColor: "{colors.orange-wash}"
  ledger-row-void:
    backgroundColor: "{colors.void}"
    textColor: "#fff"
  dock:
    backgroundColor: "{colors.dark}"
    textColor: "{colors.on-dark}"
    padding: "24px"
    width: "400px"
  card:
    backgroundColor: "{colors.paper}"
    textColor: "{colors.ink}"
    rounded: "{rounded.lg}"
    padding: "18px 20px"
  notice:
    backgroundColor: "{colors.paper}"
    textColor: "{colors.ink}"
    rounded: "10px"
    padding: "10px 12px"
  pill:
    backgroundColor: "transparent"
    textColor: "{colors.ink}"
    rounded: "{rounded.sm}"
    padding: "3px 10px"
  pill-live:
    backgroundColor: "{colors.ink}"
    textColor: "{colors.on-dark}"
  role-badge-officer:
    backgroundColor: "{colors.ink}"
    textColor: "{colors.on-dark}"
    rounded: "{rounded.xs}"
    padding: "1px 6px"
  banner:
    backgroundColor: "{colors.orange-wash}"
    textColor: "{colors.ink}"
    padding: "10px 24px"
  banner-alert:
    backgroundColor: "{colors.void}"
    textColor: "#fff"
---

# Design System: Rulebook

## Overview

**Creative North Star: "The Seal Register"**

Rulebook is printed like a customs detention register on galvanized zinc. Every hold is a numbered seal threaded through an account's tag. Releasing one case cuts that case's seal and leaves the others in force. The landing page shows this literally, with one account tag carrying its live seals. The app at `/app` (the "Case ledger" surface inside this world) turns the same material into a single ledger of chain events, each row carrying the action that answers it, with a graphite panel docked beside it for the next case. The materials are industrial and printed: a zinc ground, recessed zinc panels, paper rows, graphite ink, heavy rules, die-cut tags, perforated stubs and condensed stamped capitals.

Colour is scarce and semantic. Neutrals carry nearly everything. Seal orange marks what is live, current or next, and the primary action. Void red marks what was refused, failed or ran out of time. A refused contract call does not disappear into a toast: it is printed into the record as a VOID strip or row with the contract error and the rule it breaks. The type does the shouting: poster-scale condensed caps on the landing page and operator density in the app (16px body, 16px by 20px row padding, a three-column desk). The system is light only. Graphite appears as a docked panel or a full-width band, never as a theme.

The world rejects blended gradients, glass, blur and glow. Both surfaces built so far were also set against the dApp defaults of a dark glass hero over a feature grid and stat tiles over a table, and lead with the record instead. Jurisdictions are data: authority names, citations and rule-set names come from `rules/*.json`, and the chrome is identical for every jurisdiction. Network status is printed in every header, because this is a Stellar Testnet demo and says so.

**Key Characteristics:**
- Zinc, paper and graphite neutrals, with exactly two signal colours: seal orange and void red.
- Barlow Condensed caps for anything stamped, Barlow for anything read, Martian Mono for anything the chain or the code produced.
- Depth comes from tone and 1px hairlines. The only cast shadow sits under seal strips.
- A 6px graphite rule opens every header and every register.
- Refusals are printed, not hidden: VOID tamper film wiped across the refused strip or row.
- Two choreographed motions, both on the `--snap` easing `cubic-bezier(0.16, 1, 0.3, 1)`: a pull-tight slide for an arriving seal or row, and the VOID wipe. All other motion is 120 to 150ms state feedback, and all of it stops under reduced motion.

## Colors

Greenish zinc greys and a blue-black graphite carry the interface. Two saturated signals, seal orange and void red, carry meaning and nothing else.

### Primary
- **Seal Orange** (#ff5b1f): live holds and the primary action. It fills the account tag and its Connect stub on the landing page, the closing call to action, primary buttons and the "now" stage chip. It also marks the next checklist step, the selected tab's 3px underline, the focused field's 3px outline, text selection, and the network dot when the watcher is stale. It is the stamp colour of SEALED on a graphite seal, and the strap in the wordmark's tag mark.
- **Seal Orange Ink** (#c2410c): orange used as text on light surfaces. It sets the event kind of a live hold in the ledger and the OPEN state of an escrow trade, and it is the text caret colour. Use it wherever orange must be read as type on zinc or paper.
- **Orange Wash** (#fff3ec): the pending tint. It sits behind a ledger row that is still simulating, signing, submitting or confirming, and behind the status banner that tells a holder their account is frozen.

### Secondary
- **Void Red** (#b0142a): refusal. It fills a VOID seal in the authority checker, a VOID row in the ledger and the refused step title on the landing page. By extension it marks failures and missed deadlines: inline form errors, alert banners (wrong network, unreadable account), the kind of a failed transaction and an overdue notice deadline. Text on it is white, and secondary text on it is a pale pink literal (#ffe1dc).

### Neutral
- **Galvanized Zinc** (#e4e6e1): the page ground, the browser theme colour and the eyelet's punched hole. As `on-dark` (same value) it is primary text on graphite.
- **Recessed Panel** (#d5d8d2): sunk bands on the landing page, the escrow grid's header row, idle stage chips, code blocks and the dividers between ledger rows.
- **Row Paper** (#f3f4f1): the writing surface. Ledger rows, cards, notices, the checker panel, trade cells and input fields.
- **Rule** (#c9cdc6): app hairlines (the top bar's bottom edge, the filter column's border, checklist and entry dividers), the disabled button fill and the fill of a cut seal.
- **Rule Two** (#b8bdb6): the stronger hairline for tables, rule-set lists and the footer, input borders, the wallet chip's border and the eyelet's metal rim. As `on-dark-2` (same value) it is secondary text on graphite.
- **Graphite Ink** (#1c2023): all primary text, the 6px heavy rules, selected chips, ink buttons, live pills, the officer badge and the body of a sealed strip. As `dark` (same value) it is the dock and the dark landing band.
- **Ink Two** (#3c4442): secondary reading text such as ledes, step copy, rule-set descriptions and the honest-status lists.
- **Muted** (#4a5250): captions, hints, row sub-lines, table headers, the network status line and the footer. As `dark-rule` (same value) it divides and borders fields on graphite.
- **Faint** (#5f6866): placeholders, disabled text and the severed cord of a cut seal.
- **Graphite Two** (#2a3033): input fields inside the graphite dock.

### Named Rules
**The Seal Orange Rule.** Orange means live, current or next: a hold in force, the step running now, the next step to take, the selected tab, the focused field, a stale watcher's status dot, and the primary action. Its one emblematic use is the strap in the wordmark. Text on orange is always graphite ink, never white.

**The Void Rule.** Void red means refused, failed or out of time. It never decorates, brands or emphasises. The VOID tamper film goes only on a contract refusal.

**The Surface Alias Rule.** The graphite-side tokens (`dark`, `on-dark`, `on-dark-2`, `dark-rule`) deliberately share values with ink, zinc, rule-2 and muted. Choose the token by the surface you are on, so the dock and the dark band invert by role rather than by adding colours.

## Typography

**Display Font:** Barlow Condensed 700 and 800 (with Arial Narrow, sans-serif)
**Body Font:** Barlow 400, 500 and 600 (with system-ui, sans-serif)
**Label/Mono Font:** Martian Mono, variable (with ui-monospace, monospace)

The three families load through Next.js's Google font loader in `apps/dashboard/app/layout.tsx` and are exposed on `:root` as `--display`, `--body` and `--mono`.

**Character:** Condensed DIN-style capitals stamped like the serials on a tamper seal, over a plain, even grotesque for anything a person reads. Martian Mono is the machine's voice, small and wide.

### Hierarchy
- **Display** (Barlow Condensed 800, clamp(48px, 7vw, 92px), 0.95, uppercase): the one hero headline printed across the account tag. The hero lede beneath it is Barlow 400 at 19px, capped at 34em.
- **Headline** (Barlow Condensed 800, clamp(40px, 5vw, 56px), 0.95, uppercase): section heads on landing bands. The closing call to action uses the same face at clamp(30px, 4vw, 44px), and the Connect stub uses it at 40px.
- **Title** (Barlow Condensed 800, 34px, 0.95, uppercase): screen and panel names in the app (Ledger, Your account, Trades, Rule sets) and rule-set names on the landing page. The dock heading steps down to 30px, a rule-set card to 28px and the Notices due heading to 22px. The wordmark is 800 at 24px with 0.04em tracking.
- **Event kind** (Barlow Condensed 800, 20px, 0.03em, uppercase): the first column of every ledger row (Closed, Frozen, Seized, Void, Done).
- **Serial** (Barlow Condensed 700, 22px, 0.03em, tabular figures): the "Nº" serial on a seal strip. The seal's state stamp (Sealed, Cut, Void, No rule) is 700 at 15px with 0.08em tracking. State words in tables (Open, Released, Refunded, Seized) are 700 at 20px with 0.04em tracking, and 17px inside the escrow grid.
- **Step title** (Barlow Condensed 700, 26px, 1.02, sentence case): the five steps of a case on the landing page. It is the only condensed text not set in capitals.
- **Body** (Barlow 400, 16px, 1.55): running text. Ledes cap at 30em and step copy runs at 14.5px. Controls, tables and rule-set descriptions run at 15px.
- **Button** (Barlow 600, 15px): button labels. Chips use 500 at 15px, and ghost buttons and the escrow grid's buttons use 14px.
- **Label** (Barlow 600, 13px): field labels. Fieldset legends are 600 at 14px, and table headers are 500 at 13px in muted.
- **Caption** (Barlow 400, 13px): hints, row sub-lines, the network status line and the "seals as recorded" note. Small notes, notices, errors and pills sit half a step up at 13.5px, and role badges sit at 12px.
- **Mono** (Martian Mono 400, 0.8em of its context, tabular figures): addresses, transaction hashes, contract and call names (case_freeze, open_case_and_freeze), rule-set file references and address inputs. Code blocks use 12.5px with 1.75 leading, the account-list textarea 12.5px with 1.6, and rule-set entry blocks 12px with 1.6.

### Named Rules
**The Stamp Rule.** Condensed capitals are for what is stamped: the wordmark, headlines, event kinds, states and serials. Anything read as a sentence is Barlow in sentence case.

**The Machine Voice Rule.** Martian Mono is for what the chain or the code produced: addresses, hashes, contract and function names, rule-set file references and JSON. A case serial on a seal stays in condensed figures, and a serial inside a sentence stays in Barlow.

**The Tabular Rule.** Every serial, ledger number, amount and mono string sets tabular figures, so numbers line up in columns and do not jitter as they update.

## Layout

The page container is 1240px wide, centred, with a 24px inline gutter that tightens to 16px at 760px and below. The landing page is a stack of full-width bands with 88px block padding (64px on phones), alternating the zinc ground, the recessed panel and graphite. Inside a band, a lede and a work area sit side by side on a wrapping flex split (the lede grows from 340px, the work area from 540px, with a 40px row gap and 48px column gap). The split collapses by wrapping rather than by breakpoint.

The app is a full-height column: the top bar, optional banners, the desk and a footer. The desk is a three-column grid: a 260px filter column, a fluid ledger and a 400px graphite dock. It changes at three breakpoints:

- **Wide (1181px and up):** the dock is sticky at the top, capped at the viewport height and scrolls on its own. Its graphite is carried down the whole column by a hard 400px colour stop on the desk, so the dock reads as one solid slab.
- **Tablet (761px to 1180px):** two columns. On the Ledger and Escrow tabs, which have a filter or account column, the dock moves to the top of a 320px left column with that column under it, and the ledger or trades span the full height on the right. Everywhere else at 1180px and below (the Rule sets tab), the dock drops under the content at full width.
- **Phone (760px and down):** one column in source order. Filters become a two-up grid with event chips scrolling sideways to the screen edge. Notices become a horizontal scroll-snap strip of cards at 84% width. Ledger rows stack their kind, text and actions. Landing tables drop their header and wrap each row. The landing navigation links hide, leaving the wordmark, status and Open the app.

Spacing follows a small observed rhythm rather than custom properties: 8px between controls, 6px from a label to its field, 16px between stacked form parts, 24px of panel padding, and 16px by 20px inside ledger rows. Target heights are set per control: primary and ink buttons and standard chips are 44px (48px for full-width buttons), ghost buttons 40px, escrow-grid buttons 36px, small filter chips 34px, and icon buttons 32px with an invisible 6px hit extension on every side. Every target clears the 24px WCAG 2.2 AA minimum.

## Elevation & Depth

Rulebook is flat and tonal. Four planes stack by colour: the zinc ground, the recessed panel, the paper writing surface and the graphite dock. Edges come from 1px hairlines in rule tones and the 6px graphite rule. There is one cast shadow, under seal strips, because a seal is a physical object lying on the tag. The eyelet carries a solid 7px ring that reads as its metal rim, not as lift. Focus uses a 3px solid outline (graphite with a 2px offset on light surfaces, orange on graphite), not a glow.

### Shadow Vocabulary
- **Seal drop** (`box-shadow: 0 6px 14px -6px rgb(0 0 0 / 0.5)`): under a sealed strip on the account tag and under the checker's verdict seal (sealed or void). A cut or pending seal drops it.
- **Eyelet rim** (`box-shadow: 0 0 0 7px var(--rule-2)`): the metal ring around the tag's punched eyelet.

### Named Rules
**The Flat Register Rule.** Surfaces are separated by tone and hairlines. The seal drop is the only shadow in the system, and it belongs to seals.

## Shapes

The standard corner is 8px: buttons, inputs, chips and seal strips. Small labels use 6px (pills, small chips, the wallet chip and icon buttons), role badges and focus rings use 4px, and cards and code blocks use 12px. Round elements (the eyelet, the network dot and checklist dots) are fully circular. A few containers carry one-off radii: the checker panel (16px), the closing call to action (14px), notices (10px) and stage chips (5px).

The account tag is die-cut. Its left corners are chamfered 48px by a clip path, a 44px eyelet is punched near its left edge, and its right end is a perforated stub behind a 3px dashed graphite line at 55% opacity. On phones the perforation turns horizontal. A cut seal is struck through with a 2px line, loses its shadow, turns rule-grey and steps 24px away from the eyelet, while its cord is drawn severed short.

Line weights carry meaning. Interactive outlines are 1.5px (chips, ghost buttons, inputs, pills, role badges and checklist dots). A pending verdict seal is outlined in 2px dashed graphite, the selected tab is underlined in 3px orange, registers and headers open on a 6px graphite rule, and everything else divides on 1px. Icons are inline SVG line drawings on a 16px box, with 2px round-capped strokes in the current text colour.

**The Heavy Rule.** A 6px graphite rule opens every header bar and every register (the landing header, the app top bar, the case steps and the rule-set list). Hairlines inside them are 1px.

**The Die-Cut Rule.** Chamfers, eyelets and perforations belong to tag objects, meaning the account tag and its stub. Panels, cards and rows are plain rectangles with the standard radii.

## Components

### Buttons
Solid, square-shouldered and plainly labelled. Labels name what happens and where it gets signed ("Open case · sign in Freighter").
- **Shape:** gently rounded (8px), with a 44px minimum height for primary and ink buttons, 10px by 16px padding and an 8px gap to an icon.
- **Primary:** seal orange with a graphite label in Barlow 600 at 15px, for the action that answers the screen. The same action can appear in two places at once (with no wallet connected, Connect Freighter is orange in both the top bar and the dock). The wide variant fills its container at 48px.
- **Hover / Focus / Active:** hover lifts to a lighter orange literal (#ff7440). Press scales to 0.96. Background and scale transition over 120ms. Focus is the global 3px graphite outline, orange on graphite.
- **Disabled:** rule-grey fill with faint text and a not-allowed cursor.
- **Ink:** a graphite button with zinc text for secondary entries such as Open the app in the landing header. Hover goes to black.
- **Ghost:** transparent with a 1.5px border in the current text colour, 40px tall, 14px label. Used for row actions (Release, Close, Attest and release) and dock secondaries. Hover tints with 6% graphite, or 8% white on graphite.
- **Icon button:** a 32px transparent square (6px radius) with a 6px invisible hit extension. The copy button swaps its copy, check and fail icons with a 150ms fade and scale.

### Chips
- **Style:** outlined toggles with a 1.5px graphite border and transparent fill, Barlow 500 at 15px, 44px tall, 8px radius, left-aligned text. Grouped in fieldsets with a 14px 600 legend.
- **State:** `aria-pressed` selects. A selected chip fills graphite with zinc text, and hover tints with 6% graphite. The small variant (34px, 13px, 6px radius) is the ledger's event filter.

### Cards / Containers
- **Corner Style:** 12px for cards and code blocks, 16px for the checker panel and 10px for notices.
- **Background:** row paper on the zinc ground or the recessed panel. Code blocks sit on the recessed panel.
- **Shadow Strategy:** none. See Elevation & Depth.
- **Border:** none. The tone step does the work.
- **Internal Padding:** 18px by 20px on cards, 28px on the checker panel and 10px by 12px on notices. A notice prints its due time in 600, switching to void red once it is overdue.

### Inputs / Fields
- **Style:** a paper field with a 1.5px rule-two border, 8px radius, 42px minimum height and 9px by 11px padding. The label sits 6px above it in Barlow 600 at 13px, and the hint 6px below in 13px muted. Selects draw their own chevron. Address and hash inputs set in Martian Mono, and the account-list textarea is mono at 12.5px.
- **Focus:** a 3px orange outline flush to the field, with the border turning graphite. On graphite the border turns orange.
- **Error / Disabled:** errors print below the field in void red at 13.5px 500 (a light coral literal, #ff9a8a, on graphite). Placeholders are faint.
- **On graphite:** the field turns graphite-two with a dark-rule border and zinc text.

### Navigation
- **Landing header:** a 6px graphite rule, then the wordmark (the tag-and-strap mark at 28px plus RULEBOOK in condensed 800 at 24px), four section links in Barlow 500 at 15px that underline on hover, the network status and an ink Open the app button. The links hide at 760px and below.
- **App top bar:** the same 6px rule plus a 1px rule along the bottom. Wordmark, then tabs (Ledger, Escrow, Rule sets) in Barlow 500, with the selected tab underlined by a 3px orange bar. Network status and the wallet chip sit on the right. The wallet chip is a 6px-radius box with a 1px rule-two border, holding the short address in mono and a role badge (Holder outlined, Officer filled graphite).
- **Network status:** an 8px graphite dot and "Stellar Testnet · ledger N" in 13px muted. The dot turns orange when the watcher feed is stale, and on the landing page the line adds "watcher paused".
- **Banners:** full-width strips under the bar in Barlow 500 at 14.5px. Orange wash means a status the holder must know (a frozen account). Void red with white text means an alert (wrong network, unreadable account).

### Seal Strip (signature)
The system's emblem: one case's hold on one account.
- **Sealed:** a graphite strip (8px radius, 10px by 14px padding) with the serial in condensed 700, the authority in 13px on-dark-2 below it, and the SEALED stamp in orange condensed at the right. It carries the seal drop.
- **Cut:** rule-grey fill, graphite text, the serial struck through, no shadow, stepped 24px out from the eyelet.
- **Void:** void-red fill, white text and stamp, and the VOID tamper film across it. Used when the checker's chosen authority may not order the chosen action.
- **Pending:** transparent with a 2px dashed graphite outline and no shadow. Used when the rule set has not published who may order the action, and the stamp reads No rule.
- **Motion:** a strip arrives with the pull, a 14px slide from the left over 520ms on `--snap`, with 70ms between strips on the tag. The checker's sealed verdict pulls over 420ms.

### Ledger Row (signature)
One chain event and the action that answers it.
- **Structure:** a three-column grid (116px kind, fluid text, auto actions) on row paper with 16px by 20px padding and a 1px recessed-panel divider. The kind is condensed caps, the "what" line is Barlow 600, and the sub-line is 13px muted with authority, time and a mono transaction link with an arrow. Actions are ghost buttons aligned right. A row action that needs input (an amount, an account) opens an inline form across the text and actions columns.
- **Live:** a hold in force sets its kind in orange ink.
- **Pending:** the officer's own write in progress sits on orange wash, and a stage track appears under it: Simulate, Sign in Freighter, Submit, Confirm. Each stage is a 12.5px chip (5px radius) that is recessed when idle, graphite once done and orange (600) for the current stage.
- **Done:** the kind reads Done, with the closing ledger and the transaction link.
- **Void:** a call refused in simulation, never signed. Void-red fill, white text, pale pink sub-lines, the contract error and its code, the rule-set citation, and the VOID film.
- **Failed:** a submitted call that failed keeps the paper fill and sets its kind and error in void red.
- **Motion:** a new row pulls in once (14px over 420ms on `--snap`).

### VOID Tamper Film (signature)
The word VOID printed over a refused strip or row, the way tamper tape shows a broken seal. A rotated (-14°) field of repeated "VOID" in condensed 800 at 30px, 0.12em tracking, white at 7% opacity, clipped to the element. It wipes on from left to right over 480ms on `--snap`. It never appears on anything but a contract refusal.

### Dock
The graphite panel where the next case gets opened: Open a case, Open a trade, or the wallet and role gates before them. It has 24px padding and a 16px stack, a condensed title at 30px, fields in their on-graphite treatment, 1px dark-rule separators, and a wide primary orange button whose label names the wallet that will sign.

### Pills and Badges
- **Pill:** a 6px-radius label with a 1.5px graphite outline in Barlow 600 at 13.5px. It states a rule set's status: outlined for a pending rule set, filled graphite with zinc text for one deployed on testnet.
- **Role badge:** a 4px-radius, 12px 600 label. Holder is outlined and Officer is filled graphite.

### Tables
Plain registers: Barlow at 15px, 13px muted headers, and 1px rule-two lines between rows. On graphite the lines become dark-rule and the headers on-dark-2. The escrow trade grid sets its header row on the recessed panel and its cells on paper, with 36px ghost buttons. At phone width, landing tables drop their headers and wrap each row.

### Onboarding Checklist
Steps with a 22px round dot outlined in graphite. A done step fills the dot graphite with a check, and the next step fills it orange. Each step's action is a ghost button under its label.

## Do's and Don'ts

### Do:
- **Do** set every label on seal orange in graphite ink.
- **Do** print a refused call where its success would have appeared: a VOID strip or row carrying the contract error code and the rule-set citation (file, entry, legal reference, source title).
- **Do** pair every state colour with a word or a mark: Sealed, Cut and Void stamps, a struck-through serial, a dashed outline for pending, and a check on done steps. Colour alone never carries state.
- **Do** keep the built target heights: 44px for primary and ink buttons and standard chips, 40px for ghost buttons, 36px for escrow-grid buttons and 34px for small filter chips. Give 32px icon buttons a 6px invisible hit extension.
- **Do** print the network and ledger number in every header, turning the dot orange when the watcher is stale, and keep "Testnet demo. Nothing here is production-ready." in the footer.
- **Do** take jurisdiction names, authorities and citations from the rule-set data, so every jurisdiction gets the same chrome.
- **Do** limit motion to the pull and the VOID wipe on `--snap`, plus 120 to 150ms colour and press feedback, and switch all of it off under `prefers-reduced-motion`.

### Don't:
- **Don't** use blended gradients, glass, blur or glow. The one linear-gradient in the build is a hard 400px colour stop that paints the dock column flat.
- **Don't** put white text on seal orange, or spend orange outside the roles listed under Seal Orange in Colors.
- **Don't** use void red or the VOID film as brand colour, decoration or emphasis. Void red is for refusals, failures and missed deadlines, and the film is for refusals only.
- **Don't** add a dark mode. The system is light only, and graphite is a surface (the dock, a band), not a theme.
- **Don't** represent a jurisdiction with flags, map outlines or national colours, or let one country's name into chrome, taglines or component labels.
- **Don't** add eyebrow labels above headlines. Sections open on the condensed headline itself.
- **Don't** add drop shadows to cards, panels or buttons. The seal drop belongs to seals.
