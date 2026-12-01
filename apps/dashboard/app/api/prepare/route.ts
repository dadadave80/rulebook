import { prepare, PreparationError } from "../../../lib/prepare";
export async function POST(request: Request) {
  const origin = request.headers.get("origin");
  const parsedOrigin = origin ? URL.parse(origin) : null;
  if (
    origin &&
    (!parsedOrigin ||
      !["http:", "https:"].includes(parsedOrigin.protocol) ||
      (origin !== new URL(request.url).origin &&
        parsedOrigin.host !== request.headers.get("host")))
  )
    return Response.json(
      { error: "Request origin mismatch." },
      { status: 403 },
    );
  try {
    const raw = await request.text();
    if (raw.length > 16000) throw new PreparationError("Request too large.");
    const result = await prepare(JSON.parse(raw));
    return Response.json(result, { headers: { "Cache-Control": "no-store" } });
  } catch (err) {
    const text =
      err instanceof PreparationError
        ? err.message
        : "Could not prepare this transaction.";
    return Response.json({ error: text }, { status: 422 });
  }
}
