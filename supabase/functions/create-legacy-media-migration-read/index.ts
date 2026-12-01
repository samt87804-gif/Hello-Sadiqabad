import { createClient } from "npm:@supabase/supabase-js@2";

const supabaseUrl = Deno.env.get("SUPABASE_URL");
const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
if (!supabaseUrl || !serviceRoleKey) throw new Error("Missing Supabase service configuration");

const db = createClient(supabaseUrl, serviceRoleKey, {
  auth: { persistSession: false, autoRefreshToken: false },
});

const PUBLIC_BUCKET = "Hello Sadiqabad";
const PRIVATE_BUCKET = "hs-pending-business-media";
const ALLOWED_MIME_TYPES = new Set(["image/jpeg", "image/png", "image/webp"]);
const MAX_SOURCE_BYTES = 10 * 1024 * 1024;
// Hard-coded off until the Owner separately approves the pilot/full-copy checkpoint.
const LEGACY_MEDIA_MIGRATION_READ_ENABLED = false;
const ALLOWED_ORIGINS = new Set([
  "https://hellosadiqabad.com",
  "https://www.hellosadiqabad.com",
  "https://hello-sadiqabad-2bs.pages.dev",
  "http://localhost:3000",
  "http://localhost:5173",
  "http://127.0.0.1:5173",
]);

function response(req: Request, payload: unknown, status = 200) {
  const origin = req.headers.get("origin") ?? "";
  if (origin && !ALLOWED_ORIGINS.has(origin)) {
    return Response.json({ ok: false, error: "Origin not allowed" }, { status: 403 });
  }
  return Response.json(payload, {
    status,
    headers: {
      "Access-Control-Allow-Origin": origin || "https://hellosadiqabad.com",
      "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
      "Access-Control-Allow-Methods": "POST, OPTIONS",
      "Cache-Control": "no-store",
      "Vary": "Origin",
    },
  });
}

function bearer(req: Request): string | null {
  const value = req.headers.get("authorization") ?? "";
  return value.toLowerCase().startsWith("bearer ") ? value.slice(7).trim() || null : null;
}

function safeObjectPath(value: unknown): value is string {
  if (typeof value !== "string" || value.length < 1 || value.length > 1_024 || value.trim() !== value) return false;
  if (value.startsWith("/") || value.endsWith("/") || value.includes("\\") || value.includes("?") || value.includes("#")) return false;
  if (/[\u0000-\u001f\u007f]/.test(value)) return false;
  const parts = value.split("/");
  return parts.every((part) => part.length > 0 && part !== "." && part !== "..");
}

async function sha256(value: string): Promise<string> {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(value));
  return Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, "0")).join("");
}

async function allowRateLimit(key: string, limit: number): Promise<boolean> {
  const { data, error } = await db.rpc("check_rate_limit", {
    p_key: key,
    p_limit: limit,
    p_window_seconds: 60,
  });
  return !error && data === true;
}

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return response(req, { ok: true });
  if (req.method !== "POST") return response(req, { ok: false, error: "Method not allowed" }, 405);
  if (!LEGACY_MEDIA_MIGRATION_READ_ENABLED) {
    return response(req, { ok: false, error: "Legacy media reads are locked until the separate Owner copy approval checkpoint" }, 423);
  }

  try {
    const token = bearer(req);
    if (!token) return response(req, { ok: false, error: "Sign in as Super Admin first" }, 401);

    const { data: auth, error: authError } = await db.auth.getUser(token);
    if (authError || !auth.user) return response(req, { ok: false, error: "Your session is invalid or expired" }, 401);

    const { data: profile, error: profileError } = await db.from("profiles")
      .select("role,is_active")
      .eq("id", auth.user.id)
      .maybeSingle();
    if (profileError) return response(req, { ok: false, error: "Admin authorization could not be verified" }, 503);
    if (profile?.role !== "super_admin" || profile.is_active !== true) {
      return response(req, { ok: false, error: "Only an active Super Admin can migrate legacy media" }, 403);
    }

    const body = await req.json().catch(() => null) as Record<string, unknown> | null;
    const bucketId = body?.source_bucket;
    const objectPath = body?.object_path;
    if (![PUBLIC_BUCKET, PRIVATE_BUCKET].includes(String(bucketId)) || !safeObjectPath(objectPath)) {
      return response(req, { ok: false, error: "A valid legacy Storage bucket and object path are required" }, 400);
    }

    const ip = req.headers.get("cf-connecting-ip") ?? req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "";
    const ipHash = ip ? await sha256(ip) : "unknown";
    if (!await allowRateLimit("legacy-media-migration:user:" + auth.user.id, 120) ||
        !await allowRateLimit("legacy-media-migration:ip:" + ipHash, 180)) {
      return response(req, { ok: false, error: "Migration request limit reached. Wait one minute and retry." }, 429);
    }

    const sourceBucket = String(bucketId);
    const expectedPublic = sourceBucket === PUBLIC_BUCKET;
    const { data: bucketConfig, error: bucketConfigError } = await db.storage.getBucket(sourceBucket);
    if (bucketConfigError || bucketConfig?.public !== expectedPublic) {
      return response(req, { ok: false, error: "Legacy Storage bucket visibility does not match the approved migration mapping" }, 409);
    }

    const slash = objectPath.lastIndexOf("/");
    const folder = slash >= 0 ? objectPath.slice(0, slash) : "";
    const fileName = slash >= 0 ? objectPath.slice(slash + 1) : objectPath;
    const { data: entries, error: listError } = await db.storage.from(sourceBucket).list(folder, {
      limit: 100,
      search: fileName,
    });
    if (listError) return response(req, { ok: false, error: "Legacy Storage object could not be inspected" }, 503);
    const file = (entries ?? []).find((entry) => entry.name === fileName && entry.id !== null);
    if (!file || !file.metadata) return response(req, { ok: false, error: "Legacy Storage object was not found" }, 404);

    const sizeBytes = Number(file.metadata.size);
    const contentType = String(file.metadata.mimetype ?? file.metadata.contentType ?? "").toLowerCase();
    if (!Number.isSafeInteger(sizeBytes) || sizeBytes <= 0 || sizeBytes > MAX_SOURCE_BYTES ||
        !ALLOWED_MIME_TYPES.has(contentType)) {
      return response(req, { ok: false, error: "Legacy object type or size is outside the approved migration limits" }, 415);
    }

    const { data: signed, error: signedError } = await db.storage.from(sourceBucket)
      .createSignedUrl(objectPath, 120);
    if (signedError || !signed?.signedUrl) {
      return response(req, { ok: false, error: "A short-lived source read permission could not be created" }, 503);
    }

    return response(req, {
      ok: true,
      data: {
        signed_url: signed.signedUrl,
        source_bucket: sourceBucket,
        object_path: objectPath,
        size_bytes: sizeBytes,
        content_type: contentType,
        source_visibility: sourceBucket === PUBLIC_BUCKET ? "public" : "private",
      },
    });
  } catch {
    return response(req, { ok: false, error: "Legacy media migration authorization failed" }, 500);
  }
});
