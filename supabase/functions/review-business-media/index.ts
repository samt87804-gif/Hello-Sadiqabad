import { createClient } from "npm:@supabase/supabase-js@2";
import { issueR2MediaCapability } from "../_shared/r2MediaCapability.ts";

const url = Deno.env.get("SUPABASE_URL");
const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
if (!url || !serviceRoleKey) throw new Error("Missing Supabase service configuration");
const db = createClient(url, serviceRoleKey, { auth: { persistSession: false, autoRefreshToken: false } });
const pendingBucket = "hs-pending-business-media";
const publicBucket = "Hello Sadiqabad";
const MEDIA_API_BASE = "https://hellosadiqabad.com/api/media";
async function r2Operation(operation: "read_private" | "copy_private_public" | "delete_private" | "delete_public", scope: "private" | "public", path: string, actorId: string, metadata: Record<string, unknown> = {}) {
  const capability = await issueR2MediaCapability(db, { operation, bucketScope: scope, objectKey: path, createdBy: actorId, metadata });
  const endpoint = operation === "read_private" ? "private" : "ops";
  const response = await fetch(`${MEDIA_API_BASE}/${endpoint}`, { method: "POST", headers: { "X-Media-Capability": capability.token } });
  if (!response.ok) throw new Error(`R2 ${operation} failed`);
  return response;
}
async function deleteR2(operation: "delete_private" | "delete_public", scope: "private" | "public", path: string, actorId: string, metadata: Record<string, unknown> = {}) {
  await r2Operation(operation, scope, path, actorId, metadata);
}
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

function imageSignatureMatches(bytes: Uint8Array, mime: string): boolean {
  if (mime === "image/jpeg") return bytes.length >= 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff;
  if (mime === "image/png") return bytes.length >= 8 && bytes[0] === 0x89 && bytes[1] === 0x50 && bytes[2] === 0x4e && bytes[3] === 0x47 && bytes[4] === 0x0d && bytes[5] === 0x0a && bytes[6] === 0x1a && bytes[7] === 0x0a;
  if (mime === "image/webp") return bytes.length >= 12 && String.fromCharCode(...bytes.slice(0, 4)) === "RIFF" && String.fromCharCode(...bytes.slice(8, 12)) === "WEBP";
  return false;
}

async function hasObject(bucket: string, path: string): Promise<boolean> {
  const slash = path.lastIndexOf("/");
  if (slash < 1) return false;
  const folder = path.slice(0, slash);
  const fileName = path.slice(slash + 1);
  const { data, error } = await db.storage.from(bucket).list(folder);
  if (error) throw error;
  return (data ?? []).some((item) => item.name === fileName);
}

async function removeIfPresent(bucket: string, path: string) {
  if (!await hasObject(bucket, path)) return;
  const { error } = await db.storage.from(bucket).remove([path]);
  if (error) throw error;
}

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return response(req, { ok: true });
  if (req.method !== "POST") return response(req, { ok: false, error: "Method not allowed" }, 405);
  try {
    const authorization = req.headers.get("authorization") ?? "";
    const token = authorization.toLowerCase().startsWith("bearer ") ? authorization.slice(7).trim() : null;
    if (!token) return response(req, { ok: false, error: "Unauthorized" }, 401);
    const { data: auth, error: authError } = await db.auth.getUser(token);
    if (authError || !auth.user) return response(req, { ok: false, error: "Unauthorized" }, 401);

    const { data: profile } = await db.from("profiles").select("role,is_active").eq("id", auth.user.id).maybeSingle();
    let permitted = profile?.role === "super_admin" && profile.is_active === true;
    if (!permitted && profile?.role === "staff" && profile.is_active === true) {
      const { data: staff } = await db.from("staff_members").select("staff_types,permissions,is_active").eq("user_id", auth.user.id).maybeSingle();
      permitted = Boolean(staff?.is_active && (
        staff.permissions?.["moderation.review"] === true ||
        (staff.permissions?.["moderation.review"] !== false && ["moderator", "support"].some((type) => (staff.staff_types ?? []).includes(type)))
      ));
    }
    if (!permitted) return response(req, { ok: false, error: "Permission denied" }, 403);

    const body = await req.json().catch(() => null) as Record<string, unknown> | null;
    const assetId = typeof body?.asset_id === "string" ? body.asset_id : "";
    const action = body?.action;
    const note = typeof body?.admin_note === "string" ? body.admin_note.trim().slice(0, 1000) : null;
    if (!/^[0-9a-f-]{36}$/i.test(assetId) || !["approved_published", "rejected", "unpublished", "preview", "owner_offer_approve", "owner_offer_reject"].includes(String(action))) {
      return response(req, { ok: false, error: "Invalid media review request" }, 400);
    }

    const { data: asset, error: assetError } = await db.from("business_media_assets")
      .select("id,submission_id,business_id,product_id,offer_id,media_field,bucket_id,storage_path,mime_type,file_size_bytes,uploader_id,status")
      .eq("id", assetId).maybeSingle();
    if (assetError || !asset) return response(req, { ok: false, error: "Business media asset not found" }, 404);
    if (!asset.bucket_id || !asset.storage_path) {
      return response(req, { ok: false, error: "This legacy media object was permanently purged and must be uploaded again." }, 410);
    }
    const isR2 = asset.bucket_id === "sadiqabad-media-private";
    const isSubmissionPrimaryProduct = asset.media_field === "product" && Boolean(asset.submission_id) &&
      typeof asset.storage_path === "string" && asset.storage_path.includes("/product-submissions/");
    const isSubmissionOfferPoster = asset.media_field === "offer" && Boolean(asset.submission_id) && !asset.offer_id;
    if ((!isR2 && asset.bucket_id !== pendingBucket) || !["logo", "cover", "gallery", "product", "offer"].includes(asset.media_field) ||
        (asset.media_field === "product" && !asset.product_id && !isSubmissionPrimaryProduct && asset.status !== "unpublished") ||
        (asset.media_field === "offer" && !asset.offer_id && !isSubmissionOfferPoster && !["unpublished", "rejected"].includes(asset.status))) {
      return response(req, { ok: false, error: "Invalid private media asset" }, 400);
    }
    if (action === "preview") {
      if (!isR2) return response(req, { ok: false, error: "Legacy private preview is served by the existing signed Storage URL" }, 409);
      if (isSubmissionOfferPoster) {
        const { data: submission, error: submissionError } = await db.from("submissions")
          .select("id,business_id,submitted_by,type,status,payload")
          .eq("id", asset.submission_id).maybeSingle();
        const offerId = String(submission?.payload?.id ?? "");
        const prefix = submission
          ? "r2-business/owners/" + submission.submitted_by + "/" + submission.business_id + "/offers/" + offerId + "/"
          : "";
        const filename = String(asset.storage_path).startsWith(prefix) ? String(asset.storage_path).slice(prefix.length) : "";
        if (submissionError || !submission || submission.type !== "owner_offer" ||
            submission.business_id !== asset.business_id || !submission.submitted_by ||
            !["new", "in_review"].includes(submission.status) || !/^[0-9a-f-]{36}$/i.test(offerId) ||
            asset.uploader_id !== submission.submitted_by || asset.status !== "pending_review" ||
            asset.mime_type !== "image/webp" || Number(asset.file_size_bytes) <= 0 ||
            Number(asset.file_size_bytes) > 5 * 1024 * 1024 || !/^[0-9a-f-]{36}[.]webp$/i.test(filename)) {
          return response(req, { ok: false, error: "The private Offer poster is not linked to a valid pending request" }, 409);
        }
      }
      const capability = await issueR2MediaCapability(db, {
        operation: "read_private", bucketScope: "private", objectKey: asset.storage_path,
        createdBy: auth.user.id, metadata: { workflow: "business_media_admin_preview", asset_id: asset.id },
      });
      return response(req, { ok: true, preview_url: MEDIA_API_BASE + "/private", capability: capability.token });
    }

    if (action === "owner_offer_approve" && asset.media_field === "offer" &&
        asset.status === "approved_published" && asset.offer_id && asset.bucket_id === "sadiqabad-media-private") {
      const publicPath = "businesses/" + asset.business_id + "/offers/" + asset.offer_id + "/" + asset.id + ".webp";
      const publicUrl = "https://media.hellosadiqabad.com/" + publicPath;
      const { data: approvedOffer, error: approvedOfferError } = await db.from("offers")
        .select("image_url").eq("id", asset.offer_id).eq("business_id", asset.business_id).maybeSingle();
      if (approvedOfferError || approvedOffer?.image_url !== publicUrl) {
        return response(req, { ok: false, error: "Previously approved Offer poster state could not be confirmed. Refresh the queue." }, 503);
      }
      let privateCleanupPending = false;
      try {
        await deleteR2("delete_private", "private", asset.storage_path, auth.user.id, {
          workflow: "owner_offer_submission_private_cleanup_retry", asset_id: asset.id,
        });
      } catch (cleanupError) {
        privateCleanupPending = true;
        try {
          const { error } = await db.from("business_media_cleanup_jobs").upsert({
            asset_id: asset.id, business_id: asset.business_id, media_field: "offer",
            private_bucket_id: asset.bucket_id, private_storage_path: asset.storage_path,
            public_storage_backend: null, public_object_key: null, status: "pending",
            attempt_count: 0, next_attempt_at: new Date().toISOString(),
            last_error: cleanupError instanceof Error ? cleanupError.message.slice(0, 1000) : "Private Offer poster cleanup failed",
            updated_at: new Date().toISOString(),
          }, { onConflict: "asset_id" });
          if (error) throw error;
        } catch { /* cleanup retry remains best effort */ }
      }
      return response(req, { ok: true, status: "approved_published", changed: false, private_cleanup_pending: privateCleanupPending });
    }

    if (isSubmissionOfferPoster && ["owner_offer_approve", "owner_offer_reject"].includes(String(action))) {
      const { data: submission, error: submissionError } = await db.from("submissions")
        .select("id,business_id,submitted_by,type,status,payload")
        .eq("id", asset.submission_id).maybeSingle();
      if (submissionError || !submission || submission.type !== "owner_offer" ||
          submission.business_id !== asset.business_id || !submission.submitted_by) {
        return response(req, { ok: false, error: "The linked Offer request is invalid or unavailable" }, 409);
      }
      const offerId = String(submission.payload?.id ?? "");
      const businessId = String(submission.business_id);
      const publicPath = "businesses/" + businessId + "/offers/" + offerId + "/" + asset.id + ".webp";
      const publicUrl = "https://media.hellosadiqabad.com/" + publicPath;
      const privatePrefix = "r2-business/owners/" + submission.submitted_by + "/" + businessId + "/offers/" + offerId + "/";
      const privateFilename = String(asset.storage_path).startsWith(privatePrefix)
        ? String(asset.storage_path).slice(privatePrefix.length) : "";
      if (!/^[0-9a-f-]{36}$/i.test(offerId) || !/^[0-9a-f-]{36}[.]webp$/i.test(privateFilename) ||
          asset.uploader_id !== submission.submitted_by || asset.business_id !== businessId ||
          asset.bucket_id !== "sadiqabad-media-private" || asset.mime_type !== "image/webp" ||
          Number(asset.file_size_bytes) <= 0 || Number(asset.file_size_bytes) > 5 * 1024 * 1024) {
        return response(req, { ok: false, error: "Private Offer poster metadata is invalid" }, 409);
      }
      const { data: reviewLockAcquired, error: reviewLockError } = await db.rpc("claim_owner_offer_poster_review", {
        p_actor_id: auth.user.id, p_submission_id: submission.id, p_asset_id: asset.id,
      });
      if (reviewLockError || reviewLockAcquired !== true) {
        const [{ data: latestAsset, error: latestAssetError }, { data: latestOffer, error: latestOfferError }, { data: latestSubmission, error: latestSubmissionError }] = await Promise.all([
          db.from("business_media_assets").select("status,offer_id,submission_id").eq("id", asset.id).maybeSingle(),
          db.from("offers").select("image_url").eq("id", offerId).eq("business_id", businessId).maybeSingle(),
          db.from("submissions").select("status").eq("id", submission.id).maybeSingle(),
        ]);
        if (!latestAssetError && !latestOfferError && !latestSubmissionError &&
            action === "owner_offer_approve" && latestSubmission?.status === "done" &&
            latestAsset?.status === "approved_published" && latestAsset.offer_id === offerId &&
            latestAsset.submission_id === null && latestOffer?.image_url === publicUrl) {
          return response(req, { ok: true, status: "approved_published", changed: false, duplicate: true });
        }
        if (!latestAssetError && !latestSubmissionError && action === "owner_offer_reject" &&
            latestSubmission?.status === "rejected" && latestAsset?.status === "unpublished") {
          return response(req, { ok: true, status: "rejected", changed: false, duplicate: true });
        }
        return response(req, { ok: false, error: reviewLockError?.message || "Another Admin review is already in progress. Refresh the Moderation Queue before retrying." }, 409);
      }
      try {
      const isReject = action === "owner_offer_reject";
      if (isReject) {
        const { error: decisionError } = await db.rpc("approve_owner_offer_submission_with_poster", {
          p_actor_id: auth.user.id, p_submission_id: submission.id, p_asset_id: asset.id,
          p_action: "reject", p_public_url: null, p_admin_note: note,
        });
        const [{ data: finalSubmission, error: finalSubmissionError }, { data: finalAsset, error: finalAssetError }] = await Promise.all([
          db.from("submissions").select("status").eq("id", submission.id).maybeSingle(),
          db.from("business_media_assets").select("status").eq("id", asset.id).maybeSingle(),
        ]);
        if (finalSubmissionError || finalAssetError) {
          return response(req, { ok: false, error: "Rejection result is uncertain. Refresh the moderation queue before retrying." }, 503);
        }
        if (finalSubmission?.status !== "rejected" || finalAsset?.status !== "unpublished") {
          return response(req, { ok: false, error: decisionError?.message || "Offer and poster rejection could not be confirmed." }, 409);
        }
        return response(req, { ok: true, status: "rejected", changed: true, private_cleanup_queued: true });
      }
      if (!["new", "in_review"].includes(submission.status) || asset.status !== "pending_review") {
        return response(req, { ok: false, error: "This Offer request or poster is no longer awaiting review" }, 409);
      }
      const { data: business, error: businessError } = await db.from("businesses")
        .select("id,owner_id,status,plan_code,plan_expires_at")
        .eq("id", businessId).maybeSingle();
      if (businessError || !business || business.owner_id !== submission.submitted_by || business.status !== "published") {
        return response(req, { ok: false, error: "The business must remain published and linked to this Owner before Offer approval" }, 409);
      }
      const effectivePlan = business.plan_expires_at && new Date(business.plan_expires_at).getTime() < Date.now()
        ? "free" : business.plan_code;
      const { data: plan, error: planError } = await db.from("plans")
        .select("limits,features").eq("code", effectivePlan).eq("is_active", true).maybeSingle();
      if (planError || !plan || Number(plan.limits?.offers ?? 0) <= 0 || plan.features?.offers !== true) {
        return response(req, { ok: false, error: "The current business plan does not include Offer publication and posters" }, 409);
      }
      const privateResponse = await r2Operation("read_private", "private", asset.storage_path, auth.user.id, {
        workflow: "owner_offer_submission_poster_approval_validation",
        asset_id: asset.id, submission_id: submission.id, business_id: businessId,
      });
      const bytes = new Uint8Array(await privateResponse.arrayBuffer());
      const actualMime = (privateResponse.headers.get("content-type") ?? "").split(";")[0].trim().toLowerCase();
      if (bytes.length !== Number(asset.file_size_bytes) || bytes.length > 5 * 1024 * 1024 ||
          actualMime !== "image/webp" || !imageSignatureMatches(bytes, "image/webp")) {
        return response(req, { ok: false, error: "Private Offer poster bytes or WebP signature failed verification" }, 422);
      }
      const queueCleanup = async (privatePath: boolean, publicObjectPath: string | null, message: string) => {
        const { error } = await db.from("business_media_cleanup_jobs").upsert({
          asset_id: asset.id, business_id: businessId, media_field: "offer",
          private_bucket_id: privatePath ? asset.bucket_id : null,
          private_storage_path: privatePath ? asset.storage_path : null,
          public_storage_backend: publicObjectPath ? "r2" : null,
          public_object_key: publicObjectPath, status: "pending", attempt_count: 0,
          next_attempt_at: new Date().toISOString(), last_error: message.slice(0, 1000),
          updated_at: new Date().toISOString(),
        }, { onConflict: "asset_id" });
        if (error) throw error;
      };
      let copiedPublic = false;
      try {
        const copyResponse = await r2Operation("copy_private_public", "private", asset.storage_path, auth.user.id, {
          workflow: "owner_offer_submission_poster_publish",
          asset_id: asset.id, submission_id: submission.id, business_id: businessId,
          destination_key: publicPath,
        });
        const copyResult = await copyResponse.json().catch(() => null);
        if (!copyResponse.ok || copyResult?.ok !== true || copyResult?.data?.object_key !== publicPath ||
            copyResult?.data?.public_url !== publicUrl || copyResult?.data?.already_exists === true) {
          throw new Error(copyResult?.error || "Offer poster could not be promoted to public media");
        }
        copiedPublic = true;
      } catch (copyError) {
        const [{ data: latestAsset, error: latestAssetError }, { data: latestOffer, error: latestOfferError }, { data: latestSubmission, error: latestSubmissionError }] = await Promise.all([
          db.from("business_media_assets").select("status,offer_id,submission_id").eq("id", asset.id).maybeSingle(),
          db.from("offers").select("image_url").eq("id", offerId).eq("business_id", businessId).maybeSingle(),
          db.from("submissions").select("status").eq("id", submission.id).maybeSingle(),
        ]);
        if (!latestAssetError && !latestOfferError && !latestSubmissionError &&
            latestSubmission?.status === "done" && latestAsset?.status === "approved_published" &&
            latestAsset.offer_id === offerId && latestAsset.submission_id === null &&
            latestOffer?.image_url === publicUrl) {
          return response(req, { ok: true, status: "approved_published", changed: false, duplicate: true });
        }
        // A failed or duplicate copy may refer to an object another successful request already published.
        // Preserve the destination; never roll back a shared public key from this failure path.
        return response(req, { ok: false, error: copyError instanceof Error ? copyError.message : "Offer poster publication failed" }, 503);
      }
      const { error: decisionError } = await db.rpc("approve_owner_offer_submission_with_poster", {
        p_actor_id: auth.user.id, p_submission_id: submission.id, p_asset_id: asset.id,
        p_action: "approve", p_public_url: publicUrl, p_admin_note: note,
      });
      const [{ data: finalSubmission, error: finalSubmissionError }, { data: finalAsset, error: finalAssetError }, { data: finalOffer, error: finalOfferError }] = await Promise.all([
        db.from("submissions").select("status").eq("id", submission.id).maybeSingle(),
        db.from("business_media_assets").select("status,offer_id,submission_id").eq("id", asset.id).maybeSingle(),
        db.from("offers").select("image_url").eq("id", offerId).eq("business_id", businessId).maybeSingle(),
      ]);
      if (finalSubmissionError || finalAssetError || finalOfferError) {
        return response(req, { ok: false, error: "Approval result is uncertain. Refresh the moderation queue before retrying." }, 503);
      }
      const approved = finalSubmission?.status === "done" && finalAsset?.status === "approved_published" &&
        finalAsset?.offer_id === offerId && finalAsset?.submission_id === null && finalOffer?.image_url === publicUrl;
      if (!approved) {
        if (copiedPublic) {
          try { await deleteR2("delete_public", "public", publicPath, auth.user.id, { workflow: "owner_offer_submission_public_rollback", asset_id: asset.id }); }
          catch (cleanupError) { try { await queueCleanup(false, publicPath, cleanupError instanceof Error ? cleanupError.message : "Public rollback cleanup failed"); } catch { /* retry queue unavailable */ } }
        }
        return response(req, { ok: false, error: decisionError?.message || "Offer and poster could not be approved together; the public image was rolled back." }, 409);
      }
      let privateCleanupPending = false;
      try {
        await deleteR2("delete_private", "private", asset.storage_path, auth.user.id, {
          workflow: "owner_offer_submission_private_cleanup", asset_id: asset.id, submission_id: submission.id,
        });
      } catch (cleanupError) {
        privateCleanupPending = true;
        try { await queueCleanup(true, null, cleanupError instanceof Error ? cleanupError.message : "Private Offer poster cleanup failed"); } catch { /* retry queue unavailable */ }
      }
      return response(req, { ok: true, status: "approved_published", changed: true, private_cleanup_pending: privateCleanupPending });
      } finally {
        const { error: releaseLockError } = await db.rpc("release_owner_offer_poster_review", {
          p_actor_id: auth.user.id, p_asset_id: asset.id,
        });
        if (releaseLockError) console.error("Offer poster review lock release failed", releaseLockError);
      }
    }

    if (isSubmissionPrimaryProduct) {
      const { data: submission, error: submissionError } = await db.from("submissions")
        .select("id,business_id,submitted_by,type,status,payload,admin_note")
        .eq("id", asset.submission_id).maybeSingle();
      if (submissionError || !submission || submission.type !== "owner_product" ||
          submission.business_id !== asset.business_id || !submission.submitted_by ||
          submission.payload?.primary_image_required !== true ||
          submission.payload?.new_product_id !== submission.payload?.request_key) {
        return response(req, { ok: false, error: "The linked product request is invalid or unavailable" }, 409);
      }
      const businessId = String(submission.business_id);
      const productId = String(submission.payload.new_product_id ?? "");
      const requestKey = String(submission.payload.request_key ?? "");
      if (!/^[0-9a-f-]{36}$/i.test(productId) || productId !== requestKey ||
          asset.uploader_id !== submission.submitted_by || asset.business_id !== businessId ||
          asset.mime_type !== "image/webp" || Number(asset.file_size_bytes) <= 0 ||
          Number(asset.file_size_bytes) > 5 * 1024 * 1024) {
        return response(req, { ok: false, error: "Primary product image metadata is invalid" }, 409);
      }
      const privatePrefix = "r2-business/owners/" + submission.submitted_by + "/" + businessId +
        "/product-submissions/" + submission.id + "/";
      const privateFilename = String(asset.storage_path).startsWith(privatePrefix)
        ? String(asset.storage_path).slice(privatePrefix.length) : "";
      if (!/^[0-9a-f-]{36}[.]webp$/i.test(privateFilename)) {
        return response(req, { ok: false, error: "Primary product image private path is invalid" }, 409);
      }

      const userDb = createClient(url, serviceRoleKey, {
        auth: { persistSession: false, autoRefreshToken: false },
        global: { headers: { Authorization: "Bearer " + token } },
      });

      const queueCleanup = async (privatePath: boolean, publicPath: string | null, message: string) => {
        const { error } = await db.from("business_media_cleanup_jobs").upsert({
          asset_id: asset.id,
          business_id: businessId,
          media_field: "product",
          private_bucket_id: privatePath ? asset.bucket_id : null,
          private_storage_path: privatePath ? asset.storage_path : null,
          public_storage_backend: publicPath ? "r2" : null,
          public_object_key: publicPath,
          status: "pending",
          attempt_count: 0,
          next_attempt_at: new Date().toISOString(),
          last_error: message.slice(0, 1000),
          updated_at: new Date().toISOString(),
        }, { onConflict: "asset_id" });
        if (error) throw error;
      };

      const cleanupPrivate = async () => {
        try {
          await deleteR2("delete_private", "private", asset.storage_path, auth.user.id, {
            workflow: "owner_product_submission_private_cleanup",
            asset_id: asset.id,
            submission_id: submission.id,
          });
          return false;
        } catch (error) {
          try {
            await queueCleanup(true, null, error instanceof Error ? error.message : "Private image cleanup failed");
          } catch {
            // Cleanup remains pending if the retry queue is unavailable.
          }
          return true;
        }
      };

      if (action === "rejected") {
        if (submission.status !== "rejected") {
          if (!["new", "in_review"].includes(submission.status)) {
            return response(req, { ok: false, error: "This product request has already been reviewed" }, 409);
          }
          const { error: rejectError } = await userDb.from("submissions")
            .update({ status: "rejected", admin_note: note, updated_at: new Date().toISOString() })
            .eq("id", submission.id).in("status", ["new", "in_review"]);
          if (rejectError) return response(req, { ok: false, error: rejectError.message }, 400);
        }
        const { data: rejectedSubmission, error: rejectedSubmissionError } = await db.from("submissions")
          .select("status").eq("id", submission.id).maybeSingle();
        const { data: rejectedAsset, error: rejectedAssetError } = await db.from("business_media_assets")
          .select("status").eq("id", asset.id).maybeSingle();
        if (rejectedSubmissionError || rejectedAssetError || rejectedSubmission?.status !== "rejected" ||
            rejectedAsset?.status !== "rejected") {
          return response(req, { ok: false, error: "Product rejection could not be confirmed" }, 503);
        }
        const privateCleanupPending = await cleanupPrivate();
        return response(req, { ok: true, status: "rejected", changed: true, private_cleanup_pending: privateCleanupPending });
      }

      if (action !== "approved_published") {
        return response(req, { ok: false, error: "Submission-scoped product images can only be approved or rejected" }, 409);
      }
      if (submission.status === "done" && asset.status === "approved_published" && asset.product_id === productId) {
        const privateCleanupPending = await cleanupPrivate();
        return response(req, { ok: true, status: "approved_published", changed: false, private_cleanup_pending: privateCleanupPending });
      }
      if (!["new", "in_review"].includes(submission.status) || asset.status !== "pending_review" || asset.product_id) {
        return response(req, { ok: false, error: "This product request or image is no longer awaiting review" }, 409);
      }

      const { data: business, error: businessError } = await db.from("businesses")
        .select("id,owner_id,status,plan_code,plan_expires_at")
        .eq("id", businessId).maybeSingle();
      if (businessError || !business || business.owner_id !== submission.submitted_by || business.status !== "published") {
        return response(req, { ok: false, error: "The business must remain published and linked to this Owner before product approval" }, 409);
      }
      const effectivePlan = business.plan_expires_at && new Date(business.plan_expires_at).getTime() < Date.now()
        ? "free" : business.plan_code;
      const { data: plan, error: planError } = await db.from("plans")
        .select("limits").eq("code", effectivePlan).eq("is_active", true).maybeSingle();
      if (planError || !plan || Number(plan.limits?.products ?? 0) <= 0) {
        return response(req, { ok: false, error: "The current business plan does not include product catalogue access" }, 409);
      }

      const privateResponse = await r2Operation("read_private", "private", asset.storage_path, auth.user.id, {
        workflow: "owner_product_submission_approval_validation",
        asset_id: asset.id,
        submission_id: submission.id,
        business_id: businessId,
      });
      const bytes = new Uint8Array(await privateResponse.arrayBuffer());
      const actualMime = (privateResponse.headers.get("content-type") ?? "").split(";")[0].trim().toLowerCase();
      if (bytes.length !== Number(asset.file_size_bytes) || bytes.length > 5 * 1024 * 1024 ||
          actualMime !== "image/webp" || !imageSignatureMatches(bytes, "image/webp")) {
        return response(req, { ok: false, error: "Primary product image bytes or WebP signature failed verification" }, 422);
      }

      const publicPath = "businesses/" + businessId + "/products/" + productId + "/" + asset.id + ".webp";
      const publicUrl = "https://media.hellosadiqabad.com/" + publicPath;
      let copiedPublic = false;
      try {
        const copyResponse = await r2Operation("copy_private_public", "private", asset.storage_path, auth.user.id, {
          workflow: "owner_product_submission_primary_publish",
          asset_id: asset.id,
          submission_id: submission.id,
          business_id: businessId,
          destination_key: publicPath,
        });
        const copyResult = await copyResponse.json().catch(() => null);
        if (!copyResponse.ok || copyResult?.ok !== true || copyResult?.data?.object_key !== publicPath ||
            copyResult?.data?.public_url !== publicUrl) {
          throw new Error(copyResult?.error || "Primary product image could not be promoted to public media");
        }
        copiedPublic = true;
      } catch (copyError) {
        try {
          await deleteR2("delete_public", "public", publicPath, auth.user.id, {
            workflow: "owner_product_submission_public_rollback", asset_id: asset.id,
          });
        } catch (cleanupError) {
          try { await queueCleanup(false, publicPath, cleanupError instanceof Error ? cleanupError.message : "Public rollback cleanup failed"); } catch { /* retry queue unavailable */ }
        }
        return response(req, { ok: false, error: copyError instanceof Error ? copyError.message : "Primary image publication failed" }, 503);
      }

      const originalPayload = submission.payload as Record<string, unknown>;
      const approvedPayload = {
        ...originalPayload,
        id: productId,
        image_url: publicUrl,
        primary_image_asset_id: asset.id,
        primary_image_public_path: publicPath,
      };
      const { error: payloadUpdateError } = await db.from("submissions")
        .update({ payload: approvedPayload, admin_note: note, updated_at: new Date().toISOString() })
        .eq("id", submission.id).in("status", ["new", "in_review"]);
      if (payloadUpdateError) {
        try { await deleteR2("delete_public", "public", publicPath, auth.user.id, { workflow: "owner_product_submission_public_rollback", asset_id: asset.id }); }
        catch (cleanupError) {
          try { await queueCleanup(false, publicPath, cleanupError instanceof Error ? cleanupError.message : "Public rollback cleanup failed"); } catch { /* retry queue unavailable */ }
        }
        return response(req, { ok: false, error: payloadUpdateError.message }, 503);
      }

      const { error: approvalError } = await userDb.rpc("approve_submission", {
        p_submission_id: submission.id,
        p_action: "approve",
      });
      const { data: finalSubmission, error: finalSubmissionError } = await db.from("submissions")
        .select("status").eq("id", submission.id).maybeSingle();
      const { data: finalAsset, error: finalAssetError } = await db.from("business_media_assets")
        .select("status,product_id").eq("id", asset.id).maybeSingle();
      if (finalSubmissionError || finalAssetError) {
        return response(req, { ok: false, error: "Approval result is uncertain. Refresh the moderation queue before retrying." }, 503);
      }
      const approved = finalSubmission?.status === "done" &&
        finalAsset?.status === "approved_published" && finalAsset?.product_id === productId;
      if (!approved) {
        if (["new", "in_review"].includes(finalSubmission?.status ?? "")) {
          await db.from("submissions").update({ payload: originalPayload })
            .eq("id", submission.id).in("status", ["new", "in_review"]);
        }
        if (copiedPublic) {
          try { await deleteR2("delete_public", "public", publicPath, auth.user.id, { workflow: "owner_product_submission_public_rollback", asset_id: asset.id }); }
          catch (cleanupError) {
            try { await queueCleanup(false, publicPath, cleanupError instanceof Error ? cleanupError.message : "Public rollback cleanup failed"); } catch { /* retry queue unavailable */ }
          }
        }
        return response(req, { ok: false, error: approvalError?.message || "Product request could not be approved; its image publication was rolled back." }, 409);
      }

      const privateCleanupPending = await cleanupPrivate();
      return response(req, { ok: true, status: "approved_published", changed: true, private_cleanup_pending: privateCleanupPending });
    }

    if (asset.status === "rejected" && action === "approved_published") {
      return response(req, { ok: false, error: "Rejected media cannot be published" }, 409);
    }
    if (action === "unpublished" && !["approved_published", "removal_requested", "unpublished"].includes(asset.status)) {
      return response(req, { ok: false, error: "Only a published image can be unpublished" }, 409);
    }

    let businessId = asset.business_id as string | null;
    if (!businessId && asset.submission_id) {
      const { data: submission, error } = await db.from("submissions")
        .select("business_id").eq("id", asset.submission_id).maybeSingle();
      if (error) throw error;
      businessId = submission?.business_id ?? null;
    }

    const extension = asset.mime_type === "image/jpeg" ? "jpg" : asset.mime_type === "image/png" ? "png" : "webp";
    const productId = asset.product_id ?? asset.storage_path?.match(/\/products\/([0-9a-f-]{36})\//i)?.[1] ?? null;
    const offerId = asset.offer_id ?? asset.storage_path?.match(/\/offers\/([0-9a-f-]{36})\//i)?.[1] ?? null;
    const publicPath = businessId
      ? asset.media_field === "product"
        ? productId ? `businesses/${businessId}/products/${productId}/${asset.id}.webp` : null
        : asset.media_field === "offer"
          ? offerId ? `businesses/${businessId}/offers/${offerId}/${asset.id}.webp` : null
          : `businesses/${businessId}/${asset.media_field}/${asset.id}.${extension}`
      : null;
    let productPublicUrl: string | null = null;
    let offerPosterPublicUrl: string | null = null;
    let publicCleanupPending = false;
    const column = asset.media_field === "logo" ? "logo_url" : "cover_url";
    let approvalRollback: { businessId: string; column: string; previousUrl: string | null; publicUrl: string; publicPath: string } | null = null;

    if (action === "approved_published") {
      if (!businessId || !publicPath) {
        const { data: deferred, error: deferError } = await db.rpc("finalize_business_media_review", {
          p_asset_id: assetId,
          p_action: "approved_pending_promotion",
          p_actor_id: auth.user.id,
          p_admin_note: note,
        });
        if (deferError) throw deferError;
        return response(req, { ok: true, status: "approved_pending_promotion", waiting_for_business: true, changed: deferred === true });
      }
      const { data: business, error: businessReadError } = await db.from("businesses")
        .select("id,status,plan_code,plan_expires_at,logo_url,cover_url,gallery_urls").eq("id", businessId).maybeSingle();
      if (businessReadError) throw businessReadError;
      if (!business || business.status !== "published") {
        const { data: deferred, error: deferError } = asset.media_field === "product"
          ? await db.rpc("finalize_business_product_photo_review", {
              p_asset_id: assetId, p_action: "approved_pending_promotion", p_actor_id: auth.user.id, p_admin_note: note,
            })
          : asset.media_field === "offer"
            ? await db.rpc("finalize_business_offer_poster_review", {
                p_asset_id: assetId, p_action: "approved_pending_promotion", p_actor_id: auth.user.id, p_admin_note: note,
              })
            : await db.rpc("finalize_business_media_review", {
              p_asset_id: assetId, p_action: "approved_pending_promotion", p_actor_id: auth.user.id, p_admin_note: note,
            });
        if (deferError) throw deferError;
        return response(req, { ok: true, status: "approved_pending_promotion", waiting_for_business: true, changed: deferred === true });
      }
      if (asset.media_field === "cover") {
        const { data: plan, error: planError } = await db.from("plans").select("features").eq("code", business.plan_code).maybeSingle();
        if (planError) throw planError;
        if (!plan?.features?.cover) {
          const { data: deferred, error: deferError } = await db.rpc("finalize_business_media_review", {
            p_asset_id: assetId,
            p_action: "approved_pending_promotion",
            p_actor_id: auth.user.id,
            p_admin_note: note,
          });
          if (deferError) throw deferError;
          return response(req, { ok: true, status: "approved_pending_promotion", waiting_for_plan: true, changed: deferred === true });
        }
      }

      if (asset.media_field === "product") {
        const effectivePlan = business.plan_expires_at && new Date(business.plan_expires_at).getTime() < Date.now()
          ? "free" : business.plan_code;
        const [{ data: plan, error: planError }, { data: product, error: productError }] = await Promise.all([
          db.from("plans").select("limits").eq("code", effectivePlan).eq("is_active", true).maybeSingle(),
          db.from("business_products").select("id,is_active,photo_urls").eq("id", asset.product_id).eq("business_id", businessId).maybeSingle(),
        ]);
        if (planError) throw planError;
        if (productError) throw productError;
        const maxPhotos = Number(plan?.limits?.product_photos ?? 0);
        if (!product || !product.is_active || maxPhotos <= 0 || (product.photo_urls ?? []).length >= maxPhotos) {
          const { data: deferred, error: deferError } = await db.rpc("finalize_business_product_photo_review", {
            p_asset_id: assetId, p_action: "approved_pending_promotion",
            p_actor_id: auth.user.id, p_admin_note: note,
          });
          if (deferError) throw deferError;
          return response(req, { ok: true, status: "approved_pending_promotion", waiting_for_plan_or_product: true, changed: deferred === true });
        }
      }

      if (asset.media_field === "offer") {
        const effectivePlan = business.plan_expires_at && new Date(business.plan_expires_at).getTime() < Date.now()
          ? "free" : business.plan_code;
        const [{ data: plan, error: planError }, { data: offer, error: offerError }] = await Promise.all([
          db.from("plans").select("limits,features").eq("code", effectivePlan).eq("is_active", true).maybeSingle(),
          db.from("offers").select("id,business_id,status,image_url").eq("id", offerId).eq("business_id", businessId).maybeSingle(),
        ]);
        if (planError) throw planError;
        if (offerError) throw offerError;
        if (!offer || !["active", "paused"].includes(offer.status)) throw new Error("The approved offer is no longer available");
        if (Number(plan?.limits?.offers ?? 0) <= 0 || plan?.features?.offers !== true) {
          const { data: deferred, error: deferError } = await db.rpc("finalize_business_offer_poster_review", {
            p_asset_id: assetId, p_action: "approved_pending_promotion",
            p_actor_id: auth.user.id, p_admin_note: note,
          });
          if (deferError) throw deferError;
          return response(req, { ok: true, status: "approved_pending_promotion", waiting_for_plan: true, changed: deferred === true });
        }
        if (offer.image_url) throw new Error("This offer already has a poster; the new image was not published");
      }

      if (asset.media_field === "gallery") {
        const { data: plan, error: planError } = await db.from("plans").select("limits").eq("code", business.plan_code).maybeSingle();
        if (planError) throw planError;
        const maxGallery = Number(plan?.limits?.gallery ?? 0);
        if (maxGallery <= 0 || (business.gallery_urls ?? []).length >= maxGallery) {
          const { data: deferred, error: deferError } = await db.rpc("finalize_business_media_review", {
            p_asset_id: assetId, p_action: "approved_pending_promotion",
            p_actor_id: auth.user.id, p_admin_note: note,
          });
          if (deferError) throw deferError;
          return response(req, { ok: true, status: "approved_pending_promotion", waiting_for_plan: true, changed: deferred === true });
        }
      }
      const previousUrl = (asset.media_field === "logo" ? business.logo_url : business.cover_url) ?? null;
      let publicUrl: string;
      if (isR2) {
        const readResponse = await r2Operation("read_private", "private", asset.storage_path, auth.user.id, { workflow: "business_media_approval_validation", asset_id: asset.id });
        const bytes = new Uint8Array(await readResponse.arrayBuffer());
        const expectedMime = asset.mime_type;
        const actualMime = readResponse.headers.get("content-type")?.split(";")[0]?.trim();
        if (!bytes.length || bytes.length > 5 * 1024 * 1024 || actualMime !== expectedMime || !imageSignatureMatches(bytes, expectedMime)) throw new Error("Private R2 image failed approval validation");
        const copyCapability = await issueR2MediaCapability(db, {
          operation: "copy_private_public", bucketScope: "private", objectKey: asset.storage_path,
          createdBy: auth.user.id,
          metadata: { workflow: "business_media_approval", asset_id: asset.id, destination_key: publicPath },
        });
        const copyResponse = await fetch(`${MEDIA_API_BASE}/ops`, { method: "POST", headers: { "X-Media-Capability": copyCapability.token } });
        const copyResult = await copyResponse.json().catch(() => null);
        if (copyResult?.data?.already_exists === true) throw new Error("A public image key collision was detected; approval was not changed");
        if (!copyResponse.ok || copyResult?.ok !== true || copyResult?.data?.object_key !== publicPath) {
          await deleteR2("delete_public", "public", publicPath, auth.user.id, { workflow: "business_media_approval_copy_rollback", asset_id: asset.id }).catch(() => undefined);
          throw new Error("Approved image could not be promoted to public R2 media");
        }
        publicUrl = `https://media.hellosadiqabad.com/${publicPath}`;
        if (copyResult?.data?.public_url !== publicUrl) {
          await deleteR2("delete_public", "public", publicPath, auth.user.id, { workflow: "business_media_approval_rollback", asset_id: asset.id }).catch(() => undefined);
          throw new Error("Public R2 image URL validation failed");
        }
      } else {
        if (!await hasObject(publicBucket, publicPath)) {
          const { error: copyError } = await db.storage.from(pendingBucket).copy(asset.storage_path, publicPath, { destinationBucket: publicBucket });
          if (copyError && !await hasObject(publicBucket, publicPath)) throw copyError;
        }
        const { data: publicData } = db.storage.from(publicBucket).getPublicUrl(publicPath);
        publicUrl = publicData.publicUrl;
      }
      let updatedBusiness: { id: string } | null = null;
      if (asset.media_field === "product") {
        productPublicUrl = publicUrl;
        updatedBusiness = { id: businessId };
      } else if (asset.media_field === "offer") {
        offerPosterPublicUrl = publicUrl;
        updatedBusiness = { id: businessId };
      } else if (asset.media_field === "gallery") {
        const { data: galleryPublished, error: galleryPublishError } = await db.rpc("manage_business_gallery_publication", {
          p_asset_id: assetId, p_public_url: publicUrl, p_action: "publish",
        });
        if (galleryPublishError) throw galleryPublishError;
        if (galleryPublished !== true) {
          if (isR2) await deleteR2("delete_public", "public", publicPath, auth.user.id, { workflow: "business_media_approval_rollback", asset_id: asset.id }).catch(() => undefined);
          else await removeIfPresent(publicBucket, publicPath).catch(() => undefined);
          const { data: deferred, error: deferError } = await db.rpc("finalize_business_media_review", {
            p_asset_id: assetId, p_action: "approved_pending_promotion",
            p_actor_id: auth.user.id, p_admin_note: note,
          });
          if (deferError) throw deferError;
          return response(req, { ok: true, status: "approved_pending_promotion", waiting_for_plan: true, changed: deferred === true });
        }
        updatedBusiness = { id: businessId };
      } else {
        const { data, error: businessUpdateError } = await db.from("businesses")
          .update({ [column]: publicUrl, updated_at: new Date().toISOString() })
          .eq("id", businessId).eq("status", "published").select("id").maybeSingle();
        if (businessUpdateError) throw businessUpdateError;
        updatedBusiness = data;
      }
      if (!updatedBusiness) {
        if (isR2) await deleteR2("delete_public", "public", publicPath, auth.user.id, { workflow: "business_media_approval_rollback", asset_id: asset.id }).catch(() => undefined);
        else await removeIfPresent(publicBucket, publicPath).catch(() => undefined);
        throw new Error("The published business could not be updated");
      }
      if (asset.media_field !== "product" && asset.media_field !== "offer") {
        approvalRollback = { businessId, column, previousUrl, publicUrl, publicPath };
      }
    } else if ((action === "unpublished" || action === "rejected") && businessId && publicPath) {
      if (asset.media_field === "product" || asset.media_field === "offer") {
        // Product and offer image URLs/status are changed atomically by their media finalizer.
      } else if (asset.media_field === "gallery" && action === "unpublished") {
        const { error: updateError } = await db.rpc("manage_business_gallery_publication", {
          p_asset_id: assetId, p_public_url: isR2 ? `https://media.hellosadiqabad.com/${publicPath}` : db.storage.from(publicBucket).getPublicUrl(publicPath).data.publicUrl,
          p_action: "unpublish",
        });
        if (updateError) throw updateError;
      } else if (asset.media_field !== "gallery" && asset.media_field !== "product") {
        const { data: business, error: businessReadError } = await db.from("businesses")
          .select("logo_url,cover_url").eq("id", businessId).maybeSingle();
        if (businessReadError) throw businessReadError;
        const currentUrl = asset.media_field === "logo" ? business?.logo_url : business?.cover_url;
        if (currentUrl?.includes(publicPath)) {
          const { error: clearError } = await db.from("businesses")
            .update({ [column]: null, updated_at: new Date().toISOString() }).eq("id", businessId);
          if (clearError) throw clearError;
        }
      }
      if (asset.media_field !== "product" && asset.media_field !== "offer") {
        if (isR2) await deleteR2("delete_public", "public", publicPath, auth.user.id, { workflow: "business_media_unpublish", asset_id: asset.id });
        else await removeIfPresent(publicBucket, publicPath);
      }
    }

    const { data: finalized, error: finalizeError } = asset.media_field === "product"
      ? await db.rpc("finalize_business_product_photo_review", {
          p_asset_id: assetId, p_action: action, p_actor_id: auth.user.id,
          p_admin_note: note, p_public_url: productPublicUrl,
        })
      : asset.media_field === "offer"
        ? await db.rpc("finalize_business_offer_poster_review", {
            p_asset_id: assetId, p_action: action, p_actor_id: auth.user.id,
            p_admin_note: note, p_public_url: offerPosterPublicUrl,
          })
        : await db.rpc("finalize_business_media_review", {
            p_asset_id: assetId, p_action: action, p_actor_id: auth.user.id, p_admin_note: note,
          });
    if (finalizeError) {
      const { data: latestAsset } = await db.from("business_media_assets").select("status").eq("id", assetId).maybeSingle();
      if (latestAsset?.status !== action) {
        if (action === "approved_published" && ["product", "offer"].includes(asset.media_field) && isR2 && publicPath) {
          await deleteR2("delete_public", "public", publicPath, auth.user.id, {
            workflow: asset.media_field === "offer" ? "offer_poster_approval_rollback" : "product_photo_approval_rollback",
            asset_id: asset.id,
          }).catch(() => undefined);
        }
        if (action === "approved_published" && approvalRollback) {
          if (asset.media_field === "gallery") {
            const { data: latestBusiness } = await db.from("businesses")
              .select("gallery_urls").eq("id", approvalRollback.businessId).maybeSingle();
            const restoredGallery = (latestBusiness?.gallery_urls ?? []).filter((value: string) => !value.includes(approvalRollback.publicPath));
            await db.from("businesses").update({ gallery_urls: restoredGallery, updated_at: new Date().toISOString() })
              .eq("id", approvalRollback.businessId);
          } else {
            await db.from("businesses").update({
              [approvalRollback.column]: approvalRollback.previousUrl,
              updated_at: new Date().toISOString(),
            }).eq("id", approvalRollback.businessId).eq(approvalRollback.column, approvalRollback.publicUrl);
          }
          if (isR2) await deleteR2("delete_public", "public", approvalRollback.publicPath, auth.user.id, { workflow: "business_media_review_rollback", asset_id: asset.id }).catch(() => undefined);
          else await removeIfPresent(publicBucket, approvalRollback.publicPath).catch(() => undefined);
        }
        throw finalizeError;
      }
    }

    if (["product", "offer"].includes(asset.media_field) && action === "unpublished" && publicPath) {
      try {
        if (isR2) await deleteR2("delete_public", "public", publicPath, auth.user.id, {
          workflow: asset.media_field === "offer" ? "offer_poster_unpublish" : "product_photo_unpublish",
          asset_id: asset.id,
        });
        else await removeIfPresent(publicBucket, publicPath);
      } catch {
        publicCleanupPending = true;
      }
    }

    let privateCleanupPending = false;
    if (action === "rejected" || (action === "approved_published" && businessId && publicPath)) {
      try {
        if (isR2) await deleteR2("delete_private", "private", asset.storage_path, auth.user.id, { workflow: "business_media_review_cleanup", asset_id: asset.id });
        else await removeIfPresent(pendingBucket, asset.storage_path);
      } catch {
        privateCleanupPending = true;
      }
    }

    return response(req, { ok: true, status: action, changed: finalized === true, private_cleanup_pending: privateCleanupPending, public_cleanup_pending: publicCleanupPending });
  } catch (error) {
    return response(req, { ok: false, error: error instanceof Error ? error.message : "Media review failed" }, 400);
  }
});
