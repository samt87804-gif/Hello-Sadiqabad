import { createClient } from "npm:@supabase/supabase-js@2";

const supabaseUrl = Deno.env.get("SUPABASE_URL");
const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
if (!supabaseUrl || !serviceRoleKey) throw new Error("Missing Supabase service configuration");

const db = createClient(supabaseUrl, serviceRoleKey, {
  auth: { persistSession: false, autoRefreshToken: false },
});
const NO_STORE = { "Cache-Control": "no-store" };

function json(data: unknown, status = 200) {
  return Response.json(data, { status, headers: NO_STORE });
}

async function hashToken(token: string): Promise<string> {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(token));
  return Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, "0")).join("");
}

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: NO_STORE });
  if (req.method !== "POST") return json({ ok: false, error: "Method not allowed" }, 405);

  // This endpoint intentionally has verify_jwt=false: possession of a random,
  // short-lived, single-use 256-bit capability is the authorization mechanism.
  // The Supabase gateway still requires this project's public API key.
  const apiKey = req.headers.get("apikey") ?? "";
  if (!apiKey.startsWith("sb_publishable_")) {
    return json({ ok: false, error: "A valid project API key is required" }, 401);
  }

  const declaredLength = Number(req.headers.get("content-length") ?? 0);
  if (declaredLength > 2_048) return json([], 200);

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return json([], 200);
  }
  if (!body || typeof body !== "object" || Array.isArray(body)) return json([], 200);
  const token = (body as Record<string, unknown>).p_token;
  if (typeof token !== "string" || !/^[A-Za-z0-9_-]{43}$/.test(token)) return json([], 200);

  try {
    const tokenHash = await hashToken(token);
    const now = new Date().toISOString();
    const { data, error } = await db.from("r2_media_capabilities")
      .update({ consumed_at: now })
      .eq("token_hash", tokenHash)
      .is("consumed_at", null)
      .gt("expires_at", now)
      .select("operation,bucket_scope,object_key,content_type,expected_size_bytes,metadata")
      .maybeSingle();

    if (error) return json({ ok: false, error: "Media authorization is temporarily unavailable" }, 503);
    return json(data ? [data] : []);
  } catch {
    return json({ ok: false, error: "Media authorization is temporarily unavailable" }, 503);
  }
});
