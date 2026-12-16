import { createClient } from "npm:@supabase/supabase-js@2";
import { issueR2MediaCapability } from "../_shared/r2MediaCapability.ts";

const url = Deno.env.get("SUPABASE_URL");
const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
if (!url || !serviceRoleKey) throw new Error("Missing Supabase service configuration");
const db = createClient(url, serviceRoleKey, { auth: { persistSession: false, autoRefreshToken: false } });
const allowedOrigins = (Deno.env.get("ALLOWED_ORIGINS") ??
  "https://hello-sadiqabad-2bs.pages.dev,https://hellosadiqabad.com,https://www.hellosadiqabad.com,http://localhost:3000,http://localhost:5173")
  .split(",").map((value) => value.trim()).filter(Boolean);
const MEDIA_API_BASE = "https://hellosadiqabad.com/api/media";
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
  if (error) throw new Error("The registration rate limit could not be checked. Please retry shortly.");
  return data === true;
}
async function cleanupPrivate(path: string, businessId: string) {
  const capability = await issueR2MediaCapability(db, {
    operation: "delete_private", bucketScope: "private", objectKey: path, createdBy: null,
    metadata: { workflow: "public_owner_business_claim_rollback", business_id: businessId },
  });
  const response = await fetch(MEDIA_API_BASE + "/ops", {
    method: "POST", headers: { "X-Media-Capability": capability.token },
  });
  return response.ok;
}
async function revokeClientCleanupCapability(path: string) {
  // Once submission reaches the server, an older browser tab must no longer be able
  // to delete a photo that this request may already have committed.
  const { error } = await db.from("r2_media_capabilities")
    .update({ consumed_at: new Date().toISOString() })
    .eq("object_key", path).eq("operation", "delete_private")
    .eq("bucket_scope", "private").is("consumed_at", null);
  if (error) throw new Error("The uploaded photo cleanup permission could not be secured. Please retry.");
}
function isWebp(bytes: Uint8Array) {
  return bytes.length >= 12 &&
    String.fromCharCode(...bytes.slice(0, 4)) === "RIFF" &&
    String.fromCharCode(...bytes.slice(8, 12)) === "WEBP";
}
async function readBody(req: Request): Promise<Record<string, unknown> | null> {
  const declared = Number(req.headers.get("content-length") ?? 0);
  if (declared > 12_288) { await req.body?.cancel(); return null; }
  const reader = req.body?.getReader();
  if (!reader) return null;
  const chunks: Uint8Array[] = [];
  let total = 0;
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      if (!value) continue;
      total += value.byteLength;
      if (total > 12_288) { await reader.cancel(); return null; }
      chunks.push(value);
    }
  } catch { return null; }
  const bytes = new Uint8Array(total);
  let offset = 0;
  for (const chunk of chunks) { bytes.set(chunk, offset); offset += chunk.byteLength; }
  try {
    const parsed: unknown = JSON.parse(new TextDecoder().decode(bytes));
    return parsed && typeof parsed === "object" && !Array.isArray(parsed) ? parsed as Record<string, unknown> : null;
  } catch { return null; }
}

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return reply(req, { ok: true });
  if (req.method !== "POST") return reply(req, { ok: false, error: "Method not allowed" }, 405);

  let createdUserId: string | null = null;
  let photoPath: string | null = null;
  let businessId = "";
  let submissionKey: string | null = null;
  let claimEmail: string | null = null;
  let stage = "request_start";
  const cleanupUploadedPhoto = async () => {
    if (!photoPath || !UUID.test(businessId) ||
        !new RegExp("^owner-registration-photos/" + businessId + "/[0-9a-f-]{36}\\.webp$", "i").test(photoPath)) return;
    const path = photoPath;
    photoPath = null;
    await cleanupPrivate(path, businessId).catch(() => false);
  };
  try {
    stage = "request_validation";
    const body = await readBody(req);
    if (!body) return reply(req, { ok: false, error: "Invalid or oversized request." }, 400);
    businessId = typeof body.business_id === "string" ? body.business_id : "";
    photoPath = typeof body.profile_photo_path === "string" ? body.profile_photo_path : null;
    if (body.website_hp) {
      if (photoPath && UUID.test(businessId) &&
          new RegExp("^owner-registration-photos/" + businessId + "/[0-9a-f-]{36}\\.webp$", "i").test(photoPath)) {
        await cleanupPrivate(photoPath, businessId).catch(() => false);
      }
      return reply(req, { ok: true });
    }
    submissionKey = typeof body.claim_submission_key === "string" ? body.claim_submission_key : null;
    if (submissionKey && !UUID.test(submissionKey)) {
      await cleanupUploadedPhoto();
      return reply(req, { ok: false, error: "Invalid claim submission reference. Please retry the form." }, 400);
    }
    const fullName = typeof body.full_name === "string" ? body.full_name.trim() : "";
    const email = typeof body.email === "string" ? body.email.trim().toLowerCase() : "";
    claimEmail = email;
    const phone = typeof body.phone === "string" ? body.phone.trim() : "";
    const password = typeof body.password === "string" ? body.password : "";

    if (!UUID.test(businessId) || fullName.length < 2 || fullName.length > 120 ||
        !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 254 ||
        phone.length < 5 || phone.length > 30 || phone.replace(/\D/g, "").length < 10 ||
        password.length < 8 || password.length > 72 ||
        !photoPath || !new RegExp("^owner-registration-photos/" + businessId + "/[0-9a-f-]{36}\\.webp$", "i").test(photoPath)) {
      await cleanupUploadedPhoto();
      return reply(req, { ok: false, error: "Please provide valid registration details and a compressed profile photo." }, 400);
    }
    
    stage = "cleanup_capability_revoke";
    await revokeClientCleanupCapability(photoPath);

    if (submissionKey) {
      const { data: keyedRequest, error: keyedError } = await db.from("owner_registration_requests")
        .select("id,email,business_id,status,profile_photo_path")
        .eq("claim_submission_key", submissionKey).maybeSingle();
      if (keyedError) throw new Error("The previous ownership submission could not be checked. Please retry shortly.");
      if (keyedRequest) {
        if (keyedRequest.email.toLowerCase() === email && keyedRequest.business_id === businessId &&
            ["pending", "processing", "approved"].includes(keyedRequest.status)) {
          if (keyedRequest.profile_photo_path !== photoPath) await cleanupUploadedPhoto();
          else photoPath = null;
          return reply(req, { ok: true, data: { request_id: keyedRequest.id }, replayed: true }, 201);
        }
        await cleanupUploadedPhoto();
        return reply(req, { ok: false, error: "This submission reference is already linked to another request. Reopen the form and try again." }, 409);
      }
    }

    const { data: sameBusinessRequest, error: sameBusinessError } = await db.from("owner_registration_requests")
      .select("id,email,business_id,status,profile_photo_path")
      .eq("email", email).eq("business_id", businessId).is("submission_id", null)
      .in("status", ["pending", "processing", "approved"]).maybeSingle();
    if (sameBusinessError) throw new Error("The existing ownership request could not be checked. Please retry shortly.");
    if (sameBusinessRequest) {
      await cleanupUploadedPhoto();
      return reply(req, { ok: true, data: { request_id: sameBusinessRequest.id }, replayed: true, already_submitted: true }, 201);
    }

    const { data: otherActiveRequest, error: otherActiveError } = await db.from("owner_registration_requests")
      .select("id,business_id").eq("email", email).is("submission_id", null)
      .in("status", ["pending", "processing", "approved"]).maybeSingle();
    if (otherActiveError) throw new Error("The existing Owner account could not be checked. Please retry shortly.");
    if (otherActiveRequest) {
      await cleanupUploadedPhoto();
      return reply(req, { ok: false, error: "An active Owner request already exists for this email. Please contact Admin before submitting another business claim." }, 409);
    }

    stage = "rate_limit_check";
    const ip = req.headers.get("cf-connecting-ip") ?? req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "unknown";
    // A shared public IP can represent many genuine owners; allow normal shared-network traffic while retaining independent IP and email abuse guards.
    if (!await limited("owner-business-claim:ip:" + await hash(ip), 50, 86400)) {
      await cleanupUploadedPhoto();
      return reply(req, { ok: false, error: "Too many ownership requests. Please try again tomorrow." }, 429);
    }
    if (!await limited("owner-business-claim:email:" + await hash(email), 50, 86400)) {
      await cleanupUploadedPhoto();
      return reply(req, { ok: false, error: "This email has reached the daily registration limit." }, 429);
    }

    stage = "existing_photo_check";
    const { data: byPhoto, error: byPhotoError } = await db.from("owner_registration_requests")
      .select("id,email,business_id,status").eq("profile_photo_path", photoPath).maybeSingle();
    if (byPhotoError) throw new Error("The ownership request could not be checked.");
    if (byPhoto && byPhoto.email.toLowerCase() === email && byPhoto.business_id === businessId &&
        ["pending", "processing", "approved"].includes(byPhoto.status)) {
      photoPath = null;
      return reply(req, { ok: true, data: { request_id: byPhoto.id }, replayed: true }, 201);
    }

    stage = "business_validation";
    const { data: business, error: businessError } = await db.from("businesses")
      .select("id,name_en,status,owner_id").eq("id", businessId).maybeSingle();
    if (businessError) throw new Error("Business availability could not be verified. Please retry shortly.");
    if (!business || business.status !== "published" || business.owner_id) {
      await cleanupUploadedPhoto();
      return reply(req, { ok: false, error: "This business is no longer available for an ownership claim." }, 409);
    }
    // Do not block another applicant for this business. Ownership is decided atomically at Admin approval.
    stage = "private_photo_validation";
    const previewCapability = await issueR2MediaCapability(db, {
      operation: "read_private", bucketScope: "private", objectKey: photoPath, createdBy: null,
      metadata: { workflow: "public_owner_business_claim_photo_validation", business_id: businessId },
    });
    const photoResponse = await fetch(MEDIA_API_BASE + "/private", {
      method: "POST", headers: { "X-Media-Capability": previewCapability.token },
    });
    if (photoResponse.status >= 500 || photoResponse.status === 429) {
      throw new Error("Private profile photo verification is temporarily unavailable. Please retry.");
    }
    if (!photoResponse.ok) {
      await cleanupUploadedPhoto();
      return reply(req, { ok: false, error: "The uploaded profile photo could not be verified. Please upload it again." }, 422);
    }
    const photoBytes = new Uint8Array(await photoResponse.arrayBuffer());
    const photoMime = (photoResponse.headers.get("content-type") ?? "").split(";")[0].trim().toLowerCase();
    if (photoBytes.length <= 0 || photoBytes.length > MAX_COMPRESSED_BYTES ||
        photoMime !== "image/webp" || !isWebp(photoBytes)) {
      await cleanupUploadedPhoto();
      return reply(req, { ok: false, error: "The profile photo must be a valid compressed WebP image up to 8 MB." }, 422);
    }

    stage = "auth_user_create";
    const { data: created, error: createError } = await db.auth.admin.createUser({
      email, password, email_confirm: true, user_metadata: { full_name: fullName },
    });
    if (createError || !created.user) {
      let replayedRequest: { id: string; email: string; business_id: string | null; status: string } | null = null;
      // A previous request may have committed while its HTTP response was interrupted.
      for (let attempt = 0; attempt < 4 && !replayedRequest; attempt++) {
        const { data: existing } = await db.from("owner_registration_requests")
          .select("id,email,business_id,status").eq("email", email).eq("business_id", businessId)
          .is("submission_id", null).in("status", ["pending", "processing", "approved"]).maybeSingle();
        if (existing && existing.email.toLowerCase() === email && existing.business_id === businessId) {
          replayedRequest = existing;
          break;
        }
        if (attempt < 3) await new Promise((resolve) => setTimeout(resolve, 150));
      }
      if (replayedRequest) {
        await cleanupUploadedPhoto();
        return reply(req, { ok: true, data: { request_id: replayedRequest.id }, replayed: true, already_submitted: true }, 201);
      }
      await cleanupUploadedPhoto();
      const duplicate = createError?.message?.toLowerCase().includes("already") ||
        createError?.message?.toLowerCase().includes("registered");
      return reply(req, {
        ok: false,
        error: duplicate
          ? "This email is already registered. If you already submitted an ownership request, Admin can find it under Owner Registration Requests."
          : "The Owner account could not be created. Please retry the request.",
        retryable: !duplicate,
      }, duplicate ? 409 : 503);
    }
    createdUserId = created.user.id;

    stage = "auth_account_lock";
    const { error: lockError } = await db.auth.admin.updateUserById(createdUserId, {
      app_metadata: { ...(created.user.app_metadata ?? {}), owner_registration_status: "pending_admin_approval" },
      ban_duration: "876000h",
    });
    if (lockError) throw new Error("The new Owner account could not be safely locked pending Admin approval.");

    stage = "owner_profile_lock";
    const { data: inactiveProfile, error: profileError } = await db.from("profiles")
      .update({ is_active: false, full_name: fullName, phone, updated_at: new Date().toISOString() })
      .eq("id", createdUserId).eq("role", "owner")
      .select("id,role,is_active").maybeSingle();
    if (profileError || !inactiveProfile || inactiveProfile.role !== "owner" || inactiveProfile.is_active !== false) {
      throw new Error("The new Owner account could not be safely locked pending Admin approval.");
    }

    stage = "registration_request_insert";
    const { data: inserted, error: insertError } = await db.from("owner_registration_requests").insert({
      full_name: fullName, email, phone, business_name: business.name_en,
      business_id: businessId, submission_id: null, direct_auth_user_id: createdUserId,
      profile_photo_path: photoPath, claim_submission_key: submissionKey, status: "pending",
    }).select("id").single();
    if (insertError || !inserted?.id) {
      const { data: existingRequest } = await db.from("owner_registration_requests")
        .select("id,email,business_id,status").eq("direct_auth_user_id", createdUserId).maybeSingle();
      if (!existingRequest?.id || existingRequest.email.toLowerCase() !== email || existingRequest.business_id !== businessId ||
          !["pending", "processing", "approved"].includes(existingRequest.status)) {
        throw new Error(insertError?.code === "23505"
          ? "A request for this business or email already exists."
          : "The ownership request could not be saved.");
      }
      createdUserId = null;
      await cleanupUploadedPhoto();
      return reply(req, { ok: true, data: { request_id: existingRequest.id }, replayed: true }, 201);
    }

    createdUserId = null;
    photoPath = null;
    return reply(req, { ok: true, data: { request_id: inserted.id } }, 201);
  } catch (error) {
    let accountCleanupFailed = false;
    let preservePhoto = false;
    if (createdUserId) {
      // Reconcile the insert before deleting the provisional Auth user. A database
      // response can be lost after commit; deleting that user would orphan a real request.
      const { data: committedRequest, error: commitCheckError } = await db.from("owner_registration_requests")
        .select("id,email,business_id,status")
        .eq("direct_auth_user_id", createdUserId).maybeSingle();
      if (commitCheckError) {
        accountCleanupFailed = true;
        preservePhoto = true;
      } else if (committedRequest) {
        const committedMatches = Boolean(claimEmail) &&
          committedRequest.email.toLowerCase() === claimEmail &&
          committedRequest.business_id === businessId &&
          ["pending", "processing", "approved"].includes(committedRequest.status);
        if (committedMatches) {
          createdUserId = null;
          photoPath = null;
          return reply(req, { ok: true, data: { request_id: committedRequest.id }, replayed: true }, 201);
        }
        accountCleanupFailed = true;
        preservePhoto = true;
      } else {
        const { error: deleteError } = await db.auth.admin.deleteUser(createdUserId);
        if (deleteError) accountCleanupFailed = true;
      }
      if (accountCleanupFailed) {
        const [{ error: banError }, { error: profileError }] = await Promise.all([
          db.auth.admin.updateUserById(createdUserId, { ban_duration: "876000h" }),
          db.from("profiles").update({ is_active: false }).eq("id", createdUserId),
        ]);
        console.error("submit-owner-business-claim requires Auth/request reconciliation", {
          business_id: businessId || null, stage, commit_check_failed: Boolean(commitCheckError),
          ban_failed: Boolean(banError), profile_deactivation_failed: Boolean(profileError),
        });
      }
    }
    const photoCleanupFailed = !preservePhoto && photoPath
      ? !(await cleanupPrivate(photoPath, businessId).catch(() => false))
      : false;
    const message = error instanceof Error ? error.message : "The ownership request could not be submitted. Please retry.";
    console.error("submit-owner-business-claim failed", {
      business_id: businessId || null, stage, account_cleanup_failed: accountCleanupFailed,
      request_photo_preserved: preservePhoto, photo_cleanup_failed: photoCleanupFailed,
      error_name: error instanceof Error ? error.name : "UnknownError",
    });
    return reply(req, {
      ok: false, error: message, retryable: !accountCleanupFailed,
      recovery_required: accountCleanupFailed,
    }, accountCleanupFailed ? 500 : 503);
  }
});