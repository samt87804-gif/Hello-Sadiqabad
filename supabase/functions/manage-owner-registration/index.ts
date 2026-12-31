import { createClient } from "npm:@supabase/supabase-js@2";
import { issueR2MediaCapability } from "../_shared/r2MediaCapability.ts";

const supabaseUrl = Deno.env.get("SUPABASE_URL");
const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
if (!supabaseUrl || !serviceRoleKey) throw new Error("Missing Supabase service configuration");
const db = createClient(supabaseUrl, serviceRoleKey, { auth: { persistSession: false, autoRefreshToken: false } });
const MEDIA_API_BASE = "https://hellosadiqabad.com/api/media";
const PUBLIC_MEDIA_BASE = "https://media.hellosadiqabad.com";
const allowedOrigins = (Deno.env.get("ALLOWED_ORIGINS") ??
  "https://hello-sadiqabad-2bs.pages.dev,https://hellosadiqabad.com,https://www.hellosadiqabad.com,http://localhost:3000,http://localhost:5173")
  .split(",").map((value) => value.trim()).filter(Boolean);
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

function response(req: Request, data: unknown, status = 200) {
  const origin = req.headers.get("origin") ?? "";
  if (origin && !allowedOrigins.includes(origin)) return Response.json({ ok: false, error: "Origin not allowed" }, { status: 403 });
  return Response.json(data, { status, headers: {
    "Access-Control-Allow-Origin": origin || allowedOrigins[0],
    "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
    "Access-Control-Allow-Methods": "POST, OPTIONS", "Vary": "Origin", "Cache-Control": "no-store",
  }});
}
async function getActor(req: Request) {
  const header = req.headers.get("authorization") ?? "";
  const token = header.toLowerCase().startsWith("bearer ") ? header.slice(7).trim() : null;
  if (!token) return null;
  const { data, error } = await db.auth.getUser(token);
  return error ? null : data.user;
}
async function canManageOwners(userId: string) {
  const { data: profile, error } = await db.from("profiles").select("role,is_active").eq("id", userId).maybeSingle();
  if (error || !profile || profile.is_active !== true) return false;
  if (profile.role === "super_admin") return true;
  if (profile.role !== "staff") return false;
  const { data: staff } = await db.from("staff_members").select("staff_types,permissions,is_active").eq("user_id", userId).maybeSingle();
  if (!staff || staff.is_active !== true) return false;
  const overrides = staff.permissions && typeof staff.permissions === "object" ? staff.permissions : {};
  return overrides["owners.create"] === true ||
    (overrides["owners.create"] !== false && (staff.staff_types ?? []).includes("sales_onboarding"));
}
async function issueMediaOperation(
  operation: "read_private" | "copy_private_public" | "delete_private" | "delete_public",
  scope: "private" | "public",
  path: string,
  actorId: string,
  metadata: Record<string, unknown> = {},
) {
  const capability = await issueR2MediaCapability(db, {
    operation, bucketScope: scope, objectKey: path, createdBy: actorId, metadata,
  });
  const endpoint = operation === "read_private" ? "private" : "ops";
  const result = await fetch(MEDIA_API_BASE + "/" + endpoint, {
    method: "POST", headers: { "X-Media-Capability": capability.token },
  });
  if (!result.ok) {
    if (result.status >= 500 || result.status === 429) {
      throw new Error("Private Owner profile photo service is temporarily unavailable. Please retry.");
    }
    const payload = await result.clone().json().catch(() => null) as { error?: unknown } | null;
    throw new Error(typeof payload?.error === "string" ? payload.error : `Private Owner profile photo operation failed (${result.status}).`);
  }
  return result;
}
async function deletePrivatePhoto(path: string, actorId: string, requestId: string) {
  return await issueMediaOperation("delete_private", "private", path, actorId, {
    workflow: "owner_registration_photo_cleanup", request_id: requestId,
  });
}
async function readPrivatePhoto(path: string, actorId: string, workflow: string, requestId: string) {
  const capability = await issueR2MediaCapability(db, {
    operation: "read_private", bucketScope: "private", objectKey: path,
    createdBy: actorId, metadata: { workflow, request_id: requestId },
  });
  return await fetch(MEDIA_API_BASE + "/private", {
    method: "POST", headers: { "X-Media-Capability": capability.token },
  });
}
async function deletePublicPhoto(path: string, actorId: string, requestId: string) {
  return await issueMediaOperation("delete_public", "public", path, actorId, {
    workflow: "owner_registration_public_photo_rollback", request_id: requestId,
  });
}
function isWebp(bytes: Uint8Array) {
  return bytes.length >= 12 &&
    String.fromCharCode(...bytes.slice(0, 4)) === "RIFF" &&
    String.fromCharCode(...bytes.slice(8, 12)) === "WEBP";
}
async function activateDirectOwner(request: {
  id: string; direct_auth_user_id: string; email: string; business_id: string | null;
}) {
  const { data: authResult, error: authReadError } = await db.auth.admin.getUserById(request.direct_auth_user_id);
  if (authReadError || !authResult.user || authResult.user.email?.toLowerCase() !== request.email.toLowerCase()) {
    throw new Error("The linked Auth identity does not match the registration email.");
  }
  const { error: authUpdateError } = await db.auth.admin.updateUserById(request.direct_auth_user_id, {
    app_metadata: { ...(authResult.user.app_metadata ?? {}), owner_registration_status: "approved" },
    ban_duration: "none",
  });
  if (authUpdateError) throw new Error("Business ownership is approved, but Auth activation needs a retry.");
  const { data: ownerPublicProfile, error: publicProfileError } = await db.from("owner_public_profiles")
    .select("photo_url").eq("owner_id", request.direct_auth_user_id).maybeSingle();
  if (publicProfileError || !ownerPublicProfile?.photo_url) {
    throw new Error("The approved Owner profile photo could not be verified for account activation.");
  }
  const { data: activatedProfile, error: profileError } = await db.from("profiles").update({
    is_active: true, avatar_url: ownerPublicProfile.photo_url, updated_at: new Date().toISOString(),
  }).eq("id", request.direct_auth_user_id).eq("role", "owner")
    .select("id,is_active,avatar_url").maybeSingle();
  if (profileError || !activatedProfile || activatedProfile.is_active !== true) {
    throw new Error("Business ownership is approved, but Owner profile activation needs a retry.");
  }
  const [{ data: business, error: businessError }, { data: registration, error: requestError }] = await Promise.all([
    db.from("businesses").select("id,status,owner_id").eq("id", request.business_id).maybeSingle(),
    db.from("owner_registration_requests").select("status").eq("id", request.id).maybeSingle(),
  ]);
  if (businessError || !business || business.status !== "published" || business.owner_id !== request.direct_auth_user_id ||
      requestError || registration?.status !== "approved") {
    throw new Error("Owner activation could not verify the approved business assignment.");
  }
}
Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return response(req, { ok: true });
  if (req.method !== "POST") return response(req, { ok: false, error: "Method not allowed" }, 405);
  let lockedId: string | null = null;
  let invitedUserId: string | null = null;
  let copiedPublicPath: string | null = null;
  let replacementPhotoPath: string | null = null;
  let insertedPublicProfile = false;
  let preparedOwnerId: string | null = null;
  let note: string | null = null;
  let actorId = "";
  let requestId = "";
  let actionName = "unknown";
  let stage = "request_start";
  try {
    const actor = await getActor(req);
    if (!actor) return response(req, { ok: false, error: "Unauthorized" }, 401);
    actorId = actor.id;
    if (!await canManageOwners(actor.id)) return response(req, { ok: false, error: "Permission denied" }, 403);
    const body = await req.json().catch(() => null) as Record<string, unknown> | null;
    requestId = typeof body?.request_id === "string" ? body.request_id : "";
    const action = body?.action;
    actionName = String(action ?? "unknown");
    note = typeof body?.admin_note === "string" ? body.admin_note.trim().slice(0, 1000) : null;
    if (!UUID.test(requestId) || !["approve", "reject", "preview_photo", "activate", "prepare_photo_replacement", "replace_photo"].includes(String(action))) {
      return response(req, { ok: false, error: "Invalid request details" }, 400);
    }
    stage = "request_lookup";
    const { data: request, error: readError } = await db.from("owner_registration_requests")
      .select("id,full_name,email,phone,business_name,business_id,submission_id,status,direct_auth_user_id,profile_photo_path")
      .eq("id", requestId).maybeSingle();
    if (readError || !request) return response(req, { ok: false, error: "Registration request not found" }, 404);
    if (request.submission_id) return response(req, { ok: false, error: "Add Business-linked Owner registrations are managed inside Business Field Approval." }, 409);

    if (action === "prepare_photo_replacement") {
      stage = "photo_replacement_prepare";
      if (request.status !== "pending" || !request.direct_auth_user_id || !request.business_id) {
        return response(req, { ok: false, error: "Only a pending direct Owner request linked to a business can receive a replacement photo." }, 409);
      }
      const fileSize = Number(body?.file_size_bytes);
      if (!Number.isInteger(fileSize) || fileSize <= 0 || fileSize > 8 * 1024 * 1024) {
        return response(req, { ok: false, error: "A compressed WebP photo up to 8 MB is required." }, 400);
      }
      const { data: business, error: businessError } = await db.from("businesses")
        .select("id,status,owner_id").eq("id", request.business_id).maybeSingle();
      if (businessError || !business || business.status !== "published" || business.owner_id) {
        return response(req, { ok: false, error: "The business is no longer available for this pending Owner request." }, 409);
      }
      const replacementPath = "owner-registration-photos/" + request.business_id + "/" + crypto.randomUUID() + ".webp";
      const upload = await issueR2MediaCapability(db, {
        operation: "upload", bucketScope: "private", objectKey: replacementPath,
        contentType: "image/webp", expectedSizeBytes: fileSize, createdBy: actor.id,
        metadata: { workflow: "admin_owner_registration_photo_replacement", request_id: requestId },
      });
      const cleanup = await issueR2MediaCapability(db, {
        operation: "delete_private", bucketScope: "private", objectKey: replacementPath,
        createdBy: actor.id, metadata: { workflow: "admin_owner_registration_photo_replacement_cleanup", request_id: requestId },
      });
      return response(req, { ok: true, data: { r2: {
        path: replacementPath, capability: upload.token, cleanup_capability: cleanup.token,
        upload_url: MEDIA_API_BASE + "/upload",
      }}}, 201);
    }

    if (action === "replace_photo") {
      stage = "photo_replacement_validation";
      const replacementPath = typeof body?.profile_photo_path === "string" ? body.profile_photo_path : "";
      if (!request.business_id ||
          !new RegExp("^owner-registration-photos/" + request.business_id + "/[0-9a-f-]{36}\\.webp$", "i").test(replacementPath)) {
        return response(req, { ok: false, error: "The replacement photo reference is invalid." }, 400);
      }
      replacementPhotoPath = replacementPath;
      if (request.status !== "pending" || !request.direct_auth_user_id) {
        await deletePrivatePhoto(replacementPath, actor.id, requestId).catch(() => undefined);
        replacementPhotoPath = null;
        return response(req, { ok: false, error: "Only a pending direct Owner request linked to a business can receive a replacement photo." }, 409);
      }
      const { data: business, error: businessError } = await db.from("businesses")
        .select("id,status,owner_id").eq("id", request.business_id).maybeSingle();
      if (businessError || !business || business.status !== "published" || business.owner_id) {
        await deletePrivatePhoto(replacementPath, actor.id, requestId).catch(() => undefined);
        replacementPhotoPath = null;
        return response(req, { ok: false, error: "The business is no longer available for this pending Owner request." }, 409);
      }

      const newPhotoResponse = await issueMediaOperation("read_private", "private", replacementPath, actor.id, {
        workflow: "admin_owner_registration_photo_replacement_validation", request_id: requestId,
      });
      const newPhotoBytes = new Uint8Array(await newPhotoResponse.arrayBuffer());
      if (newPhotoBytes.length <= 0 || newPhotoBytes.length > 8 * 1024 * 1024 || !isWebp(newPhotoBytes)) {
        throw new Error("The replacement photo failed private WebP image validation.");
      }

      if (request.profile_photo_path === replacementPath) {
        replacementPhotoPath = null;
        return response(req, { ok: true, profile_photo_path: replacementPath, replayed: true });
      }

      if (request.profile_photo_path) {
        if (!/^owner-registration-photos\/[0-9a-f-]{36}\/[0-9a-f-]{36}\.webp$/i.test(request.profile_photo_path)) {
          throw new Error("The existing profile photo reference is invalid; manual Admin review is required.");
        }
        stage = "photo_replacement_confirm_missing_old";
        const oldPhotoResponse = await readPrivatePhoto(
          request.profile_photo_path, actor.id, "admin_owner_registration_photo_replacement_old_check", requestId,
        );
        if (oldPhotoResponse.ok) {
          await oldPhotoResponse.body?.cancel().catch(() => undefined);
          await deletePrivatePhoto(replacementPath, actor.id, requestId).catch(() => undefined);
          replacementPhotoPath = null;
          return response(req, { ok: false, error: "The existing private photo is still available. Retry its preview instead of replacing it." }, 409);
        }
        const oldPhotoError = await oldPhotoResponse.clone().json().catch(() => null) as { error?: unknown } | null;
        if (oldPhotoResponse.status >= 500 || oldPhotoResponse.status === 429) {
          throw new Error("Private photo storage is temporarily unavailable. Please retry.");
        }
        if (oldPhotoResponse.status !== 404 || oldPhotoError?.error !== "Private image was not found") {
          throw new Error("The existing photo could not be safely checked. Replacement was not applied.");
        }
      }

      stage = "photo_replacement_commit";
      const values = { profile_photo_path: replacementPath, updated_at: new Date().toISOString() };
      const updateResult = request.profile_photo_path
        ? await db.from("owner_registration_requests").update(values)
          .eq("id", requestId).eq("status", "pending")
          .eq("direct_auth_user_id", request.direct_auth_user_id)
          .eq("profile_photo_path", request.profile_photo_path)
          .select("id,profile_photo_path").maybeSingle()
        : await db.from("owner_registration_requests").update(values)
          .eq("id", requestId).eq("status", "pending")
          .eq("direct_auth_user_id", request.direct_auth_user_id)
          .is("profile_photo_path", null)
          .select("id,profile_photo_path").maybeSingle();
      if (updateResult.error || !updateResult.data) {
        const { data: latest, error: latestError } = await db.from("owner_registration_requests")
          .select("profile_photo_path,status").eq("id", requestId).maybeSingle();
        if (!latestError && latest?.profile_photo_path === replacementPath) {
          replacementPhotoPath = null;
          return response(req, { ok: true, profile_photo_path: replacementPath, replayed: true });
        }
        if (latestError) replacementPhotoPath = null;
        throw new Error(latestError
          ? "The replacement photo was uploaded, but the saved request status could not be confirmed. Refresh before retrying."
          : updateResult.error?.message || "The request changed while the replacement photo was being saved. Please refresh and retry.");
      }
      replacementPhotoPath = null;
      return response(req, { ok: true, profile_photo_path: replacementPath });
    }

    if (action === "preview_photo") {
      stage = "photo_preview_capability";
      if (!request.profile_photo_path || !/^owner-registration-photos\/[0-9a-f-]{36}\/[0-9a-f-]{36}\.webp$/i.test(request.profile_photo_path)) {
        return response(req, { ok: false, error: "A private registration photo is not available for this request." }, 404);
      }
      const capability = await issueR2MediaCapability(db, {
        operation: "read_private", bucketScope: "private", objectKey: request.profile_photo_path,
        createdBy: actor.id, metadata: { workflow: "admin_owner_registration_photo_preview", request_id: requestId },
      });
      return response(req, { ok: true, preview_url: MEDIA_API_BASE + "/private", capability: capability.token });
    }

    if (action === "reject") {
      stage = "request_rejection";
      if (request.status !== "pending") return response(req, { ok: false, error: "This request has already been reviewed or is being processed." }, 409);
      const { data: changed, error } = await db.rpc("finalize_owner_registration", {
        p_request_id: requestId, p_action: "reject", p_actor_id: actor.id, p_owner_user_id: null, p_admin_note: note,
      });
      if (error) throw error;
      if (changed !== true) return response(req, { ok: false, error: "This request has already been reviewed." }, 409);
      let accountRemoved: boolean | null = null;
      let accountBlocked = true;
      if (request.direct_auth_user_id) {
        const { error: deleteError } = await db.auth.admin.deleteUser(request.direct_auth_user_id);
        accountRemoved = !deleteError;
        if (deleteError) {
          const [{ error: banError }, { error: profileError }] = await Promise.all([
            db.auth.admin.updateUserById(request.direct_auth_user_id, { ban_duration: "876000h" }),
            db.from("profiles").update({ is_active: false }).eq("id", request.direct_auth_user_id),
          ]);
          accountBlocked = !banError && !profileError;
          if (!accountBlocked) {
            console.error("manage-owner-registration rejected request but could not confirm account lock", {
              request_id: requestId, stage: "rejection_account_lock",
              auth_delete_failed: true, ban_failed: Boolean(banError), profile_deactivation_failed: Boolean(profileError),
            });
            throw new Error("The request was rejected, but the applicant account could not be confirmed locked. Admin must inspect the account before allowing another claim.");
          }
        }
      }
      if (request.profile_photo_path) {
        try {
          await deletePrivatePhoto(request.profile_photo_path, actor.id, requestId);
          await db.from("owner_registration_requests").update({ profile_photo_path: null }).eq("id", requestId).eq("status", "rejected");
        } catch { /* Keep the private path for a later Admin cleanup if R2 is unavailable. */ }
      }
      return response(req, { ok: true, status: "rejected", account_removed: accountRemoved, account_blocked: accountBlocked });
    }

    if (action === "activate") {
      stage = "account_activation";
      if (request.status !== "approved" || !request.direct_auth_user_id || !request.business_id) {
        return response(req, { ok: false, error: "Only an approved direct Owner claim can be reactivated." }, 409);
      }
      const { data: business, error: businessError } = await db.from("businesses")
        .select("id,status,owner_id").eq("id", request.business_id).maybeSingle();
      if (businessError || !business || business.status !== "published" || business.owner_id !== request.direct_auth_user_id) {
        return response(req, { ok: false, error: "The approved business assignment could not be verified." }, 409);
      }
      await activateDirectOwner({ id: request.id, direct_auth_user_id: request.direct_auth_user_id, email: request.email, business_id: request.business_id });
      if (request.profile_photo_path) {
        try {
          await deletePrivatePhoto(request.profile_photo_path, actor.id, requestId);
          await db.from("owner_registration_requests").update({ profile_photo_path: null }).eq("id", requestId).eq("status", "approved");
        } catch { /* Keep the private source for a later Admin cleanup if R2 is unavailable. */ }
      }
      return response(req, { ok: true, status: "approved", account_active: true });
    }

    if (request.status === "approved" && request.direct_auth_user_id && action === "approve" && request.business_id) {
      stage = "approved_request_retry";
      const [{ data: linkedBusiness }, { data: activeProfile }] = await Promise.all([
        db.from("businesses").select("owner_id").eq("id", request.business_id).maybeSingle(),
        db.from("profiles").select("is_active").eq("id", request.direct_auth_user_id).maybeSingle(),
      ]);
      if (linkedBusiness?.owner_id === request.direct_auth_user_id) {
        if (activeProfile?.is_active !== true) {
          await activateDirectOwner({
            id: request.id, direct_auth_user_id: request.direct_auth_user_id,
            email: request.email, business_id: request.business_id,
          });
        }
        return response(req, { ok: true, status: "approved", account_active: true, business_id: request.business_id, replayed: true });
      }
    }
    if (request.status !== "pending") return response(req, { ok: false, error: "This request has already been reviewed or is being processed." }, 409);
    if (request.direct_auth_user_id && body?.identity_verified !== true) {
      return response(req, { ok: false, error: "Confirm that the applicant's identity and authority over this business have been independently verified." }, 400);
    }
    if (request.direct_auth_user_id && (!request.business_id || !request.profile_photo_path)) {
      return response(req, { ok: false, error: "The direct ownership request is missing its business or private profile photo." }, 409);
    }
    if (request.business_id) {
      const { data: eligibleBusiness, error: businessError } = await db.from("businesses")
        .select("id,owner_id,status").eq("id", request.business_id).maybeSingle();
      if (businessError || !eligibleBusiness || eligibleBusiness.status !== "published" || eligibleBusiness.owner_id) {
        return response(req, { ok: false, error: "The reviewed business is not available for owner assignment." }, 409);
      }
    }

    stage = "request_lock";
    const { data: locked, error: lockError } = await db.from("owner_registration_requests")
      .update({ status: "processing", admin_note: note, updated_at: new Date().toISOString() })
      .eq("id", requestId).eq("status", "pending").select("id").maybeSingle();
    if (lockError || !locked) return response(req, { ok: false, error: "This request is already being processed." }, 409);
    lockedId = requestId;

    if (request.direct_auth_user_id) {
      stage = "auth_identity_validation";
      preparedOwnerId = request.direct_auth_user_id;
      const { data: authResult, error: authReadError } = await db.auth.admin.getUserById(request.direct_auth_user_id);
      if (authReadError || !authResult.user || authResult.user.email?.toLowerCase() !== request.email.toLowerCase()) {
        throw new Error("The applicant's Auth identity does not match the submitted email.");
      }
      const { data: profile, error: profileReadError } = await db.from("profiles")
        .select("id,role,is_active").eq("id", request.direct_auth_user_id).maybeSingle();
      if (profileReadError || !profile || profile.role !== "owner" || profile.is_active !== false) {
        throw new Error("The applicant's Owner account is not safely locked for review.");
      }
      stage = "private_photo_read";
      const privateResponse = await issueMediaOperation("read_private", "private", request.profile_photo_path, actor.id, {
        workflow: "owner_registration_photo_approval_validation", request_id: requestId,
      });
      const photoBytes = new Uint8Array(await privateResponse.arrayBuffer());
      if (photoBytes.length <= 0 || photoBytes.length > 8 * 1024 * 1024 || !isWebp(photoBytes)) {
        throw new Error("The applicant's profile photo failed private WebP image validation.");
      }
      stage = "private_photo_validation";
      const publicPath = "owner-profiles/" + request.direct_auth_user_id + "/" + crypto.randomUUID() + ".webp";
      const publicUrl = PUBLIC_MEDIA_BASE + "/" + publicPath;
      stage = "profile_photo_promotion";
      const copyCapability = await issueR2MediaCapability(db, {
        operation: "copy_private_public", bucketScope: "private", objectKey: request.profile_photo_path,
        createdBy: actor.id, metadata: { workflow: "owner_registration_profile_photo_approval", request_id: requestId, destination_key: publicPath },
      });
      copiedPublicPath = publicPath;
      const copyResponse = await fetch(MEDIA_API_BASE + "/ops", { method: "POST", headers: { "X-Media-Capability": copyCapability.token } });
      if (copyResponse.status >= 500 || copyResponse.status === 429) {
        throw new Error("Private Owner profile photo service is temporarily unavailable. Please retry.");
      }
      const copyResult = await copyResponse.json().catch(() => null);
      if (!copyResponse.ok || copyResult?.ok !== true || copyResult?.data?.object_key !== publicPath || copyResult?.data?.public_url !== publicUrl) {
        throw new Error(copyResult?.error || "The approved Owner profile photo could not be saved.");
      }
      stage = "owner_public_profile_prepare";
      const requestedVisibility = body?.public_profile_visibility && typeof body.public_profile_visibility === "object"
        ? body.public_profile_visibility as Record<string, unknown>
        : {};
      const showPhoto = requestedVisibility.show_photo === true;
      const showName = requestedVisibility.show_name === true;
      const showPhone = requestedVisibility.show_phone === true;
      const showEmail = requestedVisibility.show_email === true;
      const { error: ownerProfileError } = await db.from("owner_public_profiles").upsert({
        owner_id: request.direct_auth_user_id, display_name: request.full_name, photo_url: publicUrl,
        phone: request.phone, email: request.email,
        is_public: showPhoto || showName || showPhone || showEmail,
        show_name: showName, show_photo: showPhoto, show_phone: showPhone, show_email: showEmail,
        updated_by: actor.id, updated_at: new Date().toISOString(),
      }, { onConflict: "owner_id" });
      if (ownerProfileError) throw new Error("The private Owner profile could not be prepared.");
      insertedPublicProfile = true;

      stage = "business_ownership_finalize";
      const { data: finalized, error: finalizeError } = await db.rpc("finalize_owner_registration", {
        p_request_id: requestId, p_action: "approve", p_actor_id: actor.id,
        p_owner_user_id: request.direct_auth_user_id, p_admin_note: note,
      });
      if (finalizeError || finalized !== true) {
        const [{ data: latestRequest }, { data: latestBusiness }] = await Promise.all([
          db.from("owner_registration_requests").select("status").eq("id", requestId).maybeSingle(),
          db.from("businesses").select("owner_id").eq("id", request.business_id).maybeSingle(),
        ]);
        if (latestRequest?.status !== "approved" || latestBusiness?.owner_id !== request.direct_auth_user_id) {
          throw finalizeError ?? new Error("Owner registration was not finalized.");
        }
      }
      lockedId = null;
      try {
        stage = "owner_account_activation";
        await activateDirectOwner({ id: request.id, direct_auth_user_id: request.direct_auth_user_id, email: request.email, business_id: request.business_id });
      } catch (activationError) {
        return response(req, { ok: false, status: "approved", account_active: false, retryable: true,
          error: activationError instanceof Error ? activationError.message : "Business ownership is approved; account activation needs a retry." }, 503);
      }
      try {
        await deletePrivatePhoto(request.profile_photo_path, actor.id, requestId);
        await db.from("owner_registration_requests").update({ profile_photo_path: null }).eq("id", requestId).eq("status", "approved");
      } catch { /* Retain the private source for Admin-only cleanup if R2 is temporarily unavailable. */ }
      return response(req, { ok: true, status: "approved", account_active: true, business_id: request.business_id });
    }

    stage = "legacy_owner_invitation";
    const siteUrlRaw = Deno.env.get("SITE_URL") ?? "https://hellosadiqabad.com";
    const siteUrl = siteUrlRaw.endsWith("/") ? siteUrlRaw.slice(0, -1) : siteUrlRaw;
    const { data: invited, error: inviteError } = await db.auth.admin.inviteUserByEmail(request.email, {
      data: { full_name: request.full_name }, redirectTo: siteUrl + "/reset-password",
    });
    if (inviteError || !invited.user) throw inviteError ?? new Error("Invitation could not be created");
    invitedUserId = invited.user.id;
    const { error: profileError } = await db.from("profiles").upsert({
      id: invitedUserId, role: "owner", full_name: request.full_name, phone: request.phone,
      must_change_password: false, is_active: true, updated_at: new Date().toISOString(),
    }, { onConflict: "id" });
    if (profileError) throw new Error("Owner profile could not be provisioned");
    const { data: finalized, error: finalizeError } = await db.rpc("finalize_owner_registration", {
      p_request_id: requestId, p_action: "approve", p_actor_id: actor.id,
      p_owner_user_id: invitedUserId, p_admin_note: note,
    });
    if (finalizeError) {
      const { data: latestRequest } = await db.from("owner_registration_requests").select("status").eq("id", requestId).maybeSingle();
      let linked = !request.business_id;
      if (request.business_id) {
        const { data: latestBusiness } = await db.from("businesses").select("owner_id").eq("id", request.business_id).maybeSingle();
        linked = latestBusiness?.owner_id === invitedUserId;
      }
      if (latestRequest?.status === "approved" && linked) {
        lockedId = null; invitedUserId = null;
        return response(req, { ok: true, status: "approved", invitation_sent: true });
      }
      throw finalizeError;
    }
    if (finalized !== true) throw new Error("Owner registration was not finalized");
    lockedId = null; invitedUserId = null;
    return response(req, { ok: true, status: "approved", invitation_sent: true });
  } catch (error) {
    let rollbackFailed = false;
    if (replacementPhotoPath) {
      const { data: latest, error: latestError } = await db.from("owner_registration_requests")
        .select("profile_photo_path").eq("id", requestId).maybeSingle();
      if (!latestError && latest?.profile_photo_path !== replacementPhotoPath) {
        await deletePrivatePhoto(replacementPhotoPath, actorId, requestId).catch(() => undefined);
      }
    }
    if (invitedUserId) {
      const { error: deleteError } = await db.auth.admin.deleteUser(invitedUserId);
      rollbackFailed = Boolean(deleteError);
    }
    if (lockedId && !rollbackFailed) {
      await db.from("owner_registration_requests").update({
        status: "pending", admin_note: note ?? null, updated_at: new Date().toISOString(),
      }).eq("id", lockedId).eq("status", "processing");
    } else if (lockedId && rollbackFailed) {
      await db.from("owner_registration_requests").update({
        admin_note: "Automatic invitation rollback failed; manual recovery is required.",
        updated_at: new Date().toISOString(),
      }).eq("id", lockedId).eq("status", "processing");
    }
    if (copiedPublicPath) {
      const { data: latest } = await db.from("owner_registration_requests").select("status").eq("id", requestId).maybeSingle();
      if (latest?.status !== "approved") {
        if (insertedPublicProfile && preparedOwnerId) {
          await db.from("owner_public_profiles").delete().eq("owner_id", preparedOwnerId);
        }
        await deletePublicPhoto(copiedPublicPath, actorId, requestId).catch(() => undefined);
      }
    }
    const errorMessage = error instanceof Error ? error.message : "Request processing failed";
    const ownershipConflict = /business is unavailable for owner assignment|business.*already.*owner|already linked to another owner/i.test(errorMessage);
    const photoUnavailable = /private image was not found|private media permission is invalid|private profile photo is not available/i.test(errorMessage);
    console.error("manage-owner-registration failed", {
      request_id: requestId || null, action: actionName, stage,
      error_name: error instanceof Error ? error.name : "UnknownError",
      ownership_conflict: ownershipConflict, photo_unavailable: photoUnavailable,
    });
    return response(req, {
      ok: false,
      error: rollbackFailed
        ? "Invitation rollback needs manual recovery. The request has been left locked to prevent duplicate invitations."
        : ownershipConflict
          ? "This business was just linked to another approved applicant. This request remains pending for Admin review."
          : photoUnavailable
            ? "The submitted profile photo is missing from private storage. Do not approve this request; reject it and ask the applicant to submit a new claim with a fresh photo."
            : errorMessage,
      code: stage,
      request_id: requestId || null,
      retryable: !rollbackFailed && !ownershipConflict && !photoUnavailable,
    }, rollbackFailed ? 500 : ownershipConflict || photoUnavailable ? 409 : 500);
  }
});