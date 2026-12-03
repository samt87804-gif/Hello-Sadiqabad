import { createClient } from "npm:@supabase/supabase-js@2";
import { issueR2MediaCapability } from "../_shared/r2MediaCapability.ts";

const supabaseUrl = Deno.env.get("SUPABASE_URL");
const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
if (!supabaseUrl || !serviceRoleKey) throw new Error("Missing Supabase service configuration");

const db = createClient(supabaseUrl, serviceRoleKey, {
  auth: { persistSession: false, autoRefreshToken: false },
});
const allowedOrigins = (Deno.env.get("ALLOWED_ORIGINS") ??
  "https://hello-sadiqabad-2bs.pages.dev,https://hellosadiqabad.com,https://www.hellosadiqabad.com,http://localhost:3000,http://localhost:5173,http://127.0.0.1:5173")
  .split(",").map((value) => value.trim()).filter(Boolean);

const UUID = "[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}";
const MAX_UPLOAD_BYTES = 8 * 1024 * 1024;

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

async function readJsonObject(req: Request): Promise<Record<string, unknown> | null> {
  const declared = Number(req.headers.get("content-length") ?? 0);
  if (declared > 4_096) {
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
      if (total > 4_096) {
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
    const value: unknown = JSON.parse(new TextDecoder().decode(bytes));
    return value && typeof value === "object" && !Array.isArray(value)
      ? value as Record<string, unknown> : null;
  } catch {
    return null;
  }
}

function bearer(header: string | null): string | null {
  if (!header) return null;
  const value = header.trim();
  return value.toLowerCase().startsWith("bearer ") ? value.slice(7).trim() || null : null;
}

async function hash(value: string): Promise<string> {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(value));
  return Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, "0")).join("");
}

async function limited(key: string, limit: number, seconds: number): Promise<boolean> {
  const { data, error } = await db.rpc("check_rate_limit", {
    p_key: key, p_limit: limit, p_window_seconds: seconds,
  });
  return !error && data === true;
}

function isBusinessEditorAdmin(value: unknown): boolean {
  if (!value || typeof value !== "object") return false;
  const permissions = (value as Record<string, unknown>).permissions;
  const role = (value as Record<string, unknown>).role;
  const active = (value as Record<string, unknown>).is_active === true;
  if (!active || (role !== "super_admin" && role !== "staff") || !Array.isArray(permissions)) return false;
  return role === "super_admin" ||
    permissions.includes("business.create") ||
    permissions.includes("business.publish");
}

function isAllowedBusinessMediaKey(value: unknown): value is string {
  if (typeof value !== "string" || value.length > 512) return false;
  return new RegExp("^business-media/" + UUID + "/" + UUID + "-(logo|cover)\\.webp$", "i").test(value);
}

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return response(req, { ok: true });
  if (req.method !== "POST") return response(req, { ok: false, error: "Method not allowed" }, 405);

  try {
    const body = await readJsonObject(req);
    if (!body) return response(req, { ok: false, error: "Invalid request" }, 400);

    const token = bearer(req.headers.get("authorization"));
    if (!token) return response(req, { ok: false, error: "Admin authentication is required" }, 401);
    const { data: auth, error: authError } = await db.auth.getUser(token);
    if (authError || !auth.user) return response(req, { ok: false, error: "Admin session is invalid or expired" }, 401);

    // Reuse the canonical database permission calculation instead of duplicating staff-type rules.
    // The user JWT is kept as the PostgREST Authorization context; the service key is only the API key.
    const userDb = createClient(supabaseUrl, serviceRoleKey, {
      global: { headers: { Authorization: "Bearer " + token } },
      auth: { persistSession: false, autoRefreshToken: false },
    });
    const { data: permissionData, error: permissionError } = await userDb.rpc("my_permissions");
    if (permissionError || !isBusinessEditorAdmin(permissionData)) {
      return response(req, { ok: false, error: "You do not have permission to upload or remove Admin business images" }, 403);
    }

    const ip = req.headers.get("cf-connecting-ip") ??
      req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "";
    // Admins may process batches of existing business listings; keep a bounded hourly guard without\n    // treating normal bulk media maintenance as abuse. Authentication, role checks and one-use\n    // per-object capabilities remain the primary security boundaries.\n    if (ip && !await limited("admin-business-media:ip:" + await hash(ip), 600, 3_600)) {
      return response(req, { ok: false, error: "Too many Admin image operations. Please try again later." }, 429);
    }
    if (!await limited("admin-business-media:user:" + await hash(auth.user.id), 480, 3_600)) {
      return response(req, { ok: false, error: "Too many Admin image operations. Please try again later." }, 429);
    }

    if (body.action === "upload") {
      const field = body.media_field;
      const mime = body.mime_type;
      const size = Number(body.file_size_bytes);
      if ((field !== "logo" && field !== "cover") || mime !== "image/webp" ||
          !Number.isInteger(size) || size <= 0 || size > MAX_UPLOAD_BYTES) {
        return response(req, { ok: false, error: "Only compressed WebP logo/cover images up to 8 MB are accepted" }, 400);
      }

      const objectKey = "business-media/" + auth.user.id + "/" + crypto.randomUUID() + "-" + field + ".webp";
      const upload = await issueR2MediaCapability(db, {
        operation: "upload",
        bucketScope: "public",
        objectKey,
        contentType: "image/webp",
        expectedSizeBytes: size,
        createdBy: auth.user.id,
        metadata: { workflow: "admin_business_editor", media_field: field },
      });
      const cleanup = await issueR2MediaCapability(db, {
        operation: "delete_public",
        bucketScope: "public",
        objectKey,
        createdBy: auth.user.id,
        metadata: { workflow: "admin_business_editor_upload_cleanup", media_field: field },
      });
      return response(req, {
        ok: true,
        data: {
          path: objectKey,
          capability: upload.token,
          cleanup_capability: cleanup.token,
          upload_url: "/api/media/upload",
          cleanup_url: "/api/media/ops",
        },
      }, 201);
    }

    if (body.action === "delete") {
      const objectKey = body.object_key;
      if (!isAllowedBusinessMediaKey(objectKey)) {
        return response(req, { ok: false, error: "Only an Admin Business Editor logo/cover object can be removed" }, 400);
      }
      const field = objectKey.endsWith("-logo.webp") ? "logo" : "cover";
      const cleanup = await issueR2MediaCapability(db, {
        operation: "delete_public",
        bucketScope: "public",
        objectKey,
        createdBy: auth.user.id,
        metadata: { workflow: "admin_business_editor_delete", media_field: field },
      });
      return response(req, { ok: true, data: { capability: cleanup.token } }, 200);
    }

    return response(req, { ok: false, error: "Unsupported Admin business media action" }, 400);
  } catch {
    return response(req, { ok: false, error: "Could not prepare a secure Admin business media operation" }, 500);
  }
});
