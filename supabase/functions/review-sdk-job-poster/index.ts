import { createClient } from "npm:@supabase/supabase-js@2";
import { issueR2MediaCapability } from "../_shared/r2MediaCapability.ts";

const url = Deno.env.get("SUPABASE_URL");
const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
const anonKey = Deno.env.get("SUPABASE_ANON_KEY");
if (!url || !serviceRoleKey || !anonKey) throw new Error("Missing Supabase service configuration");
const adminDb = createClient(url, serviceRoleKey, { auth: { persistSession: false, autoRefreshToken: false } });
const privateBucket = "hs-pending-business-media";
const publicBucket = "Hello Sadiqabad";
const maxBytes = 5 * 1024 * 1024;
const MEDIA_API_BASE = "https://hellosadiqabad.com/api/media";
const allowedOrigins = (Deno.env.get("ALLOWED_ORIGINS") ??
  "https://hello-sadiqabad-2bs.pages.dev,https://hellosadiqabad.com,https://www.hellosadiqabad.com,http://localhost:3000,http://localhost:5173")
  .split(",").map((value) => value.trim()).filter(Boolean);

function response(req: Request, data: unknown, status = 200) {
  const origin = req.headers.get("origin") ?? "";
  if (origin && !allowedOrigins.includes(origin)) return Response.json({ ok: false, error: "Origin not allowed" }, { status: 403 });
  return Response.json(data, { status, headers: {
    "Access-Control-Allow-Origin": origin || allowedOrigins[0],
    "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
    "Access-Control-Allow-Methods": "POST, OPTIONS", "Vary": "Origin", "Cache-Control": "no-store",
  }});
}
function bearer(req: Request) {
  const value = req.headers.get("authorization") ?? "";
  return value.toLowerCase().startsWith("bearer ") ? value.slice(7).trim() : null;
}
function uuid(value: unknown): value is string {
  return typeof value === "string" && /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(value);
}
function sniff(bytes: Uint8Array): "image/jpeg" | "image/png" | "image/webp" | null {
  if (bytes.length >= 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) return "image/jpeg";
  if (bytes.length >= 8 && bytes[0] === 0x89 && bytes[1] === 0x50 && bytes[2] === 0x4e && bytes[3] === 0x47 && bytes[4] === 0x0d && bytes[5] === 0x0a && bytes[6] === 0x1a && bytes[7] === 0x0a) return "image/png";
  if (bytes.length >= 12 && String.fromCharCode(...bytes.slice(0, 4)) === "RIFF" && String.fromCharCode(...bytes.slice(8, 12)) === "WEBP") return "image/webp";
  return null;
}
async function removeIfPresent(bucket: string, path: string) {
  const slash = path.lastIndexOf("/");
  const { data, error } = await adminDb.storage.from(bucket).list(path.slice(0, slash));
  if (error) throw error;
  if ((data ?? []).some((entry) => entry.name === path.slice(slash + 1))) {
    const { error: removeError } = await adminDb.storage.from(bucket).remove([path]);
    if (removeError) throw removeError;
  }
}
async function callMediaApi(endpoint: "private" | "ops", capability: string, body?: unknown) {
  return await fetch(`${MEDIA_API_BASE}/${endpoint}`, {
    method: "POST",
    headers: {
      "X-Media-Capability": capability,
      ...(body === undefined ? {} : { "Content-Type": "application/json" }),
    },
    ...(body === undefined ? {} : { body: JSON.stringify(body) }),
  });
}
async function deleteR2Object(scope: "private" | "public", path: string, actorId: string, jobId: string) {
  try {
    const capability = await issueR2MediaCapability(adminDb, {
      operation: scope === "private" ? "delete_private" : "delete_public",
      bucketScope: scope,
      objectKey: path,
      createdBy: actorId,
      metadata: { workflow: "sdk_job_poster_review_cleanup", job_id: jobId },
    });
    const result = await callMediaApi("ops", capability.token);
    const payload = await result.json().catch(() => null);
    return result.ok && payload?.ok === true;
  } catch {
    return false;
  }
}

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return response(req, { ok: true });
  if (req.method !== "POST") return response(req, { ok: false, error: "Method not allowed" }, 405);
  let copiedPath: string | null = null;
  let copiedIsR2 = false;
  let actorId: string | null = null;
  let currentJobId: string | null = null;
  try {
    const token = bearer(req);
    if (!token) return response(req, { ok: false, error: "Sign in with an Admin account" }, 401);
    const { data: auth, error: authError } = await adminDb.auth.getUser(token);
    if (authError || !auth.user) return response(req, { ok: false, error: "Sign in with an Admin account" }, 401);
    actorId = auth.user.id;

    const { data: profile, error: profileError } = await adminDb.from("profiles")
      .select("role,is_active").eq("id", auth.user.id).maybeSingle();
    if (profileError || !profile || profile.is_active !== true) return response(req, { ok: false, error: "Active Admin access is required" }, 403);
    let permitted = profile.role === "super_admin";
    if (!permitted && profile.role === "staff") {
      const { data: staff, error: staffError } = await adminDb.from("staff_members")
        .select("permissions,is_active").eq("user_id", auth.user.id).maybeSingle();
      permitted = !staffError && staff?.is_active === true && staff.permissions?.["sdk_jobs.manage"] === true;
    }
    if (!permitted) return response(req, { ok: false, error: "sdk_jobs.manage permission is required" }, 403);

    const body = await req.json().catch(() => null) as Record<string, unknown> | null;
    if (!body || !uuid(body.job_id) || !["preview", "approve", "reject"].includes(String(body.action))) {
      return response(req, { ok: false, error: "Invalid poster review action" }, 400);
    }
    const { data: job, error: jobError } = await adminDb.from("sdk_jobs")
      .select("id,slug,employer_owner_id,pending_media_path,approved_image_url,status")
      .eq("id", body.job_id).maybeSingle();
    if (jobError || !job) return response(req, { ok: false, error: "SDK Job not found" }, 404);
    currentJobId = job.id;
    if (job.status !== "pending_review" || !job.pending_media_path) {
      return response(req, { ok: false, error: "This job has no poster awaiting review" }, 409);
    }
    const suffix = `${job.id}/${job.employer_owner_id}/`;
    const r2Prefix = `r2-sdk-jobs/pending/${suffix}`;
    const legacyPrefix = `sdk-jobs/pending/${suffix}`;
    const fileName = job.pending_media_path.startsWith(r2Prefix)
      ? job.pending_media_path.slice(r2Prefix.length)
      : job.pending_media_path.startsWith(legacyPrefix)
        ? job.pending_media_path.slice(legacyPrefix.length)
        : "";
    const isR2 = job.pending_media_path.startsWith(r2Prefix);
    if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}[.](jpg|png|webp)$/i.test(fileName)) {
      return response(req, { ok: false, error: "Pending poster path failed ownership validation" }, 403);
    }

    if (body.action === "preview") {
      if (!isR2) return response(req, { ok: false, error: "Legacy poster preview is served by the existing private Storage URL" }, 409);
      const capability = await issueR2MediaCapability(adminDb, {
        operation: "read_private", bucketScope: "private", objectKey: job.pending_media_path,
        createdBy: auth.user.id,
        metadata: { workflow: "sdk_job_poster_admin_preview", job_id: job.id },
      });
      return response(req, { ok: true, data: { preview_url: `${MEDIA_API_BASE}/private`, capability: capability.token } });
    }

    const userDb = createClient(url, anonKey, {
      auth: { persistSession: false, autoRefreshToken: false },
      global: { headers: { Authorization: `Bearer ${token}` } },
    });

    if (body.action === "reject") {
      const { error: updateError } = await userDb.from("sdk_jobs")
        .update({ pending_media_path: null })
        .eq("id", job.id).eq("status", "pending_review").select("id").single();
      if (updateError) return response(req, { ok: false, error: "Poster rejection could not be saved" }, 409);
      let cleanupPending = false;
      if (isR2) cleanupPending = !await deleteR2Object("private", job.pending_media_path, auth.user.id, job.id);
      else await removeIfPresent(privateBucket, job.pending_media_path).catch(() => { cleanupPending = true; });
      await adminDb.from("sdk_job_status_history").insert({
        job_id: job.id, actor_id: auth.user.id, action: "poster_rejected",
        old_status: job.status, new_status: job.status,
      });
      return response(req, { ok: true, action: "reject", cleanup_pending: cleanupPending });
    }

    let bytes: Uint8Array;
    if (isR2) {
      const readCapability = await issueR2MediaCapability(adminDb, {
        operation: "read_private", bucketScope: "private", objectKey: job.pending_media_path,
        createdBy: auth.user.id,
        metadata: { workflow: "sdk_job_poster_admin_approval_validation", job_id: job.id },
      });
      const privateResponse = await callMediaApi("private", readCapability.token);
      if (!privateResponse.ok) return response(req, { ok: false, error: "Private R2 poster is missing or unreadable" }, 409);
      bytes = new Uint8Array(await privateResponse.arrayBuffer());
    } else {
      const { data: object, error: downloadError } = await adminDb.storage.from(privateBucket).download(job.pending_media_path);
      if (downloadError || !object) return response(req, { ok: false, error: "Private poster file is missing or unreadable" }, 409);
      bytes = new Uint8Array(await object.arrayBuffer());
    }
    if (bytes.length <= 0 || bytes.length > maxBytes) return response(req, { ok: false, error: "Poster must be 5 MB or smaller" }, 400);
    const mime = sniff(bytes);
    if (!mime) return response(req, { ok: false, error: "Poster content is not a valid JPEG, PNG or WebP image" }, 400);
    const extension = mime === "image/jpeg" ? "jpg" : mime === "image/png" ? "png" : "webp";
    if (!job.pending_media_path.toLowerCase().endsWith("." + extension)) {
      return response(req, { ok: false, error: "Poster file extension does not match its actual image type" }, 400);
    }

    const publicPath = `sdk-jobs/${job.slug}/${crypto.randomUUID()}.${extension}`;
    let publicUrl: string;
    if (isR2) {
      const copyCapability = await issueR2MediaCapability(adminDb, {
        operation: "copy_private_public", bucketScope: "private", objectKey: job.pending_media_path,
        createdBy: auth.user.id,
        metadata: { workflow: "sdk_job_poster_approval", job_id: job.id, destination_key: publicPath },
      });
      copiedPath = publicPath;
      copiedIsR2 = true;
      const copyResponse = await callMediaApi("ops", copyCapability.token);
      const copyResult = await copyResponse.json().catch(() => null);
      if (copyResult?.data?.already_exists === true) {
        copiedPath = null;
        return response(req, { ok: false, error: "A public poster key collision was detected; please retry the approval" }, 409);
      }
      if (!copyResponse.ok || !copyResult?.ok || copyResult?.data?.object_key !== publicPath) {
        await deleteR2Object("public", publicPath, auth.user.id, job.id);
        copiedPath = null;
        return response(req, { ok: false, error: "Approved poster could not be promoted to public R2 media" }, 503);
      }
      publicUrl = `https://media.hellosadiqabad.com/${publicPath}`;
      if (copyResult?.data?.public_url !== publicUrl) {
        await deleteR2Object("public", publicPath, auth.user.id, job.id);
        copiedPath = null;
        return response(req, { ok: false, error: "Public R2 poster URL did not match the approved object" }, 503);
      }
    } else {
      const { error: copyError } = await adminDb.storage.from(privateBucket)
        .copy(job.pending_media_path, publicPath, { destinationBucket: publicBucket });
      if (copyError) return response(req, { ok: false, error: "Approved poster could not be promoted to public media" }, 503);
      const { data: publicData } = adminDb.storage.from(publicBucket).getPublicUrl(publicPath);
      publicUrl = publicData.publicUrl;
    }
    copiedPath = publicPath;

    const { error: authorizationError } = await adminDb.rpc("authorize_sdk_job_admin_action", {
      p_job_id: job.id, p_actor_id: auth.user.id, p_action: "approve_poster", p_image_url: publicUrl,
    });
    if (authorizationError) {
      if (copiedIsR2) await deleteR2Object("public", publicPath, auth.user.id, job.id);
      else await removeIfPresent(publicBucket, publicPath).catch(() => undefined);
      copiedPath = null;
      return response(req, { ok: false, error: "Poster approval authorization could not be recorded" }, 409);
    }
    const { data: updated, error: updateError } = await userDb.from("sdk_jobs")
      .update({ approved_image_url: publicUrl, pending_media_path: null })
      .eq("id", job.id).eq("status", "pending_review").select("id").single();
    if (updateError || !updated) {
      if (copiedIsR2) await deleteR2Object("public", publicPath, auth.user.id, job.id);
      else await removeIfPresent(publicBucket, publicPath).catch(() => undefined);
      copiedPath = null;
      return response(req, { ok: false, error: "Poster was copied but approval could not be recorded; public copy was rolled back" }, 409);
    }

    let cleanupPending = false;
    if (isR2) cleanupPending = !await deleteR2Object("private", job.pending_media_path, auth.user.id, job.id);
    else await removeIfPresent(privateBucket, job.pending_media_path).catch(() => { cleanupPending = true; });
    await adminDb.from("sdk_job_status_history").insert({
      job_id: job.id, actor_id: auth.user.id, action: "poster_approved",
      old_status: job.status, new_status: job.status,
    });
    copiedPath = null;
    return response(req, { ok: true, action: "approve", image_url: publicUrl, cleanup_pending: cleanupPending });
  } catch {
    if (copiedPath) {
      if (copiedIsR2 && actorId && currentJobId) await deleteR2Object("public", copiedPath, actorId, currentJobId);
      else if (!copiedIsR2) await removeIfPresent(publicBucket, copiedPath).catch(() => undefined);
    }
    return response(req, { ok: false, error: "SDK Jobs poster review failed" }, 500);
  }
});