import { createClient } from "npm:@supabase/supabase-js@2";
import { issueR2MediaCapability } from "../_shared/r2MediaCapability.ts";

const url = Deno.env.get("SUPABASE_URL");
const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
if (!url || !serviceRoleKey) throw new Error("Missing Supabase service configuration");
const db = createClient(url, serviceRoleKey, { auth: { persistSession: false, autoRefreshToken: false } });
const allowedOrigins = (Deno.env.get("ALLOWED_ORIGINS") ??
  "https://hello-sadiqabad-2bs.pages.dev,https://hellosadiqabad.com,https://www.hellosadiqabad.com,http://localhost:3000,http://localhost:5173")
  .split(",").map((value) => value.trim()).filter(Boolean);
const MAX_COMPRESSED_BYTES = 8 * 1024 * 1024;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

function reply(req: Request, data: unknown, status = 200) {
  const origin = req.headers.get("origin") ?? "";
  if (origin && !allowedOrigins.includes(origin)) return Response.json({ ok: false, error: "Origin not allowed" }, { status: 403 });
  return Response.json(data, { status, headers: {
    "Access-Control-Allow-Origin": origin || allowedOrigins[0],
    "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
    "Access-Control-Allow-Methods": "POST, OPTIONS", "Vary": "Origin", "Cache-Control": "no-store",
  }});
}
async function hash(value: string) {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(value));
  return Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, "0")).join("");
}
async function limited(key: string, count: number, seconds: number) {
  const { data, error } = await db.rpc("check_rate_limit", { p_key: key, p_limit: count, p_window_seconds: seconds });
  if (error) throw new Error("The photo upload rate limit could not be checked. Please retry shortly.");
  return data === true;
}

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return reply(req, { ok: true });
  if (req.method !== "POST") return reply(req, { ok: false, error: "Method not allowed" }, 405);
  try {
    const body = await req.json().catch(() => null) as Record<string, unknown> | null;
    const businessId = typeof body?.business_id === "string" ? body.business_id : "";
    const mime = body?.mime_type;
    const size = Number(body?.file_size_bytes);
    if (!UUID.test(businessId) || mime !== "image/webp" || !Number.isInteger(size) || size <= 0 || size > MAX_COMPRESSED_BYTES) {
      return reply(req, { ok: false, error: "A compressed WebP profile photo up to 8 MB is required." }, 400);
    }

    const ip = req.headers.get("cf-connecting-ip") ?? req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "unknown";
    if (!await limited("owner-claim-photo:ip:" + await hash(ip), 12, 3600)) {
      return reply(req, { ok: false, error: "Too many photo upload attempts. Please try again later." }, 429);
    }
    if (!await limited("owner-claim-photo:business:" + businessId, 5, 86400)) {
      return reply(req, { ok: false, error: "This business has reached its daily claim-photo request limit." }, 429);
    }

    const { data: business, error: businessError } = await db.from("businesses")
      .select("id,status,owner_id").eq("id", businessId).maybeSingle();
    if (businessError) throw new Error("Business availability could not be verified. Please retry shortly.");
    if (!business || business.status !== "published" || business.owner_id) {
      return reply(req, { ok: false, error: "This business is not currently available for an ownership claim." }, 409);
    }
    // Multiple applicants may submit claims for the same business; Admin decides who is verified.
    const path = "owner-registration-photos/" + businessId + "/" + crypto.randomUUID() + ".webp";
    const upload = await issueR2MediaCapability(db, {
      operation: "upload", bucketScope: "private", objectKey: path,
      contentType: "image/webp", expectedSizeBytes: size, createdBy: null,
      metadata: { workflow: "public_owner_business_claim_photo", business_id: businessId },
    });
    const cleanup = await issueR2MediaCapability(db, {
      operation: "delete_private", bucketScope: "private", objectKey: path, createdBy: null,
      metadata: { workflow: "public_owner_business_claim_photo_cleanup", business_id: businessId },
    });
    return reply(req, { ok: true, data: { r2: {
      path, capability: upload.token, cleanup_capability: cleanup.token, upload_url: "/api/media/upload",
    }}}, 201);
  } catch (error) {
    console.error("create-owner-registration-photo-upload failed", {
      error_name: error instanceof Error ? error.name : "UnknownError",
    });
    return reply(req, {
      ok: false, error: error instanceof Error ? error.message : "Secure profile photo upload could not be prepared.",
      retryable: true,
    }, 503);
  }
});