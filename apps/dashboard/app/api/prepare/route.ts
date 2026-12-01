import { prepare } from "../../../lib/prepare";
export async function POST(request: Request) {
  const origin = request.headers.get("origin");
  if (
    origin &&
    origin !== new URL(request.url).origin &&
    new URL(origin).host !== request.headers.get("host")
  )
    return Response.json(
      { error: "Request origin mismatch." },
      { status: 403 },
    );
  try {
    const raw = await request.text();
    if (raw.length > 16000) throw new Error("Request too large.");
    const result = await prepare(JSON.parse(raw));
    return Response.json(result, { headers: { "Cache-Control": "no-store" } });
  } catch (err) {
    const text =
      err instanceof Error
        ? err.message
        : "Could not prepare this transaction.";
    return Response.json(
      { error: text.split("\n")[0].slice(0, 240) },
      { status: 422 },
    );
  }
}
