import { createClient } from "npm:@supabase/supabase-js@2";
import { issueR2MediaCapability } from "../_shared/r2MediaCapability.ts";
function hashRateKey(value: string): Promise<string> {
  const bytes = new TextEncoder().encode(value);
  return crypto.subtle.digest("SHA-256", bytes).then((digest) =>
    Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, "0")).join("")
  );
}

async function readJsonObject(req: Request, maxBytes: number): Promise<Record<string, unknown> | null> {
  const declaredLength = Number(req.headers.get("content-length") ?? 0);
  if (declaredLength > maxBytes) {
    await req.body?.cancel();
    return null;
  }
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
      if (total > maxBytes) {
        await reader.cancel();
        return null;
      }
      chunks.push(value);
    }
  } catch {
    return null;
  }
  const bytes = new Uint8Array(total);
  let offset = 0;
  for (const chunk of chunks) {
    bytes.set(chunk, offset);
    offset += chunk.byteLength;
  }
  try {
    const parsed: unknown = JSON.parse(new TextDecoder().decode(bytes));
    return parsed && typeof parsed === "object" && !Array.isArray(parsed)
      ? parsed as Record<string, unknown>
      : null;
  } catch {
    return null;
  }
}

const supabaseUrl = Deno.env.get("SUPABASE_URL");
const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
if (!supabaseUrl || !serviceRoleKey) throw new Error("Missing Supabase service configuration");

const db = createClient(supabaseUrl, serviceRoleKey, {
  auth: { persistSession: false, autoRefreshToken: false },
});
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

async function limited(key: string, limit: number, seconds: number) {
  const { data, error } = await db.rpc("check_rate_limit", {
    p_key: key,
    p_limit: limit,
    p_window_seconds: seconds,
  });
  return !error && data === true;
}

function extractBearerToken(header: string | null): string | null {
  if (!header) return null;
  const value = header.trim();
  if (!value.toLowerCase().startsWith("bearer ")) return null;
  return value.slice(7).trim() || null;
}
function isValidUuid(value: unknown): value is string {
  return typeof value === "string" &&
    /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(value);
}
function pakistanMonthRange() {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: "Asia/Karachi", year: "numeric", month: "2-digit",
  }).formatToParts(new Date());
  const year = parts.find((part) => part.type === "year")?.value ?? "";
  const month = parts.find((part) => part.type === "month")?.value ?? "";
  const start = new Date(`${year}-${month}-01T00:00:00+05:00`);
  const end = new Date(Date.UTC(Number(year), Number(month), 1) - 5 * 60 * 60 * 1000);
  return { start: start.toISOString(), end: end.toISOString() };
}

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return response(req, { ok: true });
  if (req.method !== "POST") return response(req, { ok: false, error: "Method not allowed" }, 405);

  try {
    const body = await readJsonObject(req, 4_096);
    if (!body) return response(req, { ok: false, error: "Invalid request" }, 400);

    const field = body.media_field;
    const mime = body.mime_type;
    const size = Number(body.file_size_bytes);
    const mode = body.mode === "owner_change" ? "owner_change" : body.mode === "owner_product_submission" ? "owner_product_submission" : "submission";
    const sessionId = body.session_id;

    if (!["logo", "cover", "gallery", "product", "offer"].includes(String(field)) ||
        (field === "product" && ((mode !== "owner_change" && mode !== "owner_product_submission") || (mode === "owner_change" ? !isValidUuid(body.product_id) : !isValidUuid(body.submission_id)) || mime !== "image/webp")) ||
        (field === "offer" && (mode !== "owner_change" || !isValidUuid(body.offer_id) || mime !== "image/webp")) ||
        !["image/jpeg", "image/png", "image/webp"].includes(String(mime)) ||
        !Number.isInteger(size) || size <= 0 || size > 5 * 1024 * 1024) {
      return response(req, { ok: false, error: "Invalid image upload details" }, 400);
    }

    const ip = req.headers.get("cf-connecting-ip") ??
      req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "";
    if (ip) {
      const ipKey = await hashRateKey(ip);
      if (!await limited(`business-media:v2:ip:${ipKey}`, 8, 3_600)) {
        return response(req, { ok: false, error: "Too many image uploads. Please try again later." }, 429);
      }
    }

    const extension = mime === "image/jpeg" ? "jpg" : mime === "image/png" ? "png" : "webp";
    let submissionSessionHash = "";
    let ownerUserId = "";

    if (mode === "owner_change" || mode === "owner_product_submission") {
      if (!isValidUuid(body.business_id)) {
        return response(req, { ok: false, error: "A valid business is required for an owner image change" }, 400);
      }
      const token = extractBearerToken(req.headers.get("authorization"));
      if (!token) return response(req, { ok: false, error: "Please sign in to change business images" }, 401);
      const { data: auth, error: authError } = await db.auth.getUser(token);
      if (authError || !auth.user) return response(req, { ok: false, error: "Please sign in to change business images" }, 401);
      ownerUserId = auth.user.id;

      const { data: profile, error: profileError } = await db.from("profiles")
        .select("role,is_active").eq("id", auth.user.id).maybeSingle();
      if (profileError || profile?.role !== "owner" || profile.is_active !== true) {
        return response(req, { ok: false, error: "An active approved owner account is required" }, 403);
      }

      const { data: business, error: businessError } = await db.from("businesses")
        .select("id,owner_id,status,plan_code,plan_expires_at")
        .eq("id", body.business_id).eq("owner_id", auth.user.id).maybeSingle();
      if (businessError || !business || business.status !== "published") {
        return response(req, { ok: false, error: "You can change images only for your own published business" }, 403);
      }

      if (field === "cover") {
        const { data: plan, error: planError } = await db.from("plans")
          .select("features").eq("code", business.plan_code).maybeSingle();
        if (planError || !plan?.features?.cover) {
          return response(req, { ok: false, error: "A Basic or Premium plan is required to request a cover image" }, 403);
        }
      }
      if (field === "product" && mode === "owner_change") {
        const productId = String(body.product_id);
        const { data: product, error: productError } = await db.from("business_products")
          .select("id,is_active").eq("id", productId).eq("business_id", business.id).maybeSingle();
        if (productError || !product || !product.is_active) {
          return response(req, { ok: false, error: "An active product belonging to this business is required" }, 403);
        }
        const effectivePlan = business.plan_expires_at && new Date(business.plan_expires_at).getTime() < Date.now()
          ? "free" : business.plan_code;
        const { data: plan, error: planError } = await db.from("plans")
          .select("limits").eq("code", effectivePlan).eq("is_active", true).maybeSingle();
        if (planError || !plan) return response(req, { ok: false, error: "Product photo plan allowance could not be checked" }, 503);
        const maxPhotos = Number(plan.limits?.product_photos ?? 0);
        if (maxPhotos <= 0) return response(req, { ok: false, error: "Product photos are not included in your current plan" }, 403);
        const { count, error: photoCountError } = await db.from("business_media_assets")
          .select("id", { count: "exact", head: true })
          .eq("business_id", business.id).eq("product_id", productId).eq("media_field", "product")
          .in("status", ["pending_review", "approved_pending_promotion", "approved_published", "removal_requested"]);
        if (photoCountError) return response(req, { ok: false, error: "Product photo usage could not be checked" }, 503);
        if ((count ?? 0) >= maxPhotos) return response(req, { ok: false, error: "This product has reached its photo limit" }, 403);
      } else if (field === "product" && mode === "owner_product_submission") {
        const { data: pendingSubmission, error: submissionError } = await db.from("submissions")
          .select("id,payload,status,submitted_by")
          .eq("id", body.submission_id).eq("business_id", business.id)
          .eq("type", "owner_product").eq("submitted_by", auth.user.id)
          .in("status", ["new", "in_review"]).maybeSingle();
        if (submissionError || !pendingSubmission ||
            pendingSubmission.payload?.primary_image_required !== true ||
            pendingSubmission.payload?.new_product_id !== pendingSubmission.payload?.request_key) {
          return response(req, { ok: false, error: "A matching pending product request with a primary image is required" }, 403);
        }
        const effectivePlan = business.plan_expires_at && new Date(business.plan_expires_at).getTime() < Date.now()
          ? "free" : business.plan_code;
        const { data: plan, error: planError } = await db.from("plans")
          .select("limits").eq("code", effectivePlan).eq("is_active", true).maybeSingle();
        if (planError || !plan) return response(req, { ok: false, error: "Product catalogue plan allowance could not be checked" }, 503);
        if (Number(plan.limits?.products ?? 0) <= 0) {
          return response(req, { ok: false, error: "Product catalogue is not included in your current plan" }, 403);
        }
      } else if (field === "offer") {
        const offerId = String(body.offer_id);
        const { data: offer, error: offerError } = await db.from("offers")
          .select("id,business_id,status,image_url").eq("id", offerId).eq("business_id", business.id).maybeSingle();
        if (offerError) return response(req, { ok: false, error: "Offer details could not be checked" }, 503);
        let pendingOfferSubmission: { id: string } | null = null;
        if (!offer) {
          const { data: pending, error: pendingError } = await db.from("submissions")
            .select("id").eq("type", "owner_offer").eq("business_id", business.id)
            .eq("submitted_by", auth.user.id).in("status", ["new", "in_review"])
            .filter("payload->>id", "eq", offerId).maybeSingle();
          if (pendingError) return response(req, { ok: false, error: "Pending offer request could not be verified" }, 503);
          pendingOfferSubmission = pending;
        }
        if ((!offer || !["active", "paused"].includes(offer.status)) && !pendingOfferSubmission) {
          return response(req, { ok: false, error: "A matching pending or approved offer belonging to this business is required" }, 403);
        }
        if (offer?.image_url) return response(req, { ok: false, error: "This offer already has a poster" }, 409);
        const effectivePlan = business.plan_expires_at && new Date(business.plan_expires_at).getTime() < Date.now()
          ? "free" : business.plan_code;
        const { data: plan, error: planError } = await db.from("plans")
          .select("limits,features").eq("code", effectivePlan).eq("is_active", true).maybeSingle();
        if (planError || !plan) return response(req, { ok: false, error: "Offer poster plan allowance could not be checked" }, 503);
        if (Number(plan.limits?.offers ?? 0) <= 0 || plan.features?.offers !== true) {
          return response(req, { ok: false, error: "Offer posters require an active Premium plan" }, 403);
        }
        let posterCountQuery = db.from("business_media_assets").select("id", { count: "exact", head: true })
          .eq("business_id", business.id).eq("media_field", "offer")
          .in("status", ["pending_review", "approved_pending_promotion", "approved_published", "removal_requested"]);
        posterCountQuery = pendingOfferSubmission
          ? posterCountQuery.eq("submission_id", pendingOfferSubmission.id)
          : posterCountQuery.eq("offer_id", offerId);
        const { count, error: posterCountError } = await posterCountQuery;
        if (posterCountError) return response(req, { ok: false, error: "Offer poster usage could not be checked" }, 503);
        if ((count ?? 0) >= 1) return response(req, { ok: false, error: "This offer already has a poster request or published poster" }, 403);
      } else if (field === "gallery") {
        const { data: plan, error: planError } = await db.from("plans")
          .select("limits").eq("code", business.plan_code).eq("is_active", true).maybeSingle();
        if (planError || !plan) return response(req, { ok: false, error: "Gallery plan allowance could not be checked" }, 503);
        const maxGallery = Number(plan.limits?.gallery ?? 0);
        const { data: current, error: businessReadError } = await db.from("businesses")
          .select("gallery_urls").eq("id", business.id).maybeSingle();
        if (businessReadError || !current) return response(req, { ok: false, error: "Gallery details could not be checked" }, 503);
        const { count: pendingCount, error: pendingError } = await db.from("business_media_assets")
          .select("id", { count: "exact", head: true })
          .eq("business_id", business.id).eq("media_field", "gallery")
          .in("status", ["pending_review", "approved_pending_promotion"]);
        if (pendingError) return response(req, { ok: false, error: "Pending gallery uploads could not be checked" }, 503);
        if (maxGallery <= 0 || (current.gallery_urls?.length ?? 0) + (pendingCount ?? 0) >= maxGallery) {
          return response(req, { ok: false, error: "Your current plan gallery limit has been reached" }, 403);
        }
      } else if (field !== "product" && field !== "offer") {
        const month = pakistanMonthRange();
        const { count, error: usageError } = await db.from("business_image_change_requests")
          .select("id", { count: "exact", head: true })
          .eq("business_id", business.id)
          .eq("owner_id", auth.user.id)
          .gte("requested_at", month.start)
          .lt("requested_at", month.end);
        if (usageError) return response(req, { ok: false, error: "Image-change allowance could not be checked" }, 503);
        if ((count ?? 0) >= 2) {
          return response(req, { ok: false, error: "Monthly image-change limit reached (2 per business)" }, 429);
        }
      }

      const ownerKey = await hashRateKey(`${auth.user.id}:${business.id}`);
      if (!await limited(`business-media:owner:${ownerKey}`, 5, 3_600)) {
        return response(req, { ok: false, error: "Too many image-change attempts. Please try again later." }, 429);
      }
    } else {
      if (typeof sessionId !== "string" || sessionId.length < 8 || sessionId.length > 128) {
        return response(req, { ok: false, error: "Invalid upload session" }, 400);
      }
      const sessionKey = await hashRateKey(sessionId);
      submissionSessionHash = sessionKey;
      if (!await limited(`business-media:v2:session:${sessionKey}`, 4, 3_600)) {
        return response(req, { ok: false, error: "Too many image uploads for this session. Please try again later." }, 429);
      }
    }

    // Legacy Supabase signed-upload issuance is disabled. All new uploads must use R2.
    let r2: Record<string, string> | null = null;
    if (mode === "submission") {
      const r2Path = `r2-business/pending/${submissionSessionHash}/${crypto.randomUUID()}/${field}.${extension}`;
      try {
        const upload = await issueR2MediaCapability(db, {
          operation: "upload", bucketScope: "private", objectKey: r2Path,
          contentType: String(mime), expectedSizeBytes: size,
          metadata: { workflow: "public_business_submission", session_hash: submissionSessionHash, media_field: String(field) },
        });
        const cleanup = await issueR2MediaCapability(db, {
          operation: "delete_private", bucketScope: "private", objectKey: r2Path,
          metadata: { workflow: "public_business_submission_cleanup", session_hash: submissionSessionHash, media_field: String(field) },
        });
        r2 = { path: r2Path, capability: upload.token, cleanup_capability: cleanup.token, upload_url: "/api/media/upload" };
      } catch {
        return response(req, { ok: false, error: "Secure R2 image authorization is temporarily unavailable. Please retry." }, 503);
      }
    } else if (mode === "owner_change" || mode === "owner_product_submission") {
      const productPhoto = field === "product" && mode === "owner_change";
      const productSubmissionPhoto = field === "product" && mode === "owner_product_submission";
      const offerPoster = field === "offer";
      const productSegment = productPhoto ? "/products/" + String(body.product_id)
        : productSubmissionPhoto ? "/product-submissions/" + String(body.submission_id) : "";
      const offerSegment = offerPoster ? "/offers/" + String(body.offer_id) : "";
      const productFilename = productPhoto || productSubmissionPhoto || offerPoster
        ? crypto.randomUUID() + ".webp" : crypto.randomUUID() + "." + extension;
      const r2Path = "r2-business/owners/" + ownerUserId + "/" + String(body.business_id) + productSegment + offerSegment + "/" + productFilename;
      try {
        const upload = await issueR2MediaCapability(db, {
          operation: "upload", bucketScope: "private", objectKey: r2Path,
          contentType: String(mime), expectedSizeBytes: size, createdBy: ownerUserId,
          metadata: productPhoto
            ? {
                workflow: "owner_business_product_photo",
                business_id: String(body.business_id), media_field: "product",
                product_id: String(body.product_id),
              }
            : productSubmissionPhoto
              ? {
                  workflow: "owner_business_product_submission",
                  business_id: String(body.business_id), media_field: "product",
                  submission_id: String(body.submission_id),
                }
              : offerPoster
                ? {
                    workflow: "owner_business_offer_poster",
                    business_id: String(body.business_id), media_field: "offer",
                    offer_id: String(body.offer_id),
                  }
                : {
                    workflow: "owner_business_image_change",
                    business_id: String(body.business_id), media_field: String(field),
                  },
        });
        const cleanup = await issueR2MediaCapability(db, {
          operation: "delete_private", bucketScope: "private", objectKey: r2Path, createdBy: ownerUserId,
          metadata: {
            workflow: productPhoto ? "owner_business_product_photo_cleanup"
              : productSubmissionPhoto ? "owner_business_product_submission_cleanup"
              : offerPoster ? "owner_business_offer_poster_cleanup" : "owner_business_image_change_cleanup",
            business_id: String(body.business_id), media_field: String(field),
            ...(productPhoto ? { product_id: String(body.product_id) } : {}),
            ...(productSubmissionPhoto ? { submission_id: String(body.submission_id) } : {}),
            ...(offerPoster ? { offer_id: String(body.offer_id) } : {}),
          },
        });
        r2 = { path: r2Path, capability: upload.token, cleanup_capability: cleanup.token, upload_url: "/api/media/upload" };
      } catch {
        return response(req, { ok: false, error: "Secure R2 image authorization is temporarily unavailable. Please retry." }, 503);
      }
    }

    return response(req, {
      ok: true,
      data: { r2 },
    });
  } catch {
    return response(req, { ok: false, error: "Could not prepare image upload" }, 500);
  }
});
