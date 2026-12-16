import { createClient } from "npm:@supabase/supabase-js@2";
import { issueR2MediaCapability } from "../_shared/r2MediaCapability.ts";

const url = Deno.env.get("SUPABASE_URL");
const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
if (!url || !serviceRoleKey) throw new Error("Missing Supabase service configuration");

const db = createClient(url, serviceRoleKey, {
  auth: { persistSession: false, autoRefreshToken: false },
});
const MEDIA_API_BASE = "https://hellosadiqabad.com/api/media";
const allowedOrigins = (Deno.env.get("ALLOWED_ORIGINS") ??
  "https://hello-sadiqabad-2bs.pages.dev,https://hellosadiqabad.com,https://www.hellosadiqabad.com,http://localhost:3000,http://localhost:5173,http://127.0.0.1:5173")
  .split(",").map((value) => value.trim()).filter(Boolean);

function response(req: Request, data: unknown, status = 200) {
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

async function hashRateKey(value: string): Promise<string> {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(value));
  return Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, "0")).join("");
}

async function limited(key: string, limit: number, seconds: number) {
  const { data, error } = await db.rpc("check_rate_limit", {
    p_key: key, p_limit: limit, p_window_seconds: seconds,
  });
  return !error && data === true;
}

function isValidUuid(value: unknown): value is string {
  return typeof value === "string" &&
    /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(value);
}

function bearerToken(header: string | null): string | null {
  if (!header) return null;
  const value = header.trim();
  return value.toLowerCase().startsWith("bearer ") ? value.slice(7).trim() || null : null;
}

async function removeSupabaseObject(bucket: string, path: string) {
  const slash = path.lastIndexOf("/");
  if (slash < 1) throw new Error("Invalid storage object path");
  const folder = path.slice(0, slash);
  const fileName = path.slice(slash + 1);
  const { data, error } = await db.storage.from(bucket).list(folder);
  if (error) throw new Error("Storage object lookup failed");
  if (!(data ?? []).some((item) => item.name === fileName)) return;
  const { error: removeError } = await db.storage.from(bucket).remove([path]);
  if (removeError) throw new Error("Storage object removal failed");
}

async function removeR2Object(
  operation: "delete_private" | "delete_public",
  bucketScope: "private" | "public",
  path: string,
  actorId: string,
  jobId: string,
  assetId: string,
) {
  const capability = await issueR2MediaCapability(db, {
    operation,
    bucketScope,
    objectKey: path,
    createdBy: actorId,
    metadata: { workflow: "owner_media_cleanup", cleanup_job_id: jobId, asset_id: assetId },
  });
  const result = await fetch(`${MEDIA_API_BASE}/ops`, {
    method: "POST",
    headers: { "X-Media-Capability": capability.token },
  });
  if (!result.ok) throw new Error("R2 object removal failed");
}

async function processJob(jobId: string, actorId: string) {
  const { data: job, error: claimError } = await db.rpc("claim_business_media_cleanup_job", {
    p_job_id: jobId,
  });
  if (claimError) throw new Error("Cleanup job could not be claimed");
  if (!job || typeof job !== "object") return false;

  try {
    const privatePath = typeof job.private_storage_path === "string" ? job.private_storage_path : null;
    const privateBucket = typeof job.private_bucket_id === "string" ? job.private_bucket_id : null;
    if (privatePath && privateBucket === "sadiqabad-media-private") {
      await removeR2Object("delete_private", "private", privatePath, actorId, String(job.id), String(job.asset_id));
    } else if (privatePath && privateBucket === "hs-pending-business-media") {
      await removeSupabaseObject(privateBucket, privatePath);
    } else if (privatePath && privateBucket) {
      throw new Error("Unsupported private media storage");
    }

    const publicPath = typeof job.public_object_key === "string" ? job.public_object_key : null;
    if (publicPath && job.public_storage_backend === "r2") {
      await removeR2Object("delete_public", "public", publicPath, actorId, String(job.id), String(job.asset_id));
    } else if (publicPath && job.public_storage_backend === "supabase") {
      await removeSupabaseObject("Hello Sadiqabad", publicPath);
    } else if (publicPath && job.public_storage_backend) {
      throw new Error("Unsupported public media storage");
    }

    const { error: finishError } = await db.rpc("finish_business_media_cleanup_job", {
      p_job_id: job.id, p_success: true, p_error: null,
    });
    if (finishError) throw new Error("Cleanup result could not be saved");
    return true;
  } catch {
    await db.rpc("finish_business_media_cleanup_job", {
      p_job_id: job.id, p_success: false, p_error: "Media object cleanup failed; retry is scheduled",
    });
    return false;
  }
}

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return response(req, { ok: true });
  if (req.method !== "POST") return response(req, { ok: false, error: "Method not allowed" }, 405);

  try {
    const token = bearerToken(req.headers.get("authorization"));
    if (!token) return response(req, { ok: false, error: "Authentication required" }, 401);
    const { data: auth, error: authError } = await db.auth.getUser(token);
    if (authError || !auth.user) return response(req, { ok: false, error: "Authentication required" }, 401);

    const body = await req.json().catch(() => null) as Record<string, unknown> | null;
    if (!body || body.mode !== "retry" || !isValidUuid(body.business_id)) {
      return response(req, { ok: false, error: "Invalid media cleanup request" }, 400);
    }
    const businessId = body.business_id;

    const { data: profile, error: profileError } = await db.from("profiles")
      .select("role,is_active").eq("id", auth.user.id).maybeSingle();
    if (profileError || profile?.role !== "owner" || profile.is_active !== true) {
      return response(req, { ok: false, error: "An active Owner account is required" }, 403);
    }
    const { data: business, error: businessError } = await db.from("businesses")
      .select("id").eq("id", businessId).eq("owner_id", auth.user.id).maybeSingle();
    if (businessError || !business) {
      return response(req, { ok: false, error: "You can clean up media only for your own business" }, 403);
    }

    const ownerKey = await hashRateKey(`${auth.user.id}:${businessId}`);
    if (!await limited(`business-media:owner-cleanup:${ownerKey}`, 20, 3_600)) {
      return response(req, { ok: false, error: "Too many cleanup attempts. Please try again later." }, 429);
    }

    const staleBefore = new Date(Date.now() - 10 * 60 * 1_000).toISOString();
    await db.from("business_media_cleanup_jobs")
      .update({
        status: "retry",
        next_attempt_at: new Date().toISOString(),
        last_error: "Previous cleanup attempt did not finish",
        updated_at: new Date().toISOString(),
      })
      .eq("business_id", businessId)
      .eq("status", "processing")
      .lt("updated_at", staleBefore);

    const { data: dueJobs, error: jobsError } = await db.from("business_media_cleanup_jobs")
      .select("id")
      .eq("business_id", businessId)
      .in("status", ["pending", "retry"])
      .lte("next_attempt_at", new Date().toISOString())
      .order("created_at", { ascending: true })
      .limit(10);
    if (jobsError) return response(req, { ok: false, error: "Pending media cleanup could not be loaded" }, 503);

    let processed = 0;
    let failed = 0;
    for (const job of dueJobs ?? []) {
      const success = await processJob(job.id, auth.user.id);
      processed += 1;
      if (!success) failed += 1;
    }

    const { count, error: countError } = await db.from("business_media_cleanup_jobs")
      .select("id", { count: "exact", head: true })
      .eq("business_id", businessId)
      .in("status", ["pending", "processing", "retry"]);
    if (countError) return response(req, { ok: false, error: "Media cleanup status could not be checked" }, 503);

    return response(req, {
      ok: true,
      processed,
      failed,
      pending_jobs: count ?? 0,
      cleanup_complete: (count ?? 0) === 0,
    });
  } catch {
    return response(req, { ok: false, error: "Media cleanup is temporarily unavailable" }, 503);
  }
});
