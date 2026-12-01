import { noticeFields, scope, type Feed, type Notice } from "./records";
function escapeCsv(value: string) {
  const safe = /^\s*[=@+\-\t\r]/.test(value) ? "'" + value : value;
  return '"' + safe.replaceAll('"', '""') + '"';
}
export function csv(f: Feed, notices: Notice[]) {
  const cols = [
    "History coverage",
    "Generated UTC",
    "Network",
    ...noticeFields(f, notices[0]).map(([k]) => k),
  ];
  const rows = notices.map((n) => [
    scope(f),
    f.generated_at ?? "",
    f.network,
    ...noticeFields(f, n).map(([, v]) => v),
  ]);
  return (
    "\uFEFF" +
    [cols, ...rows].map((row) => row.map(escapeCsv).join(",")).join("\r\n") +
    "\r\n"
  );
}
