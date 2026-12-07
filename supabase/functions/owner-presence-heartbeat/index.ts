import { createClient } from "npm:@supabase/supabase-js@2";
function extractBearerToken(header: string | null): string | null {
  if (!header) return null;
  const match = /^Bearer\\s+(.+)$/i.exec(header.trim());
  return match?.[1]?.trim() || null;
}

const url = Deno.env.get("SUPABASE_URL");
const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
if (!url || !serviceRoleKey) throw new Error("Missing Supabase service configuration");

const db = createClient(url, serviceRoleKey, {
  auth: { persistSession: false, autoRefreshToken: false },
});
const allowedOrigins = (Deno.env.get("ALLOWED_ORIGINS") ??
  "https://hellosadiqabad.com,https://www.hellosadiqabad.com,http://localhost:3000,http://localhost:5173")
  .split(",").map((value) => value.trim()).filter(Boolean);

function reply(req: Request, data: unknown, status = 200) {
  const origin = req.headers.get("origin") ?? "";
  if (origin && !allowedOrigins.includes(origin)) {
    return Response.json({ ok: false, error: "Origin not allowed" }, { status: 403 });
  }
  return Response.json(data, {
    status,
    headers: {
      "Access-Control-Allow-Origin": origin || allowedOrigins[0],
      "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
      "Access-Control-Allow-Methods": "POST, OPTIONS",
      "Vary": "Origin",
      "Cache-Control": "no-store",
    },
  });
}

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return reply(req, { ok: true });
  if (req.method !== "POST") return reply(req, { ok: false, error: "Method not allowed" }, 405);

  try {
    const token = extractBearerToken(req.headers.get("authorization"));
    if (!token) return reply(req, { ok: false, error: "Sign in first" }, 401);
    const { data: auth, error: authError } = await db.auth.getUser(token);
    if (authError || !auth.user) return reply(req, { ok: false, error: "Session could not be verified" }, 401);

    const { data: profile, error: profileError } = await db.from("profiles")
      .select("role,is_active").eq("id", auth.user.id).maybeSingle();
    if (profileError || profile?.role !== "owner" || profile.is_active !== true) {
      return reply(req, { ok: false, error: "An active Owner account is required" }, 403);
    }

    const lastSeenAt = new Date().toISOString();
    const { error: upsertError } = await db.from("owner_presence")
      .upsert({ user_id: auth.user.id, last_seen_at: lastSeenAt }, { onConflict: "user_id" });
    if (upsertError) throw upsertError;

    return reply(req, { ok: true, last_seen_at: lastSeenAt });
  } catch {
    return reply(req, { ok: false, error: "Presence heartbeat could not be saved" }, 500);
  }
});
