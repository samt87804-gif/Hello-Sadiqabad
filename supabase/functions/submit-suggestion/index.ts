import { createClient } from "npm:@supabase/supabase-js@2";
import { issueR2MediaCapability } from "../_shared/r2MediaCapability.ts";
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

async function hashRateKey(value: string): Promise<string> {
  const bytes = new TextEncoder().encode(value);
  const digest = await crypto.subtle.digest("SHA-256", bytes);
  return Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, "0")).join("");
}

async function readJsonObject(req: Request, maxBytes = 16_384): Promise<Record<string, unknown> | null> {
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

const url = Deno.env.get("SUPABASE_URL");
const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
if (!url || !serviceRoleKey) throw new Error("Missing Supabase service configuration");
const db = createClient(url, serviceRoleKey, { auth: { persistSession: false, autoRefreshToken: false } });
const MEDIA_API_BASE = "https://hellosadiqabad.com/api/media";
async function callR2Ops(capability: string) {
  return await fetch(`${MEDIA_API_BASE}/ops`, { method: "POST", headers: { "X-Media-Capability": capability } });
}
async function cleanupR2Private(path: string, metadata: Record<string, unknown> = {}) {
  const cap = await issueR2MediaCapability(db, { operation: "delete_private", bucketScope: "private", objectKey: path, metadata });
  const response = await callR2Ops(cap.token);
  if (!response.ok) throw new Error("R2 private media cleanup failed");
}
const allowedOrigins = (Deno.env.get("ALLOWED_ORIGINS") ??
  "https://hello-sadiqabad-2bs.pages.dev,https://hellosadiqabad.com,https://www.hellosadiqabad.com,http://localhost:3000,http://localhost:5173,http://127.0.0.1:5173")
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

async function limited(key: string, limit: number, seconds: number) {
  const { data, error } = await db.rpc("check_rate_limit", {
    p_key: key,
    p_limit: limit,
    p_window_seconds: seconds,
  });
  return !error && data === true;
}

function isValidOpeningHours(value: unknown): boolean {
  if (!value || typeof value !== "object" || Array.isArray(value)) return false;
  const input = value as Record<string, unknown>;
  const allowedDays = ["mon", "tue", "wed", "thu", "fri", "sat", "sun"];
  if (Object.keys(input).some((key) => !allowedDays.includes(key))) return false;
  const timePattern = /^(?:[01][0-9]|2[0-3]):[0-5][0-9]$/;
  return Object.entries(input).every(([day, ranges]) => {
    if (!allowedDays.includes(day) || !Array.isArray(ranges) || ranges.length > 2) return false;
    return ranges.every((range) => {
      if (!range || typeof range !== "object" || Array.isArray(range)) return false;
      const item = range as Record<string, unknown>;
      return typeof item.open === "string" && typeof item.close === "string" &&
        timePattern.test(item.open) && timePattern.test(item.close) && item.open < item.close;
    });
  });
}

function isSafeGoogleMapsUrl(value: unknown): value is string {
  if (typeof value !== "string" || !value.trim()) return false;
  try {
    const parsed = new URL(value.trim());
    const host = parsed.hostname.toLowerCase();
    const allowedHost = ["google.com", "www.google.com", "maps.google.com", "maps.app.goo.gl", "goo.gl"].includes(host);
    return parsed.protocol === "https:" && allowedHost &&
      !parsed.username && !parsed.password && (!parsed.port || parsed.port === "443");
  } catch {
    return false;
  }
}

function validString(value: unknown, min: number, max: number): value is string {
  return typeof value === "string" && value.trim().length >= min && value.trim().length <= max;
}

async function authenticatedOwnerId(req: Request): Promise<string | null> {
  const token = extractBearerToken(req.headers.get("authorization"));
  if (!token) return null;
  const { data: authData, error: authError } = await db.auth.getUser(token);
  if (authError || !authData.user) return null;

  const { data: profile, error: profileError } = await db.from("profiles")
    .select("role,is_active").eq("id", authData.user.id).maybeSingle();
  if (profileError || profile?.role !== "owner" || profile.is_active !== true) return null;
  return authData.user.id;
}

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return reply(req, { ok: true });
  if (req.method !== "POST") return reply(req, { ok: false, error: "Method not allowed" }, 405);

  try {
    const body = await readJsonObject(req, 12_288);
    if (!body) return reply(req, { ok: false, error: "Invalid or oversized request body" }, 400);
    if (body.website_hp) return reply(req, { ok: true });

    const types = ["new_business", "correction", "claim", "phone_suggestion", "report", "broken_image", "plan_upgrade"];
    if (typeof body.type !== "string" || !types.includes(body.type) ||
      !body.payload || typeof body.payload !== "object" || Array.isArray(body.payload)) {
      return reply(req, { ok: false, error: "Invalid submission" }, 400);
    }
    if (new TextEncoder().encode(JSON.stringify(body.payload)).byteLength > 8_192) {
      return reply(req, { ok: false, error: "Submission details are too large" }, 400);
    }
    if (body.business_id !== undefined && body.business_id !== null && !isValidUuid(body.business_id)) {
      return reply(req, { ok: false, error: "Invalid business reference" }, 400);
    }
    if (body.contact_name !== undefined && body.contact_name !== null && !validString(body.contact_name, 2, 100)) {
      return reply(req, { ok: false, error: "Invalid contact name" }, 400);
    }
    if (body.contact_phone !== undefined && body.contact_phone !== null && !validString(body.contact_phone, 5, 30)) {
      return reply(req, { ok: false, error: "Invalid contact phone" }, 400);
    }
    const contactPhoneDigits = typeof body.contact_phone === "string" ? body.contact_phone.replace(/\D/g, "") : "";
    if (typeof body.contact_phone === "string" && contactPhoneDigits.length < 5) {
      return reply(req, { ok: false, error: "Invalid contact phone" }, 400);
    }

    if (body.type === "plan_upgrade") {
      return reply(req, { ok: false, error: "Plan upgrades must be submitted from Owner Portal > Plans & Payments." }, 410);
    }

    const sessionId = validString(body.session_id, 8, 128) ? body.session_id : "anonymous";
    const mediaSessionHash = await hashRateKey(sessionId);
    const sessionAllowed = await limited(`suggestion:session:${sessionId}`, 5, 3600);
    if (!sessionAllowed) return reply(req, { ok: false, error: "Please try again later" }, 429);

    if (validString(body.contact_phone, 5, 30)) {
      const phoneIdentity = await hashRateKey(contactPhoneDigits);
      if (!await limited(`suggestion:phone:${phoneIdentity}`, 3, 86_400)) {
        return reply(req, { ok: false, error: "Please try again later" }, 429);
      }
    }

    const submittedPayload = body.payload as Record<string, unknown>;
    const payload = { ...submittedPayload };
    const ownerPassword = typeof body.owner_password === "string" ? body.owner_password : "";
    delete (body as Record<string, unknown>).owner_password;
    delete submittedPayload.owner_password;
    delete payload.owner_password;
    const rawMediaInput = payload.media_assets;
    if (rawMediaInput !== undefined && !Array.isArray(rawMediaInput)) {
      return reply(req, { ok: false, error: "Invalid business image metadata" }, 400);
    }
    const mediaInput = Array.isArray(rawMediaInput) ? rawMediaInput : [];
    delete payload.media_assets;
    const ownerEmail = typeof submittedPayload.owner_email === "string" ? submittedPayload.owner_email.trim().toLowerCase() : "";
    delete payload.owner_email;
    const businessId = typeof body.business_id === "string" ? body.business_id : null;
    let submittedBy: string | null = null;

    if (body.type === "plan_upgrade") {
      submittedBy = await authenticatedOwnerId(req);
      if (!submittedBy) {
        return reply(req, { ok: false, error: "Please sign in with your active owner account to request a plan upgrade" }, 403);
      }
      if (!businessId) {
        return reply(req, { ok: false, error: "A business listing is required for a plan upgrade" }, 400);
      }
      if (payload.requested_plan !== "basic" && payload.requested_plan !== "premium") {
        return reply(req, { ok: false, error: "Choose a valid upgrade plan" }, 400);
      }
      const { data: ownedBusiness, error: ownershipError } = await db.from("businesses")
        .select("id")
        .eq("id", businessId)
        .eq("owner_id", submittedBy)
        .maybeSingle();
      if (ownershipError || !ownedBusiness) {
        return reply(req, { ok: false, error: "You can only request an upgrade for a business linked to your account" }, 403);
      }
    } else if (body.type === "claim" || body.type === "new_business") {
      submittedBy = await authenticatedOwnerId(req);
    }

    if (body.type === "new_business") {
      if (!validString(payload.owner_name, 2, 100) || !/^[^\s@]+@gmail\.com$/i.test(ownerEmail)) {
        return reply(req, { ok: false, error: "A valid owner name and Gmail address are required" }, 400);
      }
      if (!validString(payload.name_en, 2, 120) || !isValidUuid(payload.category_id) ||
          !isValidUuid(payload.area_id) || !validString(payload.phone_primary, 10, 30) ||
          !validString(payload.address_en, 4, 250)) {
        return reply(req, { ok: false, error: "Complete the required business name, category, area, phone and address fields" }, 400);
      }
      if (payload.map_url !== undefined && payload.map_url !== null && payload.map_url !== "" &&
          !isSafeGoogleMapsUrl(payload.map_url)) {
        return reply(req, { ok: false, error: "Enter a valid Google Maps URL" }, 400);
      }
      if (payload.services_en !== undefined &&
          (!Array.isArray(payload.services_en) || payload.services_en.length > 2 ||
           payload.services_en.some((value) => typeof value !== "string" || value.length > 80))) {
        return reply(req, { ok: false, error: "Select no more than 2 business facilities" }, 400);
      }
      const optionalTextFields: Array<[string, number]> = [
        ["name_ur", 120], ["address_ur", 250], ["landmark_en", 120],
        ["landmark_ur", 120], ["description_en", 500], ["description_ur", 500],
      ];
      for (const [field, maxLength] of optionalTextFields) {
        const value = payload[field];
        if (value !== undefined && value !== null && value !== "" &&
            !validString(value, 1, maxLength)) {
          return reply(req, { ok: false, error: `Invalid ${field} value` }, 400);
        }
      }
      if (payload.opening_hours !== undefined && payload.opening_hours !== null &&
          !isValidOpeningHours(payload.opening_hours)) {
        return reply(req, { ok: false, error: "Invalid opening hours" }, 400);
      }
      if (!Array.isArray(mediaInput) || mediaInput.length > 2) {
        return reply(req, { ok: false, error: "Invalid business image metadata" }, 400);
      }
      if (!submittedBy && ownerPassword && (ownerPassword.length < 8 || ownerPassword.length > 72)) {
        return reply(req, { ok: false, error: "Choose a password between 8 and 72 characters." }, 400);
      }
    }

    const { data: inserted, error: insertError } = await db.from("submissions").insert({
      type: body.type,
      business_id: businessId,
      payload,
      contact_name: typeof body.contact_name === "string" ? body.contact_name.trim().slice(0, 100) : null,
      contact_phone: typeof body.contact_phone === "string" ? body.contact_phone.trim().slice(0, 30) : null,
      submitted_by: submittedBy,
      status: "new",
    }).select("id").single();
    if (insertError || !inserted?.id) return reply(req, { ok: false, error: "Could not submit request" }, 400);

    if (body.type === "new_business") {
      let directAuthUserId: string | null = null;
      try {
        if (!submittedBy) {
          if (ownerPassword) {
            const emailRateKey = await hashRateKey(ownerEmail);
            if (!await limited(`suggestion:owner-email:${emailRateKey}`, 3, 86_400)) {
              throw new Error("This email has reached the daily registration limit. Try again tomorrow.");
            }
            const { data: created, error: createError } = await db.auth.admin.createUser({
              email: ownerEmail,
              password: ownerPassword,
              email_confirm: true,
              user_metadata: { full_name: String(submittedPayload.owner_name).trim().slice(0, 120) },
            });
            if (createError || !created.user) {
              throw new Error(createError?.message?.toLowerCase().includes("already")
                ? "This email is already registered. Use another email or sign in to your existing account."
                : "The Owner account could not be created. Check the email and try again.");
            }
            directAuthUserId = created.user.id;

            // createUser does not reliably persist trusted app_metadata on every Auth API version.
            // Lock the Auth identity first, then explicitly deactivate its trigger-created profile.
            const { error: authLockError } = await db.auth.admin.updateUserById(directAuthUserId, {
              app_metadata: {
                ...(created.user.app_metadata ?? {}),
                owner_registration_status: "pending_admin_approval",
              },
              ban_duration: "876000h",
            });
            if (authLockError) {
              throw new Error("The new Owner account could not be safely locked pending Admin approval.");
            }

            const { data: inactiveProfile, error: profileError } = await db.from("profiles")
              .update({ is_active: false, updated_at: new Date().toISOString() })
              .eq("id", directAuthUserId).eq("role", "owner")
              .select("id,role,is_active").maybeSingle();
            if (profileError || !inactiveProfile || inactiveProfile.role !== "owner" || inactiveProfile.is_active !== false) {
              throw new Error("The new Owner account could not be safely locked pending Admin approval.");
            }
          }
          const { error: ownerRequestError } = await db.from("owner_registration_requests").insert({
            full_name: String(submittedPayload.owner_name).trim().slice(0, 120),
            email: ownerEmail,
            phone: String(body.contact_phone ?? submittedPayload.phone_primary).trim().slice(0, 30),
            business_name: String(submittedPayload.name_en).trim().slice(0, 160),
            submission_id: inserted.id,
            direct_auth_user_id: directAuthUserId,
            status: "pending",
          });
          if (ownerRequestError) throw ownerRequestError;
        }

        for (const item of mediaInput as Array<Record<string, unknown>>) {
          const field = item.media_field;
          const storagePath = item.storage_path;
          const mime = item.mime_type;
          const size = Number(item.file_size_bytes);
          const legacyMatch = typeof storagePath === "string"
            ? /^pending[/]([a-f0-9]{64})[/]([0-9a-f-]{36})[/](logo|cover)[.](jpg|png|webp)$/i.exec(storagePath)
            : null;
          const r2Match = typeof storagePath === "string"
            ? /^r2-business[/]pending[/]([a-f0-9]{64})[/]([0-9a-f-]{36})[/](logo|cover)[.](jpg|png|webp)$/i.exec(storagePath)
            : null;
          const isR2 = Boolean(r2Match);
          const pathMatch = r2Match ?? legacyMatch;
          if (!(["logo", "cover"].includes(String(field)) &&
                typeof storagePath === "string" &&
                pathMatch && pathMatch[1] === mediaSessionHash && pathMatch[3] === field &&
                ["image/jpeg", "image/png", "image/webp"].includes(String(mime)) &&
                Number.isInteger(size) && size > 0 && size <= 5 * 1024 * 1024)) {
            throw new Error("Invalid business image upload");
          }
          if (isR2) {
            const inspect = await issueR2MediaCapability(db, {
              operation: "inspect_private", bucketScope: "private", objectKey: storagePath as string,
              metadata: { workflow: "public_business_submission_verify", submission_id: inserted.id, session_hash: mediaSessionHash },
            });
            const inspectResponse = await callR2Ops(inspect.token);
            const inspected = await inspectResponse.json().catch(() => null);
            if (!inspectResponse.ok || inspected?.ok !== true ||
                Number(inspected?.data?.size_bytes) !== size ||
                inspected?.data?.content_type !== mime ||
                inspected?.data?.object_key !== storagePath) {
              throw new Error("The uploaded business image does not match its declared file type or size");
            }
          } else {
            const parts = (storagePath as string).split("/");
            const { data: objects, error: objectError } = await db.storage
              .from("hs-pending-business-media").list("pending/" + parts[1] + "/" + parts[2]);
            const uploadedObject = objects?.find((object) => object.name === parts[3]);
            const objectMetadata = uploadedObject?.metadata as Record<string, unknown> | null | undefined;
            const actualSize = Number(objectMetadata?.size ?? objectMetadata?.contentLength);
            const actualMime = objectMetadata?.mimetype;
            if (objectError || !uploadedObject || actualSize !== size || actualMime !== mime) {
              throw new Error("The uploaded business image does not match its declared file type or size");
            }
          }
          const { error: mediaError } = await db.from("business_media_assets").insert({
            submission_id: inserted.id,
            media_field: field,
            bucket_id: isR2 ? "sadiqabad-media-private" : "hs-pending-business-media",
            storage_path: storagePath,
            mime_type: mime,
            file_size_bytes: size,
            status: "pending_review",
          });
          if (mediaError) throw mediaError;
        }
      } catch (workflowError) {
        const { data: linkedOwnerRequest } = await db.from("owner_registration_requests")
          .select("direct_auth_user_id").eq("submission_id", inserted.id).maybeSingle();
        const createdAuthId = linkedOwnerRequest?.direct_auth_user_id ?? directAuthUserId;
        if (createdAuthId) {
          const { error: cleanupAuthError } = await db.auth.admin.deleteUser(createdAuthId);
          if (cleanupAuthError) {
            await db.auth.admin.updateUserById(createdAuthId, { ban_duration: "876000h" });
            await db.from("profiles").update({ is_active: false }).eq("id", createdAuthId);
          }
        }
        await db.from("owner_registration_requests").delete().eq("submission_id", inserted.id);
        await db.from("submissions").delete().eq("id", inserted.id);
        const legacyPattern = new RegExp("^pending/" + mediaSessionHash + "/[0-9a-f-]{36}/(logo|cover)[.](jpg|png|webp)$", "i");
        const r2Pattern = new RegExp("^r2-business/pending/" + mediaSessionHash + "/[0-9a-f-]{36}/(logo|cover)[.](jpg|png|webp)$", "i");
        const paths = (mediaInput as Array<Record<string, unknown>>).map((item) => item.storage_path);
        const legacyPaths = paths.filter((path): path is string => typeof path === "string" && legacyPattern.test(path));
        const r2Paths = paths.filter((path): path is string => typeof path === "string" && r2Pattern.test(path));
        if (legacyPaths.length) await db.storage.from("hs-pending-business-media").remove(legacyPaths);
        for (const path of r2Paths) await cleanupR2Private(path, { workflow: "public_business_submission_rollback", submission_id: inserted.id }).catch(() => undefined);
        return reply(req, { ok: false, error: workflowError instanceof Error ? workflowError.message : "Business submission could not be completed" }, 400);
      }
    }
    return reply(req, { ok: true, data: { submission_id: inserted.id } });
  } catch {
    return reply(req, { ok: false, error: "Could not process submission" }, 500);
  }
});
