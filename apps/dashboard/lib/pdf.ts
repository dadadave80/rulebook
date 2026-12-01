import { PDFDocument, PDFString, StandardFonts, rgb } from "pdf-lib";
import { readFile } from "node:fs/promises";
import path from "node:path";
import {
  label,
  noticeFields,
  scope,
  time,
  type Feed,
  type Notice,
} from "./records";
export async function makePdf(f: Feed, notices: Notice[], filter: string) {
  const mark = await readFile(
    path.join(process.cwd(), "public/brand/mark.svg"),
    "utf8",
  );
  const markPath = mark.match(/<path d="([^"]+)"/)?.[1];
  const tokens = await readFile(
    path.join(process.cwd(), "app/tokens.css"),
    "utf8",
  );
  function token(name: string) {
    const result = tokens.match(new RegExp("--" + name + ":\\s*([^;]+);"));
    if (!result) throw new Error("Missing print token: " + name);
    return result[1].trim();
  }
  function color(name: string) {
    let hex = token(name).slice(1);
    if (hex.length === 3)
      hex = hex
        .split("")
        .map((x) => x + x)
        .join("");
    const channels = [0, 2, 4].map(
      (offset) => parseInt(hex.slice(offset, offset + 2), 16) / 255,
    );
    return rgb(channels[0], channels[1], channels[2]);
  }
  const doc = await PDFDocument.create(),
    sans = await doc.embedFont(token("pdf-body") as StandardFonts),
    bold = await doc.embedFont(token("pdf-bold") as StandardFonts),
    serif = await doc.embedFont(token("pdf-heading") as StandardFonts);
  doc.setTitle("Rulebook | " + filter);
  doc.setCreator("Rulebook");
  const ink = color("print-ink"),
    muted = color("muted"),
    rule = color("line");
  const pages: ReturnType<typeof doc.addPage>[] = [];
  let page: ReturnType<typeof doc.addPage>,
    y = 0;
  function next() {
    page = doc.addPage([595.28, 841.89]);
    pages.push(page);
    if (markPath)
      page.drawSvgPath(markPath, { x: 41, y: 811, scale: 0.63, color: ink });
    page.drawText("Rulebook", {
      x: 71,
      y: 792,
      font: bold,
      size: 19,
      color: ink,
    });
    page.drawText("REGULATORY OPERATIONS    /    TESTNET", {
      x: 342,
      y: 795,
      font: sans,
      size: 9,
      color: muted,
    });
    page.drawLine({
      start: { x: 43, y: 778 },
      end: { x: 552, y: 778 },
      thickness: 1.4,
      color: ink,
    });
    y = 754;
  }
  function safe(value: string) {
    return Array.from(value)
      .map((ch) => {
        if (ch === "\n" || ch === "\r") return " ";
        try {
          sans.encodeText(ch);
          return ch;
        } catch {
          return "[U+" + ch.codePointAt(0)!.toString(16).toUpperCase() + "]";
        }
      })
      .join("");
  }
  function write(
    value: string,
    size = 10,
    font = sans,
    x = 43,
    width = 505,
    color = ink,
    url?: string,
  ) {
    const text = safe(value);
    let line = "";
    function lineOut() {
      if (y < 64) next();
      page.drawText(line, { x, y, font, size, color });
      if (url && /^https?:\/\//.test(url)) {
        const annot = doc.context.register(
          doc.context.obj({
            Type: "Annot",
            Subtype: "Link",
            Rect: [x, y - 2, x + font.widthOfTextAtSize(line, size), y + size],
            Border: [0, 0, 0],
            A: { S: "URI", URI: PDFString.of(url) },
          }),
        );
        page.node.addAnnot(annot);
      }
      y -= size * 1.45;
      line = "";
    }
    for (const word of text.split(/\s+/)) {
      if (line && font.widthOfTextAtSize(line + " " + word, size) > width)
        lineOut();
      if (line) line += " ";
      for (const ch of word) {
        if (font.widthOfTextAtSize(line + ch, size) > width) lineOut();
        line += ch;
      }
    }
    if (line) lineOut();
  }
  for (const [i, n] of notices.entries()) {
    next();
    const fields = Object.fromEntries(noticeFields(f, n));
    write(
      notices.length === 1 ? "Regulatory notice" : "Action and filing register",
      28,
      serif,
    );
    write(
      label(n.action) + "   /   Case " + (n.case_id ?? "unavailable"),
      13,
      bold,
    );
    write(
      (notices.length === 1
        ? "Individual notice"
        : filter + " | Record " + (i + 1) + " of " + notices.length) +
        "   /   " +
        scope(f) +
        "   /   " +
        time(f.generated_at),
      9,
      sans,
      43,
      505,
      muted,
    );
    function section(title: string) {
      if (y < 120) next();
      y -= 7;
      page.drawLine({ start: { x: 43, y }, end: { x: 552, y }, color: rule });
      y -= 16;
      write(title, 11, bold);
      y -= 3;
    }
    function field(key: string, value = fields[key], url?: string) {
      if (y < 85) next();
      const top = y;
      write(key, 8, bold, 43, 118, muted);
      y = top;
      write(value, 9, sans, 173, 377, ink, url);
      y -= 2;
    }
    section("Filing details");
    for (const key of [
      "Jurisdiction",
      "Required recipients",
      "Conditional recipients",
      "Occurred (UTC)",
      "Due (UTC)",
      "Status",
      "Filed (UTC)",
    ])
      field(key);
    if (n.submission) {
      field("Channel");
      field("Receipt");
    }
    section("Order and ledger evidence");
    for (const key of [
      "Authority",
      "Account",
      "Order commitment",
      "Contract",
      "Ledger",
    ])
      field(key);
    field("Transaction", fields.Transaction, fields.Explorer);
    field("Rule reference", fields["Rule reference"]);
    if (n.rule_source)
      field("Rule source", n.rule_source.title, n.rule_source.url);
    if (n.policy_hash) field("Policy SHA-256");
    if (n.network_epoch) field("Network epoch");
    field("Event ID");
    if (n.action === "frozen" && n.policy_hash) field("Freeze scope");
    section("Statement of action");
    write(n.body, 9);
    if (n.rule_note && !n.body.includes(n.rule_note)) {
      y -= 5;
      write(n.rule_note, 9, sans, 43, 505, muted);
    }
  }
  pages.forEach((p, i) => {
    p.drawLine({
      start: { x: 43, y: 47 },
      end: { x: 552, y: 47 },
      color: rule,
    });
    p.drawText("Stellar testnet evidence  |  UTC", {
      x: 43,
      y: 30,
      font: sans,
      size: 8,
      color: muted,
    });
    p.drawText(i + 1 + " / " + pages.length, {
      x: 516,
      y: 30,
      font: sans,
      size: 8,
      color: muted,
    });
  });
  return doc.save();
}
