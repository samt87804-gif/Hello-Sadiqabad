import test from "node:test";
import assert from "node:assert/strict";
import { getLegacyMigrationDestination, isSafeLegacyObjectPath, onRequestPost } from "./migrate.js";

const bytes = new Uint8Array([82, 73, 70, 70, 0, 0, 0, 0, 87, 69, 66, 80, 1, 2, 3]);
const userToken = "test-super-admin-session-token";
const envBase = {
  VITE_SUPABASE_URL: "https://example.supabase.co",
  VITE_SUPABASE_PUBLISHABLE_KEY: "sb_publishable_test",
};
const enabledEnv = { ...envBase, LEGACY_MEDIA_MIGRATION_COPY_ENABLED: "true" };

async function withFetch(mock, run) {
  const previous = globalThis.fetch;
  globalThis.fetch = mock;
  try {
    await run();
  } finally {
    globalThis.fetch = previous;
  }
}

function request(body, headers = {}) {
  return new Request("https://hellosadiqabad.com/api/media/migrate", {
    method: "POST",
    headers: { "content-type": "application/json", authorization: "Bearer " + userToken, ...headers },
    body: JSON.stringify(body),
  });
}

function sourcePayload(bucket, path, visibility = "private") {
  return {
    ok: true,
    data: {
      signed_url: "https://example.supabase.co/storage/v1/object/sign/source-bucket/" + encodeURIComponent(path) + "?token=short-lived",
      source_bucket: bucket,
      object_path: path,
      size_bytes: bytes.length,
      content_type: "image/webp",
      source_visibility: visibility,
    },
  };
}

function signedFetch(payload) {
  return async (url) => {
    if (String(url).includes("/functions/v1/create-legacy-media-migration-read")) {
      return new Response(JSON.stringify(payload), { status: 200, headers: { "content-type": "application/json" } });
    }
    return new Response(bytes, {
      status: 200,
      headers: { "content-type": "image/webp", "content-length": String(bytes.length) },
    });
  };
}

test("legacy object paths reject traversal, empty segments and backslashes", () => {
  assert.equal(isSafeLegacyObjectPath("businesses/a/logo.webp"), true);
  assert.equal(isSafeLegacyObjectPath("../private.webp"), false);
  assert.equal(isSafeLegacyObjectPath("businesses//logo.webp"), false);
  assert.equal(isSafeLegacyObjectPath("businesses\\logo.webp"), false);
  assert.equal(isSafeLegacyObjectPath("/logo.webp"), false);
});

test("destination scope is derived only from the source bucket", () => {
  assert.equal(getLegacyMigrationDestination("Hello Sadiqabad", "logos/a.webp", "image/webp").visibility, "public");
  assert.equal(getLegacyMigrationDestination("hs-pending-business-media", "pending/a.webp", "image/webp").visibility, "private");
  assert.equal(getLegacyMigrationDestination("Hello Sadiqabad", "logos/a.webp", "image/svg+xml"), null);
  assert.equal(getLegacyMigrationDestination("other-bucket", "logos/a.webp", "image/webp"), null);
});

test("legacy copying remains locked unless the separate Owner copy checkpoint is enabled", async () => {
  await withFetch(async () => { throw new Error("copy gate must stop before any network call"); }, async () => {
    const response = await onRequestPost({
      request: request({ source_bucket: "hs-pending-business-media", object_path: "pending/a.webp" }),
      env: envBase,
    });
    assert.equal(response.status, 423);
  });
});

test("locked migration endpoint returns 423 before checking the session or contacting Supabase", async () => {
  await withFetch(async () => { throw new Error("unexpected network request"); }, async () => {
    const req = request({ source_bucket: "Hello Sadiqabad", object_path: "logo.webp" }, { authorization: "" });
    const response = await onRequestPost({ request: req, env: envBase });
    assert.equal(response.status, 423);
  });
});

test("private legacy object is copied only to private R2 with no-store metadata", async () => {
  const path = "pending/session-a/cover.webp";
  const payload = sourcePayload("hs-pending-business-media", path, "private");
  let putOptions = null;
  let putKey = null;
  let putBytes = null;
  let savedMetadata = null;
  const bucket = {
    head: async () => savedMetadata,
    put: async (key, value, options) => {
      putKey = key;
      putBytes = new Uint8Array(value);
      putOptions = options;
      savedMetadata = {
        size: putBytes.length,
        customMetadata: options.customMetadata,
      };
      return { etag: "private-test" };
    },
  };
  await withFetch(signedFetch(payload), async () => {
    const response = await onRequestPost({
      request: request({ source_bucket: "hs-pending-business-media", object_path: path }),
      env: { ...enabledEnv, MEDIA_PRIVATE: bucket },
    });
    const result = await response.json();
    assert.equal(response.status, 201);
    assert.equal(result.data.status, "copied");
    assert.match(putKey, /^legacy\/supabase-private\/[a-f0-9]{64}\.webp$/);
    assert.deepEqual(putBytes, bytes);
    assert.equal(putOptions.httpMetadata.cacheControl, "private, no-store, max-age=0");
    assert.equal(result.data.public_url, null);
    assert.equal(savedMetadata.customMetadata.visibility, "private");
  });
});

test("public legacy object is copied to public R2 with immutable cache metadata", async () => {
  const path = "business-media/logo.webp";
  const payload = sourcePayload("Hello Sadiqabad", path, "public");
  let putOptions = null;
  let putKey = null;
  const bucket = {
    head: async () => null,
    put: async (key, _value, options) => {
      putKey = key;
      putOptions = options;
      return { etag: "public-test" };
    },
  };
  let stored = false;
  bucket.head = async () => stored ? { size: bytes.length, customMetadata: putOptions.customMetadata } : null;
  bucket.put = async (key, _value, options) => {
    putKey = key;
    putOptions = options;
    stored = true;
    return { etag: "public-test" };
  };
  await withFetch(signedFetch(payload), async () => {
    const response = await onRequestPost({
      request: request({ source_bucket: "Hello Sadiqabad", object_path: path }),
      env: { ...enabledEnv, MEDIA_PUBLIC: bucket },
    });
    const result = await response.json();
    assert.equal(response.status, 201);
    assert.match(putKey, /^legacy\/supabase-public\/[a-f0-9]{64}\.webp$/);
    assert.equal(putOptions.httpMetadata.cacheControl, "public, max-age=31536000, immutable");
    assert.equal(result.data.public_url, "https://media.hellosadiqabad.com/" + putKey);
  });
});

test("migration rejects a signed source URL on any origin other than the configured Supabase project", async () => {
  const payload = sourcePayload("hs-pending-business-media", "pending/a.webp", "private");
  payload.data.signed_url = "https://attacker.example/storage/v1/object/sign/a.webp?token=x";
  let downloaded = false;
  await withFetch(async (url) => {
    if (String(url).includes("/functions/v1/")) return new Response(JSON.stringify(payload), { status: 200 });
    downloaded = true;
    return new Response(bytes);
  }, async () => {
    const response = await onRequestPost({
      request: request({ source_bucket: "hs-pending-business-media", object_path: "pending/a.webp" }),
      env: { ...enabledEnv, MEDIA_PRIVATE: { head: async () => null, put: async () => {} } },
    });
    assert.equal(response.status, 502);
    assert.equal(downloaded, false);
  });
});

test("an existing destination with a different source hash is never overwritten", async () => {
  const path = "pending/a.webp";
  const payload = sourcePayload("hs-pending-business-media", path, "private");
  let putCount = 0;
  await withFetch(signedFetch(payload), async () => {
    const response = await onRequestPost({
      request: request({ source_bucket: "hs-pending-business-media", object_path: path }),
      env: {
        ...enabledEnv,
        MEDIA_PRIVATE: {
          head: async () => ({ size: bytes.length, customMetadata: { source_path_sha256: "different", source_sha256: "different" } }),
          put: async () => { putCount += 1; },
        },
      },
    });
    assert.equal(response.status, 409);
    assert.equal(putCount, 0);
  });
});


test("source download failures return a retryable stage-specific diagnostic without exposing the signed URL", async () => {
  const payload = sourcePayload("hs-pending-business-media", "pending/retry.webp", "private");
  await withFetch(async (url) => {
    if (String(url).includes("/functions/v1/create-legacy-media-migration-read")) {
      return new Response(JSON.stringify(payload), { status: 200, headers: { "content-type": "application/json" } });
    }
    throw new Error("simulated upstream network failure");
  }, async () => {
    const response = await onRequestPost({
      request: request({ source_bucket: "hs-pending-business-media", object_path: "pending/retry.webp" }),
      env: { ...enabledEnv, MEDIA_PRIVATE: { head: async () => null, put: async () => {} } },
    });
    const result = await response.json();
    assert.equal(response.status, 502);
    assert.equal(result.error_code, "source_download_network_error");
    assert.equal(result.stage, "source_download");
    assert.equal(result.retryable, true);
    assert.ok(result.request_id);
    assert.equal(JSON.stringify(result).includes("short-lived"), false);
    assert.equal(response.headers.get("X-Migration-Request-Id"), result.request_id);
  });
});

test("R2 upload exceptions return a retryable diagnostic and keep the destination key server-side", async () => {
  const payload = sourcePayload("hs-pending-business-media", "pending/r2-retry.webp", "private");
  await withFetch(signedFetch(payload), async () => {
    const response = await onRequestPost({
      request: request({ source_bucket: "hs-pending-business-media", object_path: "pending/r2-retry.webp" }),
      env: { ...enabledEnv, MEDIA_PRIVATE: { head: async () => null, put: async () => { throw new Error("simulated R2 failure"); } } },
    });
    const result = await response.json();
    assert.equal(response.status, 503);
    assert.equal(result.error_code, "r2_operation_failed");
    assert.equal(result.stage, "r2_upload");
    assert.equal(result.retryable, true);
    assert.equal(result.error_type, "Error");
    assert.equal(JSON.stringify(result).includes("pending/r2-retry.webp"), false);
  });
});
