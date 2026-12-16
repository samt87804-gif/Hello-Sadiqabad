const ALLOWED_ORIGINS = new Set([
  "https://hellosadiqabad.com",
  "https://www.hellosadiqabad.com",
  "https://hello-sadiqabad-2bs.pages.dev",
  "http://localhost:3000",
  "http://localhost:5173",
  "http://127.0.0.1:5173",
]);

function response(req: Request, payload: unknown, status = 410) {
  const origin = req.headers.get("origin") ?? "";
  if (origin && !ALLOWED_ORIGINS.has(origin)) {
    return Response.json({ ok: false, error: "Origin not allowed" }, {
      status: 403,
      headers: { "Cache-Control": "no-store", "Vary": "Origin" },
    });
  }

  return Response.json(payload, {
    status,
    headers: {
      "Access-Control-Allow-Origin": origin || "https://hellosadiqabad.com",
      "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
      "Access-Control-Allow-Methods": "POST, OPTIONS",
      "Access-Control-Max-Age": "86400",
      "Cache-Control": "no-store",
      "Vary": "Origin",
    },
  });
}

// The one-time purge was completed and independently verified on 2 December 2026.
// Keep this function name and verify_jwt=true configuration for audit continuity,
// but permanently disable all inventory and deletion operations.
Deno.serve((req: Request) => {
  if (req.method === "OPTIONS") return response(req, { ok: true }, 200);
  return response(req, {
    ok: false,
    disabled: true,
    error: "Legacy Supabase image cleanup has been completed. This one-time endpoint is permanently disabled.",
  }, 410);
});
