const glyphs = {
  network: "m12 3 9 9-9 9-9-9z M9 12h6",
  filter: "M3 7h8m4 0h6M3 17h3m4 0h11M11 4v6 M7 14v6",
  seize: "M3 4h10v8H3z M12 14h8v6h-8z M17 5l3 3-3 3 M14 8h6",
  ledger: "M4 4h16v16H4z M8 4v16 M11 9h6 M11 14h6",
  escrow: "m3 8 5-4 5 4 M8 4v12 M21 16l-5 4-5-4 M16 20V8",
  rules: "M3 5h6c2 0 3 1 3 2 0-1 1-2 3-2h6v14h-6c-2 0-3 1-3 2 0-1-1-2-3-2H3z M12 7v14",
  external: "M13 4h7v7 M20 4l-9 9 M10 6H5v13h13v-5",
  arrow: "M4 12h15m-6-6 6 6-6 6",
  check: "m5 12 4 4L19 6",
  clock: "M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0 M12 7v5l3 2",
  hold: "M8 5v14 M16 5v14",
  refused: "M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0 M6 18 18 6",
  copy: "M8 8h12v13H8z M5 16H3V3h12v2",
  close: "m5 5 14 14 M19 5 5 19",
  chevron: "m6 9 6 6 6-6",
  wallet: "M3 7h17v13H3z M3 7l13-4v4 M20 12h-5v4h5",
  source: "M6 3h8l4 4v14H6z M14 3v5h4 M9 12h6 M9 16h6",
  alert: "m12 3 10 17H2z M12 9v4m0 3v.1",
  menu: "M3 6h18 M3 12h18 M3 18h18",
} as const;

export function Icon({name, size = 18}: {name: keyof typeof glyphs; size?: number}) {
  if (name === "external") return <svg className="glyph" aria-hidden="true" width={14} height={14} viewBox="0 0 14 14" fill="none"><path d="M4 10 10 4 M4.5 4H10v5.5" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"/></svg>;
  return <svg className="glyph" aria-hidden="true" width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={size <= 16 ? 2 : 1.75} strokeLinecap="round" strokeLinejoin="round"><path d={glyphs[name]} /></svg>;
}

export function Mark() {
  return <svg className="brand-mark" width="30" height="30" viewBox="0 0 32 32" aria-hidden="true">
    <rect width="32" height="32" rx="var(--radius-mark)" fill="var(--brand)"/>
    <path d="M6.5 10h11m-11 6h11m-11 6h7m8-15v18m0-15h4" fill="none" stroke="var(--sheet)" strokeWidth="2.2" strokeLinecap="square"/>
  </svg>;
}
