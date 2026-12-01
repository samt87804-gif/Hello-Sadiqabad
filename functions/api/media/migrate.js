import { matchesImageSignature } from "./_shared/capability.js";

const PUBLIC_SOURCE_BUCKET = "Hello Sadiqabad";
const PRIVATE_SOURCE_BUCKET = "hs-pending-business-media";
const MAX_SOURCE_BYTES = 10 * 1024 * 1024;
const ALLOWED_MIME_TYPES = new Set(["image/jpeg", "image/png", "image/webp"]);
const ALLOWED_ORIGINS = new Set([
  "https://hellosadiqabad.com",
  "https://www.hellosadiqabad.com",
  "https://hello-sadiqabad-2bs.pages.dev",
  "http://localhost:3000",
  "http://localhost:5173",
  "http://127.0.0.1:5173",
]);

function cors(request) {
  const origin = request.headers.get("origin") ?? "";
  if (origin && !ALLOWED_ORIGINS.has(origin)) return null;
  const headers = new Headers({
    "Cache-Control": "no-store",
    "Vary": "Origin",
    "X-Content-Type-Options": "nosniff",
  });
  if (origin) {
    headers.set("Access-Control-Allow-Origin", origin);
    headers.set("Access-Control-Allow-Methods", "POST, OPTIONS");
    headers.set("Access-Control-Allow-Headers", "Authorization, Content-Type");
    headers.set("Access-Control-Max-Age", "600");
  }
  return headers;
}

function json(payload, status, headers) {
  return Response.json(payload, { status, headers: headers ?? undefined });
}

export function isSafeLegacyObjectPath(value) {
  if (typeof value !== "string" || value.length < 1 || value.length > 1_024 || value.trim() !== value) return false;
  if (value.startsWith("/") || value.endsWith("/") || value.includes("\\") || value.includes("?") || value.includes("#")) return false;
  if (/[\u0000-\u001f\u007f]/.test(value)) return false;
  return value.split("/").every((part) => part.length > 0 && part !== "." && part !== "..");
}

export async function sha256Hex(value) {
  const bytes = value instanceof Uint8Array ? value : new TextEncoder().encode(value);
  const digest = await crypto.subtle.digest("SHA-256", bytes);
  return Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, "0")).join("");
}

export function getLegacyMigrationDestination(sourceBucket, objectPath, contentType) {
  const visibility = sourceBucket === PUBLIC_SOURCE_BUCKET ? "public"
    : sourceBucket === PRIVATE_SOURCE_BUCKET ? "private" : null;
  if (!visibility || !isSafeLegacyObjectPath(objectPath) || !ALLOWED_MIME_TYPES.has(contentType)) return null;
  const extension = contentType === "image/jpeg" ? "jpg" : contentType === "image/png" ? "png" : "webp";
  return {
    visibility,
    bucketBinding: visibility === "public" ? "MEDIA_PUBLIC" : "MEDIA_PRIVATE",
    objectKeyPrefix: visibility === "public" ? "legacy/supabase-public/" : "legacy/supabase-private/",
    extension,
  };
}

async function readBounded(response, expectedSize) {
  const declared = Number(response.headers.get("content-length") ?? 0);
  if (declared > MAX_SOURCE_BYTES || (declared > 0 && declared !== expectedSize)) {
    return { error: "source_size_mismatch" };
  }
  const reader = response.body?.getReader();
  if (!reader) return { error: "empty_source" };
  const chunks = [];
  let total = 0;
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      if (!value) continue;
      total += value.byteLength;
      if (total > MAX_SOURCE_BYTES || total > expectedSize) {
        await reader.cancel();
        return { error: "source_too_large" };
      }
      chunks.push(value);
    }
  } catch {
    return { error: "source_read_failed" };
  }
  if (total !== expectedSize || total <= 0) return { error: "source_size_mismatch" };
  const bytes = new Uint8Array(total);
  let offset = 0;
  for (const chunk of chunks) {
    bytes.set(chunk, offset);
    offset += chunk.byteLength;
  }
  return { bytes };
}

export async function onRequestOptions({ request }) {
  const headers = cors(request);
  if (!headers) return new Response(null, { status: 403 });
  return new Response(null, { status: 204, headers });
}

export async function onRequestPost({ request, env }) {
  const headers = cors(request);
  if (!headers) return json({ ok: false, error: "Origin not allowed" }, 403);
  if (env?.LEGACY_MEDIA_MIGRATION_COPY_ENABLED !== "true") {
    return json({ ok: false, error: "Legacy media copying is locked until the separate Owner copy approval checkpoint" }, 423, headers);
  }
  const authorization = request.headers.get("authorization") ?? "";
  const userToken = authorization.toLowerCase().startsWith("bearer ") ? authorization.slice(7).trim() : "";
  if (!userToken) return json({ ok: false, error: "Super Admin login is required" }, 401, headers);

  const contentLength = Number(request.headers.get("content-length") ?? 0);
  if (contentLength > 4_096) return json({ ok: false, error: "Migration request is too large" }, 413, headers);
  const body = await request.json().catch(() => null);
  const sourceBucket = body?.source_bucket;
  const objectPath = body?.object_path;
  if (![PUBLIC_SOURCE_BUCKET, PRIVATE_SOURCE_BUCKET].includes(sourceBucket) || !isSafeLegacyObjectPath(objectPath)) {
    return json({ ok: false, error: "A valid legacy source bucket and object path are required" }, 400, headers);
  }

  const supabaseUrl = env?.VITE_SUPABASE_URL;
  const publishableKey = env?.VITE_SUPABASE_PUBLISHABLE_KEY;
  if (typeof supabaseUrl !== "string" || !supabaseUrl.startsWith("https://") ||
      typeof publishableKey !== "string" || !publishableKey.startsWith("sb_publishable_")) {
    return json({ ok: false, error: "Migration authorization is not configured" }, 503, headers);
  }

  const baseUrl = supabaseUrl.replace(/\/$/, "");
  let authorizationResponse;
  try {
    authorizationResponse = await fetch(baseUrl + "/functions/v1/create-legacy-media-migration-read", {
      method: "POST",
      headers: {
        apikey: publishableKey,
        Authorization: "Bearer " + userToken,
        "Content-Type": "application/json",
        Accept: "application/json",
      },
      body: JSON.stringify({ source_bucket: sourceBucket, object_path: objectPath }),
    });
  } catch {
    return json({ ok: false, error: "Legacy media authorization service is unavailable" }, 503, headers);
  }

  const authorizationPayload = await authorizationResponse.json().catch(() => null);
  if (!authorizationResponse.ok || authorizationPayload?.ok !== true) {
    const status = [401, 403, 404, 415, 429].includes(authorizationResponse.status)
      ? authorizationResponse.status : 503;
    return json({
      ok: false,
      error: authorizationPayload?.error || "Legacy media read authorization failed",
    }, status, headers);
  }

  const source = authorizationPayload.data;
  const expectedVisibility = sourceBucket === PUBLIC_SOURCE_BUCKET ? "public" : "private";
  if (source?.source_bucket !== sourceBucket || source?.object_path !== objectPath ||
      source?.source_visibility !== expectedVisibility ||
      !Number.isSafeInteger(source?.size_bytes) || source.size_bytes <= 0 ||
      source.size_bytes > MAX_SOURCE_BYTES || !ALLOWED_MIME_TYPES.has(source?.content_type)) {
    return json({ ok: false, error: "Legacy media authorization returned invalid object metadata" }, 502, headers);
  }

  let signedUrl;
  try {
    signedUrl = new URL(source.signed_url);
    if (signedUrl.origin !== new URL(baseUrl).origin ||
        !signedUrl.pathname.includes("/storage/v1/object/sign/")) {
      return json({ ok: false, error: "Legacy source URL failed origin validation" }, 502, headers);
    }
  } catch {
    return json({ ok: false, error: "Legacy source URL is invalid" }, 502, headers);
  }

  let sourceResponse;
  try {
    sourceResponse = await fetch(signedUrl.toString(), { method: "GET", redirect: "error" });
  } catch {
    return json({ ok: false, error: "Legacy media bytes could not be downloaded" }, 502, headers);
  }
  if (!sourceResponse.ok) return json({ ok: false, error: "Legacy media download failed" }, 502, headers);

  const responseType = (sourceResponse.headers.get("content-type") ?? "").split(";")[0].trim().toLowerCase();
  if (responseType !== source.content_type) {
    return json({ ok: false, error: "Legacy media content type changed during download" }, 415, headers);
  }
  const downloaded = await readBounded(sourceResponse, source.size_bytes);
  if (downloaded.error) return json({ ok: false, error: "Legacy media byte count did not match its Storage manifest" }, 409, headers);
  const bytes = downloaded.bytes;
  if (!matchesImageSignature(bytes, source.content_type)) {
    return json({ ok: false, error: "Legacy media bytes do not match the declared image type" }, 415, headers);
  }

  const destination = getLegacyMigrationDestination(sourceBucket, objectPath, source.content_type);
  if (!destination) return json({ ok: false, error: "Legacy source is not eligible for R2 migration" }, 400, headers);
  const pathHash = await sha256Hex(sourceBucket + String.fromCharCode(0) + objectPath);
  const contentHash = await sha256Hex(bytes);
  const destinationKey = destination.objectKeyPrefix + pathHash + "." + destination.extension;
  const bucket = env?.[destination.bucketBinding];
  if (!bucket || typeof bucket.head !== "function" || typeof bucket.put !== "function") {
    return json({ ok: false, error: "The matching R2 destination bucket is not configured" }, 503, headers);
  }

  try {
    const existing = await bucket.head(destinationKey);
    if (existing) {
      const same = existing.size === bytes.byteLength &&
        existing.customMetadata?.source_path_sha256 === pathHash &&
        existing.customMetadata?.source_sha256 === contentHash;
      if (!same) return json({ ok: false, error: "An R2 destination collision needs manual reconciliation" }, 409, headers);
      return json({
        ok: true,
        data: {
          status: "already_present",
          source_bucket: sourceBucket,
          source_path_sha256: pathHash,
          destination_bucket: destination.visibility,
          destination_key: destinationKey,
          size_bytes: bytes.byteLength,
          sha256: contentHash,
          public_url: destination.visibility === "public" ? "https://media.hellosadiqabad.com/" + destinationKey : null,
        },
      }, 200, headers);
    }

    await bucket.put(destinationKey, bytes, {
      httpMetadata: {
        contentType: source.content_type,
        cacheControl: destination.visibility === "public"
          ? "public, max-age=31536000, immutable"
          : "private, no-store, max-age=0",
      },
      customMetadata: {
        source: "legacy-supabase-migration",
        source_bucket: sourceBucket,
        source_path_sha256: pathHash,
        source_sha256: contentHash,
        visibility: destination.visibility,
      },
    });

    const verified = await bucket.head(destinationKey);
    if (!verified || verified.size !== bytes.byteLength ||
        verified.customMetadata?.source_path_sha256 !== pathHash ||
        verified.customMetadata?.source_sha256 !== contentHash) {
      return json({ ok: false, error: "R2 object was written but post-write verification failed; do not retry blindly" }, 502, headers);
    }

    return json({
      ok: true,
      data: {
        status: "copied",
        source_bucket: sourceBucket,
        source_path_sha256: pathHash,
        destination_bucket: destination.visibility,
        destination_key: destinationKey,
        size_bytes: bytes.byteLength,
        sha256: contentHash,
        public_url: destination.visibility === "public" ? "https://media.hellosadiqabad.com/" + destinationKey : null,
      },
    }, 201, headers);
  } catch {
    return json({ ok: false, error: "R2 legacy media copy failed" }, 503, headers);
  }
}
