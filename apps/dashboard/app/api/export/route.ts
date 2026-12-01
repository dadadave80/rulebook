import { getFeed } from "../../../lib/feed";
import { noticeKey, selectNotices } from "../../../lib/records";
import { csv } from "../../../lib/export";
import { makePdf } from "../../../lib/pdf";
export async function GET(request: Request) {
  const params = new URL(request.url).searchParams,
    f = await getFeed(),
    id = params.get("id"),
    kind = params.get("action") ?? "",
    q = params.get("quarter") ?? "",
    from = params.get("from") ?? "",
    to = params.get("to") ?? "",
    fmt = params.get("format");
  if (
    !["pdf", "csv"].includes(fmt ?? "") ||
    (q && !/^\d{4}-Q[1-4]$/.test(q)) ||
    [from, to].some((x) => x && !/^\d{4}-\d{2}-\d{2}$/.test(x)) ||
    (from && to && from > to)
  )
    return new Response("Invalid report filters", { status: 400 });
  if (f.mode === "error") return new Response(f.problem, { status: 503 });
  const rows = selectNotices(f, q, kind, from, to).filter(
    (n) => !id || noticeKey(n) === id,
  );
  if (!rows.length)
    return new Response("No matching notice records", { status: 404 });
  const suffix = id
    ? "notice-" + rows[0].id
    : "register-" + (q || "all-periods");
  const response =
    fmt === "pdf"
      ? new Response(
          new Uint8Array(
            await makePdf(
              f,
              rows,
              [q || "All periods", from, to, kind].filter(Boolean).join(" / "),
            ),
          ),
        )
      : new Response(csv(f, rows));
  response.headers.set(
    "Content-Type",
    fmt === "pdf" ? "application/pdf" : "text/csv; charset=utf-8",
  );
  response.headers.set(
    "Content-Disposition",
    'attachment; filename="rulebook-' +
      suffix.replace(/[^a-zA-Z0-9_-]/g, "") +
      "." +
      fmt +
      '"',
  );
  response.headers.set("Cache-Control", "no-store");
  return response;
}
