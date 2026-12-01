import { createClient } from "npm:@supabase/supabase-js@2";

const supabaseUrl = Deno.env.get("SUPABASE_URL");
const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
if (!supabaseUrl || !serviceRoleKey) throw new Error("Missing Supabase service configuration");

const db = createClient(supabaseUrl, serviceRoleKey, {
  auth: { persistSession: false, autoRefreshToken: false },
});

const PUBLIC_BUCKET = "Hello Sadiqabad";
const PRIVATE_BUCKET = "hs-pending-business-media";
const MAX_OBJECTS = 5_000;
const DELETE_BATCH_SIZE = 100;
const CONFIRMATION_PHRASE = "PURGE SUPABASE IMAGES";
const ALLOWED_ORIGINS = new Set((Deno.env.get("ALLOWED_ORIGINS") ??
  "https://hello-sadiqabad-2bs.pages.dev,https://hellosadiqabad.com,https://www.hellosadiqabad.com,http://localhost:3000,http://localhost:5173,http://127.0.0.1:5173")
  .split(",").map((value) => value.trim()).filter(Boolean));

type StorageImage = {
  bucket_id: string;
  object_path: string;
  size_bytes: number;
  content_type: string;
  eligible: boolean;
};

type BucketSummary = {
  total_objects: number;
  total_bytes: number;
  non_image_objects: number;
  invalid_metadata_objects: number;
  public_objects: number;
  public_bytes: number;
  private_objects: number;
  private_bytes: number;
};

function response(req: Request, payload: unknown, status = 200) {
  const origin = req.headers.get("origin") ?? "";
  if (origin && !ALLOWED_ORIGINS.has(origin)) {
    return Response.json({ ok: false, error: "Origin not allowed" }, {
      status: 403,
      headers: { "Cache-Control": "no-store", "Vary": "Origin" },
    });
  }
  const headers = new Headers({
    "Access-Control-Allow-Origin": origin || "https://hellosadiqabad.com",
    "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    "Access-Control-Max-Age": "86400",
    "Cache-Control": "no-store",
    "Vary": "Origin",
  });
  return Response.json(payload, { status, headers });
}

function bearer(req: Request): string | null {
  const value = req.headers.get("authorization") ?? "";
  return value.toLowerCase().startsWith("bearer ") ? value.slice(7).trim() || null : null;
}

function safeObjectPath(value: unknown): value is string {
  if (typeof value !== "string" || value.length < 1 || value.length > 1_024 || value.trim() !== value) return false;
  if (value.startsWith("/") || value.endsWith("/") || value.includes("\\") || value.includes("?") || value.includes("#")) return false;
  if (/[\u0000-\u001f\u007f]/.test(value)) return false;
  return value.split("/").every((part) => part.length > 0 && part !== "." && part !== "..");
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
  if (error) throw new Error("Security rate limit check is unavailable");
  return data === true;
}

async function listAllImages(bucketId: string): Promise<StorageImage[]> {
  const objects: StorageImage[] = [];
  const queue = [""];
  const visited = new Set<string>();

  while (queue.length > 0) {
    const folder = queue.shift()!;
    if (visited.has(folder)) continue;
    visited.add(folder);
    let offset = 0;

    while (true) {
      const { data: entries, error } = await db.storage.from(bucketId).list(folder, {
        limit: 1_000,
        offset,
        sortBy: { column: "name", order: "asc" },
      });
      if (error) throw new Error("Supabase Storage inventory listing failed");
      const page = entries ?? [];

      for (const entry of page) {
        if (!entry?.name || entry.name.includes("/") || entry.name === "." || entry.name === "..") {
          throw new Error("Storage returned an unsafe object or folder name");
        }
        const objectPath = folder ? folder + "/" + entry.name : entry.name;
        if (!safeObjectPath(objectPath)) throw new Error("Storage returned an unsafe object path");

        if (entry.id == null && entry.metadata == null) {
          if (visited.size + queue.length >= MAX_OBJECTS) {
            throw new Error("Storage folder count exceeded the safety limit");
          }
          queue.push(objectPath);
          continue;
        }

        const sizeBytes = Number(entry.metadata?.size);
        const contentType = String(entry.metadata?.mimetype ?? entry.metadata?.contentType ?? "")
          .toLowerCase().split(";")[0].trim();
        const validSize = Number.isSafeInteger(sizeBytes) && sizeBytes > 0;
        objects.push({
          bucket_id: bucketId,
          object_path: objectPath,
          size_bytes: validSize ? sizeBytes : 0,
          content_type: contentType,
          eligible: validSize && contentType.startsWith("image/"),
        });
        if (objects.length > MAX_OBJECTS) throw new Error("Storage object count exceeded the safety limit");
      }

      if (page.length < 1_000) break;
      offset += page.length;
    }
  }

  return objects;
}

async function buildManifest() {
  const [publicBucket, privateBucket] = await Promise.all([
    db.storage.getBucket(PUBLIC_BUCKET),
    db.storage.getBucket(PRIVATE_BUCKET),
  ]);
  if (publicBucket.error || publicBucket.data?.public !== true ||
      privateBucket.error || privateBucket.data?.public !== false) {
    throw new Error("Approved public/private bucket visibility could not be verified");
  }

  const [publicObjects, privateObjects] = await Promise.all([
    listAllImages(PUBLIC_BUCKET),
    listAllImages(PRIVATE_BUCKET),
  ]);
  const objects = [...publicObjects, ...privateObjects].sort((a, b) =>
    a.bucket_id.localeCompare(b.bucket_id) || a.object_path.localeCompare(b.object_path)
  );
  if (objects.length > MAX_OBJECTS) throw new Error("Storage inventory exceeded the safety limit");

  const totalBytes = objects.reduce((sum, item) => sum + item.size_bytes, 0);
  const nonImages = objects.filter((item) => !item.content_type.startsWith("image/"));
  const invalidMetadata = objects.filter((item) => !Number.isSafeInteger(item.size_bytes) || item.size_bytes <= 0);
  const fingerprintInput = objects.map((item) =>
    [item.bucket_id, item.object_path, item.size_bytes, item.content_type].join("\u0000")
  ).join("\n");
  const fingerprint = await sha256(fingerprintInput);

  const summary: BucketSummary = {
    total_objects: objects.length,
    total_bytes: totalBytes,
    non_image_objects: nonImages.length,
    invalid_metadata_objects: invalidMetadata.length,
    public_objects: publicObjects.length,
    public_bytes: publicObjects.reduce((sum, item) => sum + item.size_bytes, 0),
    private_objects: privateObjects.length,
    private_bytes: privateObjects.reduce((sum, item) => sum + item.size_bytes, 0),
  };

  return { objects, summary, fingerprint };
}

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return response(req, { ok: true });
  if (req.method !== "POST") return response(req, { ok: false, error: "Method not allowed" }, 405);

  try {
    const token = bearer(req);
    if (!token) return response(req, { ok: false, error: "Sign in as Super Admin first" }, 401);

    const { data: auth, error: authError } = await db.auth.getUser(token);
    if (authError || !auth.user) return response(req, { ok: false, error: "Your session is invalid or expired" }, 401);

    const { data: profile, error: profileError } = await db.from("profiles")
      .select("role,is_active").eq("id", auth.user.id).maybeSingle();
    if (profileError) return response(req, { ok: false, error: "Admin authorization could not be verified" }, 503);
    if (profile?.role !== "super_admin" || profile.is_active !== true) {
      return response(req, { ok: false, error: "Only an active Super Admin can purge legacy media" }, 403);
    }

    const body = await req.json().catch(() => null) as Record<string, unknown> | null;
    if (!body || !["manifest", "purge"].includes(String(body.action))) {
      return response(req, { ok: false, error: "A valid manifest or purge action is required" }, 400);
    }

    const ip = req.headers.get("cf-connecting-ip") ??
      req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "";
    const ipHash = ip ? await sha256(ip) : "unknown";

    if (body.action === "manifest") {
      if (!await allowRateLimit("supabase-media-purge:manifest:user:" + auth.user.id, 5) ||
          !await allowRateLimit("supabase-media-purge:manifest:ip:" + ipHash, 10)) {
        return response(req, { ok: false, error: "Inventory request limit reached. Wait one minute and retry." }, 429);
      }
      const manifest = await buildManifest();
      return response(req, {
        ok: true,
        data: {
          summary: manifest.summary,
          fingerprint: manifest.fingerprint,
          confirmation_phrase: CONFIRMATION_PHRASE,
          buckets: [PUBLIC_BUCKET, PRIVATE_BUCKET],
        },
      });
    }

    if (!await allowRateLimit("supabase-media-purge:purge:user:" + auth.user.id, 1) ||
        !await allowRateLimit("supabase-media-purge:purge:ip:" + ipHash, 1)) {
      return response(req, { ok: false, error: "Purge request limit reached. Wait one minute before retrying." }, 429);
    }

    if (body.confirmation !== CONFIRMATION_PHRASE ||
        typeof body.expected_fingerprint !== "string" ||
        !/^[0-9a-f]{64}$/i.test(body.expected_fingerprint) ||
        !Number.isSafeInteger(body.expected_total_objects) ||
        Number(body.expected_total_objects) <= 0) {
      return response(req, { ok: false, error: "Explicit purge confirmation and a fresh inventory are required" }, 400);
    }

    const manifest = await buildManifest();
    if (manifest.summary.non_image_objects > 0 || manifest.summary.invalid_metadata_objects > 0) {
      return response(req, {
        ok: false,
        error: "Purge blocked: at least one object is not a verified image. No Storage object was deleted.",
        data: { summary: manifest.summary },
      }, 409);
    }
    if (manifest.summary.total_objects !== Number(body.expected_total_objects) ||
        manifest.fingerprint !== body.expected_fingerprint) {
      return response(req, {
        ok: false,
        error: "Storage inventory changed after review. Refresh inventory and confirm again.",
        data: { summary: manifest.summary },
      }, 409);
    }

    if (manifest.summary.total_objects === 0) {
      return response(req, { ok: false, error: "There are no Supabase images left to purge." }, 409);
    }

    const { data: references, error: referenceError } = await db.rpc(
      "purge_legacy_supabase_media_references",
      { p_actor_id: auth.user.id },
    );
    if (referenceError) {
      return response(req, {
        ok: false,
        error: "Database image references could not be cleared. No Storage image was deleted.",
      }, 503);
    }

    let deletedObjects = 0;
    let deletedBytes = 0;
    for (const bucketId of [PUBLIC_BUCKET, PRIVATE_BUCKET]) {
      const bucketObjects = manifest.objects.filter((item) => item.bucket_id === bucketId && item.eligible);
      for (let offset = 0; offset < bucketObjects.length; offset += DELETE_BATCH_SIZE) {
        const batch = bucketObjects.slice(offset, offset + DELETE_BATCH_SIZE);
        const { error } = await db.storage.from(bucketId).remove(batch.map((item) => item.object_path));
        if (error) {
          return response(req, {
            ok: false,
            partial: true,
            error: "Some Storage images could not be removed. Refresh inventory before retrying.",
            data: {
              deleted_objects_confirmed: deletedObjects,
              deleted_bytes_confirmed: deletedBytes,
              references_cleared: references,
            },
          });
        }
        deletedObjects += batch.length;
        deletedBytes += batch.reduce((sum, item) => sum + item.size_bytes, 0);
      }
    }

    const remaining = await buildManifest();
    if (remaining.summary.total_objects > 0) {
      return response(req, {
        ok: false,
        partial: true,
        error: "Some Storage objects remain. Refresh inventory and retry after reviewing the remaining items.",
        data: {
          deleted_objects_confirmed: deletedObjects,
          deleted_bytes_confirmed: deletedBytes,
          references_cleared: references,
          remaining_summary: remaining.summary,
        },
      });
    }

    return response(req, {
      ok: true,
      data: {
        deleted_objects: deletedObjects,
        deleted_bytes: deletedBytes,
        references_cleared: references,
        remaining_objects: 0,
        buckets: [PUBLIC_BUCKET, PRIVATE_BUCKET],
      },
    });
  } catch {
    return response(req, { ok: false, error: "Supabase media purge could not be completed. Refresh inventory and retry safely." }, 500);
  }
});
