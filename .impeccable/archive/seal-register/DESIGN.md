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

<!-- impeccable:design-map -->
Name: Rulebook
Colors: primary: orange #ff5b1f; secondary: void #b0142a; neutral: zinc #e4e6e1; primary: orange-ink #c2410c; primary: orange-wash #fff3ec; neutral: panel #d5d8d2; neutral: paper #f3f4f1 (+11 more in the sidecar)
Fonts: Barlow Condensed (display, headline, title, kind, serial); Barlow (body, button, label, caption); Martian Mono (mono, code)
Spacing: field-gap 6px, control-gap 8px, stack 16px, row-y 16px, row-x 20px, gutter 24px, gutter-mobile 16px, split-row 40px, split-col 48px, band 88px, band-mobile 64px
Radius: xs 4px, sm 6px, md 8px, lg 12px, full 50%
North Star: "The Seal Register"
Rules:
- The Seal Orange Rule. Orange means live, current or next: a hold in force, the step running now, the next step to take, the selected tab, the focused field, a stale watcher's status dot, and the primary action.
- The Void Rule. Void red means refused, failed or out of time.
- The Surface Alias Rule. The graphite-side tokens (`dark`, `on-dark`, `on-dark-2`, `dark-rule`) deliberately share values with ink, zinc, rule-2 and muted.
- The Stamp Rule. Condensed capitals are for what is stamped: the wordmark, headlines, event kinds, states and serials.
- The Machine Voice Rule. Martian Mono is for what the chain or the code produced: addresses, hashes, contract and function names, rule-set file references and JSON.
- The Tabular Rule. Every serial, ledger number, amount and mono string sets tabular figures, so numbers line up in columns and do not jitter as they update.
- The Flat Register Rule. Surfaces are separated by tone and hairlines.
- (+2 more)
Elevation:
- Seal drop: 0 6px 14px -6px rgb(0 0 0 / 0.5)
- Eyelet rim: 0 0 0 7px var(--rule-2)
Don't:
- Don't use blended gradients, glass, blur or glow.
- Don't put white text on seal orange, or spend orange outside the roles listed under Seal Orange in Colors.
- Don't use void red or the VOID film as brand colour, decoration or emphasis.
- Don't add a dark mode.
- Don't represent a jurisdiction with flags, map outlines or national colours, or let one country's name into chrome, taglines or component labels.
- Don't add eyebrow labels above headlines.
- Don't add drop shadows to cards, panels or buttons.
Map: apps/dashboard/app/layout.tsx
Full: .impeccable/design-full.md (read a section when you need its detail)
